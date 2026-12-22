import { createHash, createHmac } from 'node:crypto';
import { link, mkdir, open, readFile, stat, unlink } from 'node:fs/promises';
import { isAbsolute, resolve, join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createReadStream, createWriteStream } from 'node:fs';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const configuredRoot = process.env.ASSET_UPLOAD_ROOT?.trim();
if (configuredRoot && !isAbsolute(configuredRoot)) throw new Error('ASSET_UPLOAD_ROOT muss ein absoluter Pfad sein.');
export const uploadRoot = configuredRoot
  ? resolve(configuredRoot)
  : resolve(fileURLToPath(new URL('../assets/uploads/', import.meta.url)));

const storageProvider = String(process.env.ASSET_STORAGE_PROVIDER || 'local').trim().toLowerCase();
const STORAGE_SEGMENT = /^(?!\.)(?!.*\.\.)[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/;
const sha256 = value => createHash('sha256').update(value).digest('hex');
const canonicalUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const hmac = (key, value, encoding) => createHmac('sha256', key).update(value).digest(encoding);
const encodePath = value => value.split('/').map(part => encodeURIComponent(part).replace(/[!'()*]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)).join('/');
const missing = error => error?.code === 'ENOENT';

export function canonicalS3Request(method, pathname, headers, payloadHash) {
  const signedNames = Object.keys(headers).sort();
  // SigV4 requires the final LF on CanonicalHeaders and an additional LF
  // between that block and SignedHeaders in the canonical request.
  const canonicalHeaders = signedNames.map(name => `${name}:${headers[name].trim().replace(/\s+/g, ' ')}`).join('\n') + '\n';
  return { signedNames, canonicalHeaders,
    canonicalRequest: [method, pathname, '', canonicalHeaders, signedNames.join(';'), payloadHash].join('\n') };
}

export function s3Authorization({ method, pathname, headers, payloadHash, region, accessKey, secretKey, amzDate, shortDate }) {
  const { signedNames, canonicalHeaders, canonicalRequest } = canonicalS3Request(method, pathname, headers, payloadHash);
  const scope = `${shortDate}/${region}/s3/aws4_request`;
  const stringToSign = `AWS4-HMAC-SHA256\n${amzDate}\n${scope}\n${sha256(canonicalRequest)}`;
  const dateKey = hmac(`AWS4${secretKey}`, shortDate);
  const regionKey = hmac(dateKey, region);
  const serviceKey = hmac(regionKey, 's3');
  const signingKey = hmac(serviceKey, 'aws4_request');
  const signature = hmac(signingKey, stringToSign, 'hex');
  return { signedNames, canonicalHeaders, canonicalRequest, canonicalRequestHash: sha256(canonicalRequest), scope,
    authorization: `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedNames.join(';')}, Signature=${signature}` };
}

export { encodePath as encodeS3Path };
export const maxStoredObjectBytes = Math.max(16, Math.min(512, Number(process.env.ASSET_STORAGE_MAX_OBJECT_MB) || 256)) * 1024 * 1024;

function safeKey(key) {
  if (typeof key !== 'string' || key.length > 512 || key.includes('\\') || key.startsWith('/') ||
      key.split('/').some(segment => !STORAGE_SEGMENT.test(segment)) || !/[.]([a-z0-9]{1,8})$/i.test(key)) throw new Error('INVALID_UPLOAD_STORAGE_KEY');
  return key;
}

function localMetadataPath(root, key) { return join(root, dirname(key), `.${basename(key)}.cfs-meta`); }

async function writeExclusive(path, bytes) {
  const handle = await open(path, 'wx', 0o600);
  try { await handle.writeFile(bytes); } finally { await handle.close(); }
}

function createLocalAdapter(root) {
  return {
    provider: 'local', persistent: false,
    async put(key, bytes, metadata = {}) {
      safeKey(key);
      if (!Buffer.isBuffer(bytes) || bytes.length > maxStoredObjectBytes) throw new Error('UPLOAD_OBJECT_LIMIT_EXCEEDED');
      await mkdir(join(root, dirname(key)), { recursive: true });
      const path = join(root, key);
      const metaPath = localMetadataPath(root, key);
      const info = { sha256: sha256(bytes), size: bytes.length, contentType: String(metadata.contentType || 'application/octet-stream'),
        writeId: canonicalUuid.test(metadata.writeId || '') ? metadata.writeId : null };
      await writeExclusive(path, bytes); // Never overwrite an existing object.
      try { await writeExclusive(metaPath, Buffer.from(JSON.stringify(info))); }
      catch (error) { await unlink(path).catch(() => {}); throw error; }
      return { provider: 'local', key, created: true, ...info };
    },
    async putFile(key, file, metadata = {}) {
      safeKey(key);
      if (!file || typeof file.path !== 'string' || !Number.isSafeInteger(file.size) || file.size < 1 ||
          file.size > maxStoredObjectBytes || !/^[0-9a-f]{64}$/.test(file.sha256 || '')) throw new Error('UPLOAD_OBJECT_LIMIT_EXCEEDED');
      await mkdir(join(root, dirname(key)), { recursive: true });
      const path = join(root, key);
      const metaPath = localMetadataPath(root, key);
      let linked = false;
      try {
        // Temp upload and local storage often share a filesystem. An atomic
        // hard link avoids writing a second full-sized copy while preserving
        // exclusive-create semantics and the request temp file until DB commit.
        await link(file.path, path);
        linked = true;
      } catch (error) {
        if (error?.code === 'EEXIST') throw error;
        if (!['EXDEV', 'EPERM', 'EACCES', 'ENOSYS', 'ENOTSUP', 'EOPNOTSUPP'].includes(error?.code)) throw error;
      }
      let bytesWritten = 0;
      const digest = createHash('sha256');
      const verifier = new Transform({ transform(chunk, _encoding, callback) {
        bytesWritten += chunk.length;
        digest.update(chunk);
        callback(null, chunk);
      }, flush(callback) {
        if (bytesWritten !== file.size || digest.digest('hex') !== file.sha256) callback(new Error('UPLOAD_INTEGRITY_CHECK_FAILED'));
        else callback();
      }});
      try {
        if (linked) {
          for await (const chunk of createReadStream(path)) {
            bytesWritten += chunk.length;
            digest.update(chunk);
          }
          if (bytesWritten !== file.size || digest.digest('hex') !== file.sha256) throw new Error('UPLOAD_INTEGRITY_CHECK_FAILED');
        } else {
          await pipeline(createReadStream(file.path), verifier, createWriteStream(path, { flags: 'wx', mode: 0o600 }));
        }
      } catch (error) {
        if (error?.code === 'EEXIST') throw error;
        await unlink(path).catch(() => {});
        throw error;
      }
      const info = { sha256: file.sha256, size: file.size, contentType: String(metadata.contentType || 'application/octet-stream'),
        writeId: canonicalUuid.test(metadata.writeId || '') ? metadata.writeId : null };
      try { await writeExclusive(metaPath, Buffer.from(JSON.stringify(info))); }
      catch (error) { await unlink(path).catch(() => {}); throw error; }
      return { provider: 'local', key, created: true, ...info };
    },
    async rollbackPut(key, receipt) {
      if (!receipt?.created || receipt.provider !== 'local' || receipt.key !== key) return false;
      for (const target of [join(root, key), localMetadataPath(root, key)]) {
        try { await unlink(target); } catch (error) { if (!missing(error)) throw error; }
      }
      return true;
    },
    async head(key) {
      safeKey(key);
      let info;
      try { info = await stat(join(root, key)); }
      catch (error) {
        if (missing(error)) throw Object.assign(new Error('UPLOAD_OBJECT_NOT_FOUND'), { status: 404 });
        throw error;
      }
      let metadata = null;
      try { metadata = JSON.parse(await readFile(localMetadataPath(root, key), 'utf8')); }
      catch (error) { if (!missing(error)) throw new Error('UPLOAD_METADATA_INVALID'); }
      return { size: info.size, sha256: metadata?.sha256 || null, contentType: metadata?.contentType || 'application/octet-stream', writeId: metadata?.writeId || null };
    },
    async get(key) {
      const expected = await this.head(key);
      if (expected.size > maxStoredObjectBytes) throw new Error('UPLOAD_DOWNLOAD_LIMIT_EXCEEDED');
      const bytes = await readFile(join(root, safeKey(key)));
      if (expected.sha256 && (sha256(bytes) !== expected.sha256 || bytes.length !== expected.size)) throw new Error('UPLOAD_INTEGRITY_CHECK_FAILED');
      return { bytes, ...expected };
    },
    async openRead(key, range = null) {
      const info = await this.head(key);
      const start = range?.start ?? 0;
      const end = range?.end ?? info.size - 1;
      if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start || end >= info.size) {
        throw Object.assign(new Error('UPLOAD_RANGE_INVALID'), { status: 416, size: info.size });
      }
      let bytesRead = 0;
      const digest = createHash('sha256');
      const verifier = new Transform({ transform(chunk, _encoding, callback) {
        bytesRead += chunk.length;
        digest.update(chunk);
        callback(null, chunk);
      }, flush(callback) {
        if (bytesRead !== end - start + 1 || (!range && info.sha256 && digest.digest('hex') !== info.sha256)) {
          callback(new Error('UPLOAD_INTEGRITY_CHECK_FAILED')); return;
        }
        callback();
      }});
      const stream = createReadStream(join(root, safeKey(key)), { start, end }).pipe(verifier);
      return { stream, ...info,
        statusCode: range ? 206 : 200, contentRange: range ? `bytes ${start}-${end}/${info.size}` : null,
        contentLength: end - start + 1 };
    },
    async delete(key) {
      safeKey(key);
      const path = join(root, key);
      let removed = false;
      for (const target of [path, localMetadataPath(root, key)]) {
        try { await unlink(target); if (target === path) removed = true; }
        catch (error) { if (!missing(error)) throw error; }
      }
      return removed;
    }
  };
}

export function buildS3Adapter(env, { clock = () => new Date() } = {}) {
  const endpointText = String(env.ASSET_STORAGE_ENDPOINT || '').trim();
  const bucket = String(env.ASSET_STORAGE_BUCKET || '').trim();
  const region = String(env.ASSET_STORAGE_REGION || '').trim();
  const accessKey = String(env.ASSET_STORAGE_ACCESS_KEY_ID || '').trim();
  const secretKey = String(env.ASSET_STORAGE_SECRET_ACCESS_KEY || '');
  if (!endpointText || !bucket || !region || !accessKey || !secretKey) throw new Error('S3_STORAGE_CONFIGURATION_REQUIRED');
  if (!/^[a-z0-9][a-z0-9.-]{1,62}[a-z0-9]$/i.test(bucket) || !/^[a-z0-9-]{1,64}$/i.test(region)) throw new Error('S3_STORAGE_CONFIGURATION_INVALID');
  let endpoint;
  try { endpoint = new URL(endpointText); } catch { throw new Error('S3_STORAGE_ENDPOINT_INVALID'); }
  const localTestEndpoint = ['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname) && String(env.NODE_ENV || '') === 'test';
  if ((!['https:', 'http:'].includes(endpoint.protocol)) || (endpoint.protocol !== 'https:' && !localTestEndpoint) ||
      endpoint.username || endpoint.password || endpoint.search || endpoint.hash) throw new Error('S3_STORAGE_ENDPOINT_INVALID');
  const prefix = endpoint.pathname.replace(/\/+$/, '');
  const service = String(env.ASSET_STORAGE_SERVICE || 's3').trim().toLowerCase();
  if (service !== 's3') throw new Error('S3_STORAGE_SERVICE_INVALID');
  const timeoutMs = Math.max(1000, Math.min(30_000, Number(env.ASSET_STORAGE_TIMEOUT_MS) || 10_000));

  async function request(method, key, body = null, contentType = 'application/octet-stream', extraHeaders = {}, payload = {}) {
    safeKey(key);
    const now = clock();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
    const shortDate = amzDate.slice(0, 8);
    const url = new URL(endpoint.origin);
    url.pathname = `${prefix}/${encodePath(bucket)}/${encodePath(key)}`;
    const payloadHash = body === null ? sha256(Buffer.alloc(0)) : Buffer.isBuffer(body) ? sha256(body) : String(payload.sha256 || '');
    if (body !== null && !/^[0-9a-f]{64}$/.test(payloadHash)) throw new Error('UPLOAD_STREAM_DIGEST_REQUIRED');
    const headers = {
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
      host: url.host
    };
    if (method === 'PUT') {
      headers['content-type'] = contentType;
      headers['if-none-match'] = '*';
      headers['x-amz-meta-cfs-sha256'] = payloadHash;
      headers['x-amz-meta-cfs-content-type'] = contentType;
      if (canonicalUuid.test(extraHeaders['x-amz-meta-cfs-write-id'] || '')) {
        headers['x-amz-meta-cfs-write-id'] = String(extraHeaders['x-amz-meta-cfs-write-id']);
      }
    }
    for (const [name, value] of Object.entries(extraHeaders)) headers[name.toLowerCase()] = String(value);
    if (Number.isSafeInteger(payload.size)) headers['content-length'] = String(payload.size);
    headers.authorization = s3Authorization({ method, pathname: url.pathname, headers, payloadHash, region,
      accessKey, secretKey, amzDate, shortDate }).authorization;
    let response;
    try {
      response = await fetch(url, { method, headers, body: body === null ? undefined : body,
        ...(body !== null && !Buffer.isBuffer(body) ? { duplex: 'half' } : {}),
        redirect: 'error', signal: AbortSignal.timeout(timeoutMs) });
    } catch (error) {
      throw Object.assign(new Error('S3_STORAGE_REQUEST_FAILED'), { causeCode: error?.name === 'TimeoutError' ? 'TIMEOUT' : 'NETWORK' });
    }
    if (response.status === 404) throw Object.assign(new Error('UPLOAD_OBJECT_NOT_FOUND'), { status: 404 });
    if (response.status === 412 || response.status === 409) throw Object.assign(new Error('UPLOAD_OBJECT_ALREADY_EXISTS'), { status: 409 });
    if (response.status < 200 || response.status >= 300) {
      await response.body?.cancel().catch(() => {});
      throw Object.assign(new Error('S3_STORAGE_REQUEST_FAILED'), { status: response.status });
    }
    return response;
  }
  return {
    provider: 's3', persistent: true,
    async put(key, bytes, metadata = {}) {
      if (!Buffer.isBuffer(bytes) || bytes.length > maxStoredObjectBytes) throw new Error('UPLOAD_OBJECT_LIMIT_EXCEEDED');
      const contentType = String(metadata.contentType || 'application/octet-stream').slice(0, 127);
      const extra = metadata.writeId ? { 'x-amz-meta-cfs-write-id': metadata.writeId } : {};
      await request('PUT', key, bytes, contentType, extra);
      return { provider: 's3', key, created: true, size: bytes.length, sha256: sha256(bytes), contentType, writeId: metadata.writeId || null };
    },
    async putFile(key, file, metadata = {}) {
      if (!file || typeof file.path !== 'string' || !Number.isSafeInteger(file.size) || file.size < 1 ||
          file.size > maxStoredObjectBytes || !/^[0-9a-f]{64}$/.test(file.sha256 || '')) throw new Error('UPLOAD_OBJECT_LIMIT_EXCEEDED');
      const contentType = String(metadata.contentType || 'application/octet-stream').slice(0, 127);
      const extra = metadata.writeId ? { 'x-amz-meta-cfs-write-id': metadata.writeId } : {};
      await request('PUT', key, createReadStream(file.path), contentType, extra, file);
      return { provider: 's3', key, created: true, size: file.size, sha256: file.sha256, contentType, writeId: metadata.writeId || null };
    },
    async rollbackPut(key, receipt) {
      if (!receipt?.created || receipt.provider !== 's3' || receipt.key !== key) return false;
      await request('DELETE', key);
      return true;
    },
    async head(key) {
      const response = await request('HEAD', key);
      const size = Number(response.headers.get('content-length'));
      const hash = response.headers.get('x-amz-meta-cfs-sha256');
      const contentType = response.headers.get('x-amz-meta-cfs-content-type') || 'application/octet-stream';
      const writeId = response.headers.get('x-amz-meta-cfs-write-id') || null;
      if (!Number.isSafeInteger(size) || size < 0 || !/^[0-9a-f]{64}$/.test(hash || '')) throw new Error('UPLOAD_METADATA_INVALID');
      return { size, sha256: hash, contentType, writeId };
    },
    async get(key) {
      const expected = await this.head(key);
      if (expected.size > maxStoredObjectBytes) throw new Error('UPLOAD_DOWNLOAD_LIMIT_EXCEEDED');
      const response = await request('GET', key);
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length !== expected.size || sha256(bytes) !== expected.sha256) throw new Error('UPLOAD_INTEGRITY_CHECK_FAILED');
      return { bytes, ...expected };
    },
    async openRead(key, range = null) {
      const expected = await this.head(key);
      const start = range?.start ?? 0;
      const end = range?.end ?? expected.size - 1;
      if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start || end >= expected.size) {
        throw Object.assign(new Error('UPLOAD_RANGE_INVALID'), { status: 416, size: expected.size });
      }
      const partial = Boolean(range);
      const response = await request('GET', key, null, undefined,
        partial ? { range: `bytes=${start}-${end}` } : {});
      if ((partial && response.status !== 206) || (!partial && response.status !== 200)) {
        await response.body?.cancel().catch(() => {});
        throw new Error('UPLOAD_RANGE_RESPONSE_INVALID');
      }
      const source = Readable.fromWeb(response.body);
      let actualBytes = 0;
      const actualHash = createHash('sha256');
      const verifier = new Transform({
        flush(callback) {
          const expectedLength = end - start + 1;
          if (actualBytes !== expectedLength || (!partial && expected.sha256 !== null &&
              (actualBytes !== expected.size || actualHash.digest('hex') !== expected.sha256))) {
            callback(new Error('UPLOAD_INTEGRITY_CHECK_FAILED')); return;
          }
          callback();
        },
        transform(chunk, _encoding, callback) { actualBytes += chunk.length; actualHash.update(chunk); callback(null, chunk); }
      });
      return { stream: source.pipe(verifier), ...expected, statusCode: partial ? 206 : 200,
        contentRange: partial ? `bytes ${start}-${end}/${expected.size}` : null, contentLength: end - start + 1 };
    },
    async delete(key) {
      try { await request('DELETE', key); return true; }
      catch (error) { if (error?.status === 404) return false; throw error; }
    }
  };
}

const configuredPathIsDirectory = configuredRoot ? await stat(uploadRoot).then(info => info.isDirectory()).catch(() => false) : false;
const localStorage = createLocalAdapter(uploadRoot);
const activeStorage = storageProvider === 'local'
  ? localStorage
  : storageProvider === 's3' ? (() => {
      const remote = buildS3Adapter(process.env);
      return {
        provider: 's3', persistent: true,
        put: (...args) => remote.put(...args),
        putFile: (...args) => remote.putFile(...args),
        rollbackPut: (...args) => remote.rollbackPut(...args),
        async head(key) {
          try { return await remote.head(key); }
          catch (error) { if (error?.status !== 404) throw error; return localStorage.head(key); }
        },
        async get(key) {
          try { return await remote.get(key); }
          catch (error) { if (error?.status !== 404) throw error; return localStorage.get(key); }
        },
        async openRead(key, range) {
          try { return await remote.openRead(key, range); }
          catch (error) { if (error?.status !== 404) throw error; return localStorage.openRead(key, range); }
        },
        async delete(key) {
          const remoteRemoved = await remote.delete(key);
          const legacyRemoved = await localStorage.delete(key);
          return remoteRemoved || legacyRemoved;
        }
      };
    })()
    : (() => { throw new Error('ASSET_STORAGE_PROVIDER_UNSUPPORTED'); })();

export const uploadStorage = activeStorage;
export const persistentUploadsConfigured = storageProvider === 's3' || Boolean(
  configuredPathIsDirectory && String(process.env.ASSET_UPLOAD_PERSISTENCE_CONFIRMED || '').trim().toLowerCase() === 'yes'
);
const releaseMode = process.env.NODE_ENV === 'production' || process.env.RENDER === 'true' ||
  String(process.env.CFS_RELEASE_MODE || '').trim().toLowerCase() === 'yes';
const persistenceVerified = String(process.env.ASSET_STORAGE_PERSISTENCE_VERIFIED || '').trim().toLowerCase() === 'yes';
const releaseUploadsExplicitlyEnabled = String(process.env.CFS_MEDIA_UPLOADS_ENABLED || '').trim().toLowerCase() === 'true';
export const mediaUploadsEnabled = releaseMode
  ? releaseUploadsExplicitlyEnabled && persistentUploadsConfigured && persistenceVerified
  : String(process.env.CFS_MEDIA_UPLOADS_ENABLED || '').trim().toLowerCase() !== 'false';
export const storageProviderStatus = Object.freeze({
  provider: storageProvider,
  configured: storageProvider === 'local' || Boolean(activeStorage),
  persistentConfigured: persistentUploadsConfigured,
  persistenceVerified,
  uploadsEnabled: mediaUploadsEnabled
});

export function createLocalUploadStorage(root) { return createLocalAdapter(resolve(root)); }
