import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdtemp, writeFile, unlink, rmdir, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const port = await new Promise((resolve, reject) => {
  const probe = createServer();
  probe.once('error', reject);
  probe.listen(0, '127.0.0.1', () => { const selected = probe.address().port; probe.close(() => resolve(selected)); });
});
const uploadRoot = await mkdtemp(join(tmpdir(), 'cfs-upload-test-'));
await writeFile(join(uploadRoot, 'probe.txt'), 'mounted upload');
const env = { ...process.env, HOST: '127.0.0.1', PORT: String(port), ASSET_UPLOAD_ROOT: uploadRoot };
delete env.DATABASE_URL;
delete env.APP_BASE_URL;
const server = spawn(process.execPath, ['server.js'], { cwd: new URL('..', import.meta.url), env, stdio: ['ignore', 'ignore', 'pipe'] });
let serverErrors = '';
server.stderr.on('data', chunk => { serverErrors = (serverErrors + chunk.toString()).slice(-4000); });
const base = `http://127.0.0.1:${port}`;
try {
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    try { ready = (await fetch(`${base}/api/health`)).ok; } catch { /* server still starting */ }
    if (ready) break;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert(ready, `Server did not start: ${serverErrors}`);
  for (const path of ['/', '/pages/login.html', '/assets/css/styles.css', '/widgets/scene.html', '/games/runtime.html', '/auth/tiktok/callback.html', '/.well-known/security.txt', '/config/monetization.json']) {
    assert.equal((await fetch(base + path)).status, 200, `${path} should be public`);
  }
  // HTTP regression: anonymous Creator uploads must fail before reading or
  // writing upload bytes, without a configured database or session.
  const anonymousUpload = await fetch(base + '/api/creator/widget-studio/assets', {
    method: 'POST',
    headers: { 'content-type': 'image/png' },
    body: Buffer.from('not-a-real-image')
  });
  assert.equal(anonymousUpload.status, 401,
    'Anonymous Creator upload must be denied before storing bytes');
  assert.deepEqual(await anonymousUpload.json(), { error: 'AUTHENTICATION_REQUIRED' });
  assert.deepEqual((await readdir(uploadRoot)).sort(), ['probe.txt'],
    'Anonymous HTTP upload must not create files');

  const anonymousAccessGrant = await fetch(`${base}/api/creator/storage-access/asset/123e4567-e89b-42d3-a456-426614174000` , { method: 'POST' });
  assert.equal(anonymousAccessGrant.status, 401,
    'Temporary object access may only be issued to an authenticated owner');
  assert.deepEqual(await anonymousAccessGrant.json(), { error: 'AUTHENTICATION_REQUIRED' });
  const invalidAnonymousCapability = await fetch(`${base}/assets/uploads/123e4567-e89b-42d3-a456-426614174000-123e4567-e89b-42d3-a456-426614174123.png?access_token=forged`);
  assert.equal(invalidAnonymousCapability.status, 401,
    'Forged or absent temporary object capabilities must not bypass private media access');

  // HTTP boundary must reject an oversized declared body before upload
  // storage or database access. Use the server's global Content-Length guard.
  const oversizedUpload = await fetch(base + '/api/creator/widget-studio/assets', {
    method: 'POST',
    headers: { 'content-type': 'image/png' },
    body: Buffer.alloc(16 * 1024 * 1024 + 1)
  });
  assert.equal(oversizedUpload.status, 413,
    'Oversized HTTP upload must return 413 before authentication or storage');
  assert.deepEqual(await oversizedUpload.json(), { error: 'PAYLOAD_TOO_LARGE' });
  assert.deepEqual((await readdir(uploadRoot)).sort(), ['probe.txt'],
    'Oversized HTTP upload must not create files');

  // This OBS page embeds a signed bearer token in its query string. Neither
  // static assets nor later same-origin navigation may receive that full URL
  // through Referer, and the HTML should never remain in a shared cache.
  const signedPage = base + '/widgets/stream-maker.html?token=' +
    '123e4567-e89b-42d3-a456-426614174001' + 'a'.repeat(43) + '&element=counter';
  for (const method of ['GET', 'HEAD']) {
    const response = await fetch(signedPage, { method });
    assert.equal(response.status, 200, 'Signed OBS document must remain accessible');
    assert.equal(response.headers.get('referrer-policy'), 'no-referrer',
      'OBS bearer URL must not leak through same-origin Referer');
    assert.equal(response.headers.get('cache-control'), 'no-store',
      'Signed OBS document must not be cached');
    assert.match(response.headers.get('x-robots-tag') || '', /noindex/,
      'OBS output cannot be indexed');
    if (method === 'GET') {
      const page = await response.text();
      assert.match(page, /meta name="referrer" content="no-referrer"/);
      assert.match(page, /stream-maker-output\.js/);
    }
  }
  // The JSON endpoint also carries the capability token in its URL
  // pathname. Direct navigation must not expose that path as a Referer.
  for (const method of ['GET', 'HEAD']) {
    const response = await fetch(base + '/api/public/stream-maker/' +
      '123e4567-e89b-42d3-a456-426614174001' + 'a'.repeat(43), { method });
    assert.equal(response.status, 404,
      'Without configured signing secret or DB, signed API must fail closed');
    assert.equal(response.headers.get('referrer-policy'), 'no-referrer',
      'Bearer API path must never enter browser Referer headers');
    assert.equal(response.headers.get('cache-control'), 'no-store',
      'Even failed signed capability responses must not be cached');
    assert.match(response.headers.get('x-robots-tag') || '', /noindex/,
      'Signed API must be explicitly excluded from indexing');
  }
  const ordinaryPage = await fetch(base + '/widgets/scene.html');
  assert.equal(ordinaryPage.headers.get('referrer-policy'),
    'strict-origin-when-cross-origin', 'Other site pages retain global referrer behavior');
  assert.equal(ordinaryPage.headers.get('cache-control'), 'no-cache',
    'Other HTML caching policy remains untouched');
  const sharedCss = await fetch(base + '/assets/css/stream-maker-output.css');
  assert.equal(sharedCss.headers.get('cache-control'), 'public, max-age=3600',
    'Public static CSS may remain cacheable');

  for (const page of (await readdir(new URL('../pages/', import.meta.url))).filter(name => name.endsWith('.html'))) {
    assert.equal((await fetch(`${base}/pages/${page}`)).status, 200, `${page} should be reachable`);
  }
  for (const path of ['/server.js', '/src/auth.js', '/scripts/migrate.js', '/migrations/001_initial.sql', '/package.json', '/.env.example', '/.git/config', '/codex_handover/brand/cfs-zockt-mark-clean.png', '/assets/../server.js']) {
    assert.equal((await fetch(base + path)).status, 403, `${path} should be private`);
  }
  // X-Request-ID is untrusted. Valid correlation IDs remain stable, but
  // arbitrary text, secrets, and overly large input must never be reflected.
  const validRequestId = "request.ci-123";
  const validIdResponse = await fetch(base + "/api/health", {
    headers: { "x-request-id": validRequestId }
  });
  assert.equal(validIdResponse.headers.get("x-request-id"), validRequestId);
  for (const badId of ["../private-file", "alice@example.test",
    "<script>alert(1)</script>", "x".repeat(200)]) {
    const response = await fetch(base + "/api/health", {
      headers: { "x-request-id": badId }
    });
    assert.equal(response.status, 200,
      "Unsafe client correlation IDs must not break normal requests");
    const echoed = response.headers.get("x-request-id");
    assert.match(echoed || "", /^[a-f0-9-]{36}$/i,
      "Unsafe IDs must be replaced with a bounded server-generated UUID");
    assert.notEqual(echoed, badId);
  }
  const defaultId = (await fetch(base + "/api/health")).headers.get("x-request-id");
  assert.match(defaultId || "", /^[a-f0-9-]{36}$/i);

  const publicStatusResponse = await fetch(`${base}/api/public/status`);
  assert.equal(publicStatusResponse.status, 200, 'Public status endpoint must remain reachable');
  const publicStatus = await publicStatusResponse.json();
  assert.equal(publicStatus.ok, true);
  assert.equal(publicStatus.status, 'degraded', 'Without a database the site must not advertise full readiness');
  assert.match(publicStatus.message, /Anmeldung|Creator/, 'Degraded response must explain affected account functions');
  assert(!JSON.stringify(publicStatus).includes('DATABASE_URL'), 'Do not leak database configuration');

  // When account storage is deliberately absent, published OBS scenes must
  // match widget/Maker output and return an indistinguishable 404, not an
  // internal 500 error. HEAD must obey the same availability contract.
  const absentScene = "/api/public/scenes/123e4567-e89b-42d3-a456-426614174112";
  for (const method of ["GET", "HEAD"]) {
    for (const path of [absentScene, "/api/public/scenes/invalid-scene"]) {
      const response = await fetch(base + path, { method });
      assert.equal(response.status, 404,
        "Public scene must not leak storage availability or resource existence");
      assert.equal(response.headers.get("cache-control"), "no-store",
        "Unavailable OBS projections must never be cached");
      assert.equal(response.headers.get("x-content-type-options"), "nosniff");
      if (method === "GET") {
        assert.deepEqual(await response.json(), { error: "SCENE_NOT_FOUND" });
      }
    }
    const widget = await fetch(base +
      "/api/public/widgets/123e4567-e89b-42d3-a456-426614174113", { method });
    assert.equal(widget.status, 404, "Public widget must keep its offline 404 behavior");
  }

  const accountResponse = await fetch(`${base}/api/account/me`);
  assert.equal(accountResponse.status, 200);
  assert.equal((await accountResponse.json()).authenticated, false, 'Anonymous visitor must not be logged in');

  const creatorResponse = await fetch(`${base}/api/creator/projects`);
  assert.equal(creatorResponse.status, 401, 'Creator projects must require login');

  const registerResponse = await fetch(`${base}/api/account/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: base },
    body: JSON.stringify({
      display_name: 'Test Creator', email: 'test@example.com', password: 'test-test-test-test',
      terms_accepted: true, privacy_acknowledged: true, beta_acknowledged: true, age_18_confirmed: true
    })
  });
  assert.equal(registerResponse.status, 403, 'Registration must remain closed without explicit public or local acceptance opt-in');
  assert.equal((await registerResponse.json()).code, 'registration_closed');

  const foreignOrigin = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://evil.example' },
    body: JSON.stringify({ email: 'test@example.com', password: 'invalid' })
  });
  assert.equal(foreignOrigin.status, 403, 'Cross-origin mutation should be denied');
  assert.equal((await foreignOrigin.json()).error, 'ORIGIN_NOT_ALLOWED');
  const sameOrigin = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: base },
    body: JSON.stringify({ email: 'test@example.com', password: 'invalid' })
  });
  assert.notEqual(sameOrigin.status, 403, 'Same-origin mutation should reach the API handler');
  for (const path of ['/api/creator/media/videos', '/api/creator/media/clips', '/api/creator/widget-studio/assets']) {
    const response = await fetch(base + path, {
      method: 'POST',
      headers: { 'content-type': path.includes('assets') ? 'image/png' : 'video/mp4', origin: base },
      body: Buffer.from('unauthenticated upload')
    });
    assert.equal(response.status, 401, `${path} should reject unauthenticated uploads`);
    assert.equal((await response.json()).error, 'AUTHENTICATION_REQUIRED');
  }
  for (const method of ['GET', 'HEAD']) {
    const response = await fetch(`${base}/assets/uploads/probe.txt`, { method });
    assert.equal(response.status, 401, 'Unregistered upload bytes must not be publicly accessible');
  }
  console.log('Static boundary: 51 HTML pages reachable; internal files denied; mounted uploads require authentication; creator uploads require authentication; cross-origin mutations denied.');
} finally {
  server.kill();
  await unlink(join(uploadRoot, 'probe.txt'));
  await rmdir(uploadRoot);
}

// Keep the project boundary guard in the regular root check without
// broadening its marker list to ordinary CFS terms such as budget/account.
await import('./test-project-boundaries.mjs');
await import('./test-additive-migration-package.mjs');
await import('./test-playstation-import.mjs');
await import('./test-tiktok-persistence.mjs');
await import('./test-youtube-oauth.mjs');
