import { isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { statSync } from 'node:fs';

const configured = process.env.ASSET_UPLOAD_ROOT?.trim();
if (configured && !isAbsolute(configured)) throw new Error('ASSET_UPLOAD_ROOT muss ein absoluter Pfad sein.');
const storageProvider = String(process.env.ASSET_STORAGE_PROVIDER || 'local').trim().toLowerCase();
const bucketConfigured = Boolean(String(process.env.ASSET_STORAGE_BUCKET || '').trim());
if (storageProvider !== 'local') throw new Error('ASSET_STORAGE_PROVIDER_UNSUPPORTED: Nur die lokale Ablage ist in dieser Installation implementiert.');
if (bucketConfigured) throw new Error('ASSET_STORAGE_BUCKET_UNSUPPORTED: Bucket-Uploads sind in dieser Installation nicht implementiert; lokale Ablage wurde nicht als Ersatz aktiviert.');
export const uploadRoot = configured
  ? resolve(configured)
  : resolve(fileURLToPath(new URL('../assets/uploads/', import.meta.url)));
let configuredPathIsDirectory = false;
if (configured) {
  try { configuredPathIsDirectory = statSync(uploadRoot).isDirectory(); } catch { configuredPathIsDirectory = false; }
}
// An absolute path only selects the local write target. It does not prove that
// the target survives a deployment/restart. The operator must explicitly
// confirm the mounted persistent volume after verifying the provider setup.
export const persistentUploadsConfigured = Boolean(
  configured && configuredPathIsDirectory && String(process.env.ASSET_UPLOAD_PERSISTENCE_CONFIRMED || '').trim().toLowerCase() === 'yes'
);
