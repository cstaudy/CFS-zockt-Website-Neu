import assert from 'node:assert/strict';
import { request as httpRequest } from 'node:http';
import { randomUUID } from 'node:crypto';
const ciLauncherSecret = 'ci-bridge-local-only-secret-for-sync-tests';
const ciDeviceSigningSecret = 'ci-device-signing-secret-for-local-only-tests';
import pg from 'pg';
import { totpCode } from '../src/totp.js';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { access, writeFile, unlink, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { uploadRoot, uploadStorage } from '../src/upload-storage.js';

// Never run destructive acceptance tests on a production or staging DB.
const databaseUrl = process.env.DATABASE_URL || '';
let dbHost = '';
try { dbHost = new URL(databaseUrl).hostname; } catch {}
if (process.env.CFS_CI_DATABASE_ACCEPTANCE !== 'yes' ||
    !['127.0.0.1', 'localhost', '::1'].includes(dbHost)) {
  throw new Error('Acceptance test blocked: requires explicit CI opt-in and a local disposable PostgreSQL database.');
}
const root = fileURLToPath(new URL('../', import.meta.url));
const port = await new Promise((resolve, reject) => {
  const listener = createServer();
  listener.once('error', reject);
  listener.listen(0, '127.0.0.1', () => {
    const selected = listener.address().port;
    listener.close(() => resolve(selected));
  });
});
const base = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ['scripts/start.js'], {
  cwd: root,
  env: {
    ...process.env,
    SESSION_SECRET: process.env.SESSION_SECRET || 'cfs-ci-account-flow-session-secret-only',
    HOST: '127.0.0.1',
    PORT: String(port),
    MIGRATION_BASELINE_ON_START: 'no',
    CFS_LOGIN_THROTTLE_SOCKET_MODE: 'enabled',
    LAUNCHER_BRIDGE_SECRET: ciLauncherSecret,
    LAUNCHER_LEGACY_BRIDGE_ENABLED: 'true',
    LAUNCHER_DEVICE_SIGNING_SECRET: ciDeviceSigningSecret
  },
  stdio: ['ignore', 'pipe', 'pipe']
});
let output = '';
for (const pipe of [server.stdout, server.stderr]) {
  pipe.on('data', chunk => { output = (output + chunk.toString()).slice(-6000); });
}
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const storedObjectFiles = leaf => [leaf, `.${leaf}.cfs-meta`].sort();
async function request(method, path, { body, cookie, extraHeaders } = {}) {
  const headers = { origin: base, ...(extraHeaders || {}) };
  if (cookie) headers.cookie = cookie;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const response = await fetch(base + path, {
    method, headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(8000)
  });
  const data = await response.json();
  return { status: response.status, data, cookie: response.headers.get('set-cookie')?.split(';')[0] || '' };
}
async function countMedia(path, cookie) {
  let total = 0;
  for (let offset = 0; offset <= 10000; offset += 100) {
    const page = await request('GET', `${path}?limit=100&offset=${offset}`, { cookie });
    assert.equal(page.status, 200, `Media pagination failed: ${JSON.stringify(page.data)}`);
    total += Array.isArray(page.data.media) ? page.data.media.length : 0;
    if (!page.data.pagination?.has_more) return total;
  }
  throw new Error('Media pagination exceeded the bounded test window.');
}
try {
  let ready = false;
  for (let attempt = 0; attempt < 80; attempt++) {
    if (server.exitCode !== null) throw new Error(`Server exited during startup: ${output}`);
    try {
      const response = await request('GET', '/api/ready');
      if (response.status === 200 && response.data?.ok === true) { ready = true; break; }
    } catch { /* server not ready yet */ }
    await delay(125);
  }
  assert(ready, `Server did not become database-ready: ${output}`);

  const email = `creator-ci-${randomUUID()}@example.test`;
  const password = 'ci-passphrase-is-very-long';
  const registration = {
    email, password, display_name: 'CI Creator',
    terms_accepted: true, privacy_acknowledged: true,
    beta_acknowledged: true, age_18_confirmed: true
  };

  assert.equal((await request('GET', '/api/account/me')).data.authenticated, false, 'Anonymous visitor must not have a session');
  assert.equal((await request('GET', '/api/creator/projects')).status, 401, 'Creator data must be private');
  assert.equal((await request('POST', '/api/account/register', { body: { ...registration, password: 'too-short' } })).status, 400,
    'Registration must enforce a sufficiently long password');

  const created = await request('POST', '/api/account/register', { body: registration });
  assert.equal(created.status, 201, `Registration failed: ${JSON.stringify(created.data)}`);
  assert.equal(created.data.account?.email, email);
  assert(created.cookie.startsWith('cfs_session='), 'Registration must create a session cookie');
  assert.equal((await request('POST', '/api/account/register', { body: registration })).status, 409,
    'A duplicate registered email must not create another account');
  assert.equal((await request('POST', '/api/account/login', { body: { email, password: 'wrong-password' } })).status, 401,
    'Incorrect credentials must not log in');

  const authenticated = await request('GET', '/api/account/me', { cookie: created.cookie });
  assert.equal(authenticated.status, 200);
  assert.equal(authenticated.data.authenticated, true, 'Session must authenticate subsequent requests');
  assert.equal(authenticated.data.account?.email, email);
  assert.equal((await request('GET', '/api/admin/status', { cookie: created.cookie })).status, 403,
    'Normal creators must not receive admin access');

  const saved = await request('POST', '/api/creator/projects', {
    cookie: created.cookie,
    body: { kind: 'widget', name: 'CI Widget', data: { headline: 'Saved creator content' } }
  });
  assert.equal(saved.status, 201, `Creator save failed: ${JSON.stringify(saved.data)}`);
  const projectId = saved.data.project?.id;
  assert(projectId, 'Saved project must have an ID');

  const listed = await request('GET', '/api/creator/projects', { cookie: created.cookie });
  assert.equal(listed.status, 200);
  assert(listed.data.projects?.some(p => p.id === projectId && p.data?.headline === 'Saved creator content'),
    'Creator data must be persisted and readable');

  const edited = await request('PATCH', `/api/creator/projects/${encodeURIComponent(projectId)}`, {
    cookie: created.cookie,
    body: {
      name: 'Updated CI Widget',
      data: { headline: 'Updated content' },
      expected_version: saved.data.project.version
    }
  });
  assert.equal(edited.status, 200, `Creator update failed: ${JSON.stringify(edited.data)}`);
  assert.equal(edited.data.project?.name, 'Updated CI Widget');

  // Every creator endpoint must enforce ownership, not just authentication.
  const secondEmail = `creator-other-${randomUUID()}@example.test`;
  const second = await request('POST', '/api/account/register', {
    body: { ...registration, email: secondEmail, display_name: 'Second Creator' }
  });
  assert.equal(second.status, 201, 'Second creator registration must succeed');
  const otherCookie = second.cookie;
  // Stream Maker private API: model validation, owner isolation, optimistic
  // versions and source-token rotation without enabling anonymous output.
  assert.equal((await request('GET', '/api/creator/stream-maker')).status, 401,
    'Anonymous visitors cannot enumerate private Stream Maker bundles');
  assert.equal((await request('POST', '/api/creator/stream-maker', {
    cookie: created.cookie, body: null
  })).status, 400, 'A null Stream Maker payload must be rejected');
  assert.equal((await request('POST', '/api/creator/stream-maker', {
    cookie: created.cookie,
    body: { config: { name: 'Bad element', elements: [
      { id: '<script>', template: 'counter' }
    ] } }
  })).status, 400, 'Malformed Stream Maker element IDs must be rejected');
  const makerCreated = await request('POST', '/api/creator/stream-maker', {
    cookie: created.cookie,
    body: { config: { name: 'Private CI Maker', elements: [
      { id: 'ci_counter', template: 'counter', value: 0 }
    ], source: 'https://evil.example/secret.png' } }
  });
  assert.equal(makerCreated.status, 201, 'Private Maker create failed: ' + JSON.stringify(makerCreated.data));
  const makerId = makerCreated.data.bundle.id;
  const makerOriginal = makerCreated.data.bundle.public_token;
  assert.match(makerOriginal, /^[0-9a-f-]{36}[A-Za-z0-9_-]{43}$/i);
  assert.equal(makerCreated.data.bundle.config.source, '',
    'Untrusted external image URLs may not enter saved Stream Maker bundles');
  const signedPublicMaker = await request('GET', '/api/public/stream-maker/' + makerOriginal);
  assert.equal(signedPublicMaker.status, 200,
    'Signed source must be usable as an OBS Browser Source without cookies');
  assert.equal(signedPublicMaker.data.config.elements[0].id, 'ci_counter');
  assert.equal(signedPublicMaker.data.config.elements[0].value, 0);
  assert.equal(signedPublicMaker.data.config.source, '');
  assert.equal(signedPublicMaker.data.public_token, undefined);
  assert.equal(JSON.stringify(signedPublicMaker.data).includes(email), false,
    'Public Maker projection must not contain Creator emails');
  assert.equal(JSON.stringify(signedPublicMaker.data).includes(makerOriginal), false,
    'Public Maker projection must not echo the capability token');
  assert.equal((await request('GET', '/api/public/stream-maker/' + makerId)).status, 404,
    'Knowledge of a project UUID alone does not grant public output access');
  const tamperedMakerToken = makerOriginal.slice(0, -1) +
    (makerOriginal.endsWith('a') ? 'b' : 'a');
  assert.equal((await request('GET', '/api/public/stream-maker/' + tamperedMakerToken)).status, 404,
    'A token with a modified signature may not expose any data');
  assert.equal((await request('POST', '/api/creator/projects', {
    cookie: created.cookie,
    body: { kind: 'stream', name: 'Bypass', data: { type: 'stream_maker' } }
  })).status, 409, 'Generic project create cannot bypass Stream Maker validation');
  assert.equal((await request('PATCH', '/api/creator/projects/' + makerId, {
    cookie: created.cookie,
    body: { data: { elements: [] }, expected_version: makerCreated.data.bundle.version }
  })).status, 409, 'Generic project updates cannot replace protected Maker data');
  assert.equal((await request('DELETE', '/api/creator/projects/' + makerId, {
    cookie: created.cookie,
    body: { expected_version: makerCreated.data.bundle.version }
  })).status, 409, 'Generic project archive cannot bypass Maker revisions');
  for (const method of ['GET', 'PUT', 'DELETE']) {
    const query = await request(method, '/api/creator/stream-studio/projects/' + makerId, {
      cookie: created.cookie,
      ...(method === 'PUT'
        ? { body: { title: 'Foreign API override', data: {}, expected_version: makerCreated.data.bundle.version } }
        : method === 'DELETE'
          ? { body: { expected_version: makerCreated.data.bundle.version } }
          : {})
    });
    assert.equal(query.status, 404, 'Stream Studio API cannot modify Stream Maker private bundles');
  }
  assert.equal((await request('GET', '/api/creator/stream-maker', {
    cookie: otherCookie
  })).data.bundles.some(b => b.id === makerId), false,
  'Second Creator cannot see Maker private records');
  assert.equal((await request('PUT', '/api/creator/stream-maker/' + makerId, {
    cookie: otherCookie,
    body: { version: makerCreated.data.bundle.version,
      config: { elements: [{ id: 'other', template: 'counter' }] } }
  })).status, 404, 'Second Creator cannot edit another Maker bundle');
  assert.equal((await request('PUT', '/api/creator/stream-maker/' + makerId, {
    cookie: created.cookie,
    body: { version: 9999, config: { elements: [{ id: 'ci_counter', template: 'counter' }] } }
  })).status, 409, 'Stale Maker versions cannot overwrite current configuration');
  assert.equal((await request('POST', '/api/creator/stream-maker/' + makerId + '/control', {
    cookie: created.cookie, body: { element: 'ci_counter', action: 'not-a-control' }
  })).status, 400, 'Unknown Maker control actions must be rejected');
  const counterChanged = await request('POST', '/api/creator/stream-maker/' + makerId + '/control', {
    cookie: created.cookie, body: { element: 'ci_counter', action: 'plus' }
  });
  assert.equal(counterChanged.status, 200);
  assert.equal(counterChanged.data.bundle.config.elements[0].value, 1);
  assert.equal((await request('GET', '/api/public/stream-maker/' + makerOriginal))
    .data.config.elements[0].value, 1,
    'Public Maker counter must reflect the owner-approved control state');
  assert.equal((await request('POST', '/api/creator/stream-maker/' + makerId + '/control', {
    cookie: otherCookie, body: { element: 'ci_counter', action: 'plus' }
  })).status, 404, 'Foreign accounts cannot change control state');
  const rotate = await request('POST', '/api/creator/stream-maker/' + makerId + '/rotate-token', {
    cookie: created.cookie, body: { version: counterChanged.data.bundle.version }
  });
  assert.equal(rotate.status, 200);
  assert.notEqual(rotate.data.bundle.public_token, makerOriginal,
    'Explicit token rotation must invalidate the previous capability');
  assert.equal((await request('GET', '/api/public/stream-maker/' + makerOriginal)).status, 404,
    'Rotating the OBS source token must revoke the old URL immediately');
  assert.equal((await request('GET', '/api/public/stream-maker/' +
    rotate.data.bundle.public_token)).status, 200,
    'New signed OBS URL must work after rotation');
  assert.equal((await request('POST', '/api/creator/stream-maker/' + makerId + '/rotate-token', {
    cookie: created.cookie, body: { version: counterChanged.data.bundle.version }
  })).status, 409, 'Old token revisions must not rotate again');
  const makerSaved = await request('PUT', '/api/creator/stream-maker/' + makerId, {
    cookie: created.cookie,
    body: { version: rotate.data.bundle.version,
      config: { name: 'Saved CI Maker', elements: [
        { id: 'ci_counter', template: 'counter', value: 7 }
      ] } }
  });
  assert.equal(makerSaved.status, 200);
  assert.equal(makerSaved.data.bundle.config.elements[0].value, 7);
  const makerDeleted = await request('DELETE', '/api/creator/stream-maker/' + makerId, {
    cookie: created.cookie, body: { version: makerSaved.data.bundle.version }
  });
  assert.equal(makerDeleted.status, 200);
  assert.equal((await request('GET', '/api/creator/stream-maker', {
    cookie: created.cookie
  })).data.bundles.some(x => x.id === makerId), false,
  'Archived Creator Maker bundles must not appear in private list');
  assert.equal((await request('PUT', '/api/creator/stream-maker/' + makerId, {
    cookie: created.cookie,
    body: { version: makerSaved.data.bundle.version, config: { elements: [
      { id: 'ci_counter', template: 'counter' }
    ] } }
  })).status, 404, 'Archived Maker bundles cannot be edited');
  assert.equal((await request('GET', '/api/public/stream-maker/' +
    encodeURIComponent(rotate.data.bundle.public_token))).status, 404,
    'Archiving Maker source must immediately revoke the previously valid OBS URL');

  // Creator presets are private, bounded and protect against stale editing.
  assert.equal((await request('GET','/api/creator/presets/caption')).status,401,
    'Anonymous visitors cannot list private Creator presets');
  assert.equal((await request('POST','/api/creator/presets',{
    cookie:created.cookie,body:null
  })).status,400,'Null preset requests must be rejected');
  assert.equal((await request('POST','/api/creator/presets',{
    cookie:created.cookie,body:{kind:'caption',name:'Bad data',data:[]}
  })).status,400,'Preset data cannot be an array');
  assert.equal((await request('POST','/api/creator/presets',{
    cookie:created.cookie,body:{kind:'caption',name:'Oversized preset',
      data:{text:'a'.repeat(70000)}}
  })).status,413,'Preset JSONB data must respect the size limit');
  const presetCreated = await request('POST','/api/creator/presets',{
    cookie:created.cookie,body:{kind:'caption',name:'CI Caption',data:{text:'First version'}}
  });
  assert.equal(presetCreated.status,201,`Preset creation failed: ${JSON.stringify(presetCreated.data)}`);
  const presetId = presetCreated.data.preset.id;
  assert.equal((await request('POST','/api/creator/presets',{
    cookie:created.cookie,body:{kind:'caption',name:'CI Caption',data:{}}
  })).status,409,'Creator duplicate preset names must be rejected');
  assert.equal((await request('GET','/api/creator/presets/caption',{
    cookie:otherCookie
  })).data.presets.some(item=>item.id===presetId),false,
  'Another creator cannot view private caption presets');
  assert.equal((await request('PUT','/api/creator/presets/' + presetId,{
    cookie:otherCookie,
    body:{kind:'caption',name:'Foreign change',data:{},expected_updated_at:presetCreated.data.preset.updated_at}
  })).status,404,'Another creator cannot update private presets');
  const presetUpdated = await request('PUT','/api/creator/presets/' + presetId,{
    cookie:created.cookie,
    body:{kind:'caption',name:'CI Caption',data:{text:'Second version'},
      expected_updated_at:presetCreated.data.preset.updated_at}
  });
  assert.equal(presetUpdated.status,200,`Preset update failed: ${JSON.stringify(presetUpdated.data)}`);
  assert.equal((await request('PUT','/api/creator/presets/' + presetId,{
    cookie:created.cookie,
    body:{kind:'caption',name:'CI Caption',data:{text:'Stale'},
      expected_updated_at:presetCreated.data.preset.updated_at}
  })).status,409,'Stale preset revisions cannot overwrite later edits');
  const presetRace = await Promise.all(['Concurrent A', 'Concurrent B'].map(name =>
    request('PUT', '/api/creator/presets/' + presetId, {
      cookie: created.cookie, body: {
        kind: 'caption', name, data: { text: name },
        expected_updated_at: presetUpdated.data.preset.updated_at
      }
    })
  ));
  assert.deepEqual(presetRace.map(result => result.status).sort((a, b) => a - b), [200, 409],
    'Two writers must never overwrite one another with the same preset revision');
  assert.equal((await request('DELETE','/api/creator/presets/' + presetId,{
    cookie:otherCookie
  })).status,404,'Other creators cannot delete private presets');
  assert.equal((await request('DELETE','/api/creator/presets/' + presetId,{
    cookie:created.cookie
  })).status,200,'Owner can delete their own caption preset');
  assert.equal((await request('GET','/api/creator/presets/caption',{
    cookie:created.cookie
  })).data.presets.some(item=>item.id===presetId),false,
  'Deleted presets must disappear from the library');

  const foreignList = await request('GET', '/api/creator/projects', { cookie: otherCookie });
  assert.equal(foreignList.status, 200);
  assert(!foreignList.data.projects?.some(p => p.id === projectId),
    'Creator B must never see creator A projects');

  for (const [verb, path, body] of [
    ['PATCH', `/api/creator/projects/${encodeURIComponent(projectId)}`, { name: 'Hijacked widget', expected_version: edited.data.project.version }],
    ['DELETE', `/api/creator/projects/${encodeURIComponent(projectId)}`, { expected_version: edited.data.project.version }]
  ]) {
    const denied = await request(verb, path, { cookie: otherCookie, body });
    assert([404, 409].includes(denied.status),
      `Cross-account project modifications must not reveal or modify another creator data (${verb} returned ${denied.status})`);
  }
  const stillOwned = await request('GET', '/api/creator/projects', { cookie: created.cookie });
  assert(stillOwned.data.projects?.some(p => p.id === projectId && p.name === 'Updated CI Widget'),
    'Foreign modification attempts must not change the owner project');

  const sceneCreated = await request('POST', '/api/creator/widget-studio/scenes', {
    cookie: created.cookie, body: { name: 'Owner Scene', config: { marker: 'private scene' } }
  });
  assert.equal(sceneCreated.status, 201, `Scene creation failed: ${JSON.stringify(sceneCreated.data)}`);
  const sceneId = sceneCreated.data.scene?.id;
  assert(sceneId);
  assert(!(await request('GET', '/api/creator/widget-studio/scenes', {
    cookie: otherCookie
  })).data.scenes?.some(scene => scene.id === sceneId),
    'Second creator must not see owner scenes');
  assert.equal((await request('PUT', `/api/creator/widget-studio/scenes/${sceneId}`, {
    cookie: otherCookie, body: { name: 'Stolen Scene' }
  })).status, 404, 'Second creator must not edit foreign scenes');
  assert.equal((await request('POST', `/api/creator/widget-studio/scenes/${sceneId}/publish`, {
    cookie: otherCookie, body: {}
  })).status, 404, 'Second creator must not publish foreign scenes');

  const widgetCreated = await request('POST', '/api/creator/widget-studio/widgets', {
    cookie: created.cookie, body: { name: 'Owner Widget', widget_type: 'manual_counter' }
  });
  assert.equal(widgetCreated.status, 201, `Widget creation failed: ${JSON.stringify(widgetCreated.data)}`);
  const widgetId = widgetCreated.data.widget?.id;
  assert(widgetId);
  const foreignWidgetList = await request('GET', '/api/creator/widget-studio/widgets', {
    cookie: otherCookie
  });
  assert.equal(foreignWidgetList.status, 200);
  assert.equal(foreignWidgetList.data.ok, true, 'Authenticated widget list must satisfy the shared success response contract');
  assert(Array.isArray(foreignWidgetList.data.widgets));
  assert(Array.isArray(foreignWidgetList.data.registry));
  assert(Number.isSafeInteger(foreignWidgetList.data.limits?.max_widgets));
  const ownerWidgetList = await request('GET', '/api/creator/widget-studio/widgets', { cookie: created.cookie });
  assert.equal(ownerWidgetList.status, 200);
  assert.equal(ownerWidgetList.data.ok, true);
  assert(ownerWidgetList.data.widgets.some(widget => widget.id === widgetId), 'Widget list response must retain the created widget after refresh');
  assert(!foreignWidgetList.data.widgets?.some(widget => widget.id === widgetId),
    'Creator B must not see creator A widgets');
  for (const [verb, suffix] of [['GET', ''], ['PUT', '/draft'], ['POST', '/publish']]) {
    const denied = await request(verb, `/api/creator/widget-studio/widgets/${widgetId}${suffix}`, {
      cookie: otherCookie, body: verb === 'GET' ? undefined : { name: 'Stolen Widget' }
    });
    assert.equal(denied.status, 404, 'Foreign widget access must return not found');
  }
  assert.equal((await request('GET', `/api/creator/widget-studio/widgets/${widgetId}`, {
    cookie: created.cookie
  })).status, 200, 'Owner must still access their own widget');

  // A published OBS/widget snapshot is immutable until explicitly republished.
  assert.equal((await request('PUT', `/api/creator/widget-studio/widgets/not-a-uuid/draft`, {
    cookie: created.cookie, body: {}
  })).status, 404, 'Malformed widget IDs must fail closed');
  assert.equal((await request('PUT', `/api/creator/widget-studio/widgets/${widgetId}/draft`, {
    cookie: created.cookie, body: null
  })).status, 400, 'Null widget edits must not crash the server');
  assert.equal((await request('PUT', `/api/creator/widget-studio/widgets/${widgetId}/draft`, {
    cookie: created.cookie, body: { config: { elements: [{ type: 'text', rotation: 361 }] } }
  })).status, 400, 'Invalid element geometry must be rejected before database write');
  const widgetPublishedConfig = {
    widgetType: 'manual_counter', canvas: { width: 620, height: 132 },
    elements: [{ id: 'published_text', type: 'text', data: { text: 'VISIBLE VERSION' },
      style: { fontSize: 24, color: '#ffffff' } }],
    settings: { manualValue: 7 }
  };
  assert.equal((await request('GET', `/api/public/widgets/${widgetId}`)).status, 404,
    'Unpublished widget must never be exposed anonymously');
  assert.equal((await request('GET', '/api/public/widgets/not-a-uuid')).status, 404,
    'Invalid public widget IDs must fail closed');
  const widgetDraftSave = await request('PUT', `/api/creator/widget-studio/widgets/${widgetId}/draft`, {
    cookie: created.cookie, body: { expected_version: 1, config: widgetPublishedConfig }
  });
  assert.equal(widgetDraftSave.status, 200, 'Owner widget draft save must succeed');
  assert.equal(widgetDraftSave.data.widget.version, 2);
  assert.equal(widgetDraftSave.data.widget.published_config, null,
    'Draft cannot be publicly available before explicit publish');
  const firstWidgetPublish = await request('POST', `/api/creator/widget-studio/widgets/${widgetId}/publish`, {
    cookie: created.cookie, body: { expected_version: 2 }
  });
  assert.equal(firstWidgetPublish.status, 200, 'Owner widget publish must succeed');
  assert.equal(firstWidgetPublish.data.widget.status, 'live');
  assert.equal(firstWidgetPublish.data.widget.published_config.elements[0].data.text, 'VISIBLE VERSION');
  assert.equal(firstWidgetPublish.data.widget.has_unpublished_changes, false);
  const sceneLibraryAfterWidgetPublish = await request('GET', '/api/creator/widget-studio/scenes', {
    cookie: created.cookie
  });
  assert.equal(sceneLibraryAfterWidgetPublish.status, 200);
  const sceneLibraryWidget = sceneLibraryAfterWidgetPublish.data.widgets?.find(widget => widget.id === widgetId);
  assert.ok(sceneLibraryWidget, 'A published owner widget must appear in the Scene Studio library');
  assert.equal(sceneLibraryWidget.status, 'published');
  assert.deepEqual(sceneLibraryWidget.canvas, { width: 620, height: 132, background: "transparent" });
  assert.equal(sceneLibraryWidget.source_urls.obs, `/widgets/output.html?widget=${widgetId}`);
  assert.equal((await request('GET', '/api/creator/widget-studio/scenes', { cookie: otherCookie })).data.widgets
    ?.some(widget => widget.id === widgetId), false, 'A foreign creator widget must never appear in the Scene Studio library');
  const widgetPublicOriginal = await request('GET', `/api/public/widgets/${widgetId}`);
  assert.equal(widgetPublicOriginal.status, 200, 'Published manual widget must be usable in OBS');
  assert.equal(widgetPublicOriginal.data.widget.id, widgetId);
  assert.equal(widgetPublicOriginal.data.widget.definition.mode, 'manual_counter');
  assert.equal(widgetPublicOriginal.data.widget.config.elements[0].data.text, 'VISIBLE VERSION');
  assert.equal(JSON.stringify(widgetPublicOriginal.data).includes(email), false);
  assert.equal(JSON.stringify(widgetPublicOriginal.data).includes('password_hash'), false);
  const privateDraftConfig = {
    ...widgetPublishedConfig,
    canvas: { ...widgetPublishedConfig.canvas, background: '#123456' },
    elements: [{ id: 'private_text', type: 'text', data: { text: 'PRIVATE DRAFT' } }]
  };
  const widgetPrivateEdit = await request('PUT', `/api/creator/widget-studio/widgets/${widgetId}/draft`, {
    cookie: created.cookie, body: { expected_version: 3, config: privateDraftConfig }
  });
  assert.equal(widgetPrivateEdit.status, 200, 'Edit after publish must stay private');
  assert.equal(widgetPrivateEdit.data.widget.version, 4);
  assert.equal(widgetPrivateEdit.data.widget.status, 'live',
    'Published version must remain live while its next draft is edited');
  assert.equal(widgetPrivateEdit.data.widget.draft_config.elements[0].data.text, 'PRIVATE DRAFT');
  assert.equal(widgetPrivateEdit.data.widget.published_config.elements[0].data.text, 'VISIBLE VERSION',
    'Draft content must not alter previously published snapshot');
  assert.equal(widgetPrivateEdit.data.widget.has_unpublished_changes, true);
  const sceneLibraryDuringPrivateEdit = await request('GET', '/api/creator/widget-studio/scenes', { cookie: created.cookie });
  assert.equal(JSON.stringify(sceneLibraryDuringPrivateEdit.data.widgets).includes('PRIVATE DRAFT'), false,
    'Scene Studio may receive only the published widget projection, never its private draft');
  const widgetPublicDuringEdit = await request('GET', `/api/public/widgets/${widgetId}`);
  assert.equal(widgetPublicDuringEdit.status, 200);
  assert.equal(widgetPublicDuringEdit.data.widget.config.elements[0].data.text, 'VISIBLE VERSION',
    'Anonymous OBS feed must retain approved snapshot during private editing');
  assert.equal(JSON.stringify(widgetPublicDuringEdit.data).includes('PRIVATE DRAFT'), false,
    'Public output may not reveal unpublished editor contents');
  const widgetAfterSave = await request('GET', `/api/creator/widget-studio/widgets/${widgetId}`, {
    cookie: created.cookie
  });
  assert.equal(widgetAfterSave.data.widget.published_config.elements[0].data.text, 'VISIBLE VERSION');
  assert.equal((await request('PUT', `/api/creator/widget-studio/widgets/${widgetId}/draft`, {
    cookie: created.cookie, body: { expected_version: 3, name: 'Stale overwrite' }
  })).status, 409, 'Old edit revision must not overwrite a newer draft');
  const races = await Promise.all(['Race A', 'Race B'].map(name =>
    request('PUT', `/api/creator/widget-studio/widgets/${widgetId}/draft`, {
      cookie: created.cookie, body: { expected_version: 4, name }
    })
  ));
  assert.deepEqual(races.map(result => result.status).sort((a, b) => a - b), [200, 409],
    'Concurrent widget updates must serialize by row version');
  const widgetAfterRace = await request('GET', `/api/creator/widget-studio/widgets/${widgetId}`, {
    cookie: created.cookie
  });
  assert.equal(widgetAfterRace.data.widget.published_config.elements[0].data.text, 'VISIBLE VERSION',
    'Concurrent draft updates cannot alter public snapshot');
  const widgetRepublish = await request('POST', `/api/creator/widget-studio/widgets/${widgetId}/publish`, {
    cookie: created.cookie, body: { expected_version: widgetAfterRace.data.widget.version }
  });
  assert.equal(widgetRepublish.status, 200);
  assert.equal(widgetRepublish.data.widget.published_config.elements[0].data.text, 'PRIVATE DRAFT',
    'Only explicit publish changes public widget snapshot');
  assert.equal(widgetRepublish.data.widget.has_unpublished_changes, false);
  const widgetAfterRepublish = await request('GET', `/api/public/widgets/${widgetId}`);
  assert.equal(widgetAfterRepublish.status, 200);
  assert.equal(widgetAfterRepublish.data.widget.config.elements[0].data.text, 'PRIVATE DRAFT',
    'Public snapshot changes only after explicit republish');
  assert.equal(widgetAfterRepublish.data.widget.config.canvas.background, '#123456',
    'Explicit canvas background must survive publication');
  const republishedSceneLibrary = await request('GET', '/api/creator/widget-studio/scenes', { cookie: created.cookie });
  const republishedSceneWidget = republishedSceneLibrary.data.widgets?.find(widget => widget.id === widgetId);
  assert.deepEqual(republishedSceneWidget?.canvas, { width: 620, height: 132, background: '#123456' },
    'Scene Studio must receive the complete published canvas including an explicit background color');
  const unsupportedWidget = await request('POST', '/api/creator/widget-studio/widgets', {
    cookie: created.cookie, body: { name: 'Provider not live', widget_type: 'twitch_live_timer' }
  });
  assert.equal(unsupportedWidget.status, 201);
  const unsupportedId = unsupportedWidget.data.widget.id;
  const unsupportedPublished = await request('POST',
    `/api/creator/widget-studio/widgets/${unsupportedId}/publish`, {
      cookie: created.cookie, body: {}
    });
  assert.equal(unsupportedPublished.status, 200);
  assert.equal((await request('GET', `/api/public/widgets/${unsupportedId}`)).status, 404,
    'Twitch provider output must remain blocked before verified event/source integration');
  // OBS scenes must contain only published widgets from the SAME creator and
  // must keep the public snapshot untouched while a private draft is edited.
  assert.equal((await request('GET', `/api/public/scenes/${sceneId}`)).status, 404,
    'A private scene is not anonymously visible');
  assert.equal((await request('GET', '/api/public/scenes/not-a-uuid')).status, 404);
  assert.equal((await request('POST', `/api/creator/widget-studio/scenes/${sceneId}/publish`, {
    cookie: created.cookie, body: {}
  })).status, 400, 'An incomplete draft cannot be published as a blank OBS scene');
  const initialSceneConfig = {
    profile: 'landscape', canvas: { width: 1920, height: 1080, background: '#101820' },
    items: [{ id: 'widget_one', widget_id: widgetId,
      x: 120, y: 140, scale: 1, opacity: 1, visible: true }]
  };
  const sceneSaved = await request('PUT', `/api/creator/widget-studio/scenes/${sceneId}`, {
    cookie: created.cookie, body: { config: initialSceneConfig, expected_version: 1 }
  });
  assert.equal(sceneSaved.status, 200, 'Scene draft save failed: ' + JSON.stringify(sceneSaved.data));
  assert.equal(sceneSaved.data.scene.version, 2);
  const reopenedSceneLibrary = await request('GET', '/api/creator/widget-studio/scenes', { cookie: created.cookie });
  const reopenedScene = reopenedSceneLibrary.data.scenes?.find(scene => scene.id === sceneId);
  assert.equal(reopenedScene?.draft_config?.items?.[0]?.widget_id, widgetId,
    'Scene Studio must reopen its saved widget placement and retain its published widget library');
  assert.ok(reopenedSceneLibrary.data.widgets?.some(widget => widget.id === widgetId));
  const firstScenePublish = await request('POST', `/api/creator/widget-studio/scenes/${sceneId}/publish`, {
    cookie: created.cookie, body: { expected_version: 2 }
  });
  assert.equal(firstScenePublish.status, 200, 'Scene publish failed: ' + JSON.stringify(firstScenePublish.data));
  assert.equal(firstScenePublish.data.scene.status, 'live');
  const referencedDelete = await request('DELETE', `/api/creator/widget-studio/widgets/${widgetId}`, {
    cookie: created.cookie, body: { expected_version: widgetRepublish.data.widget.version, confirmation: 'DELETE_WIDGET' }
  });
  assert.equal(referencedDelete.status, 409, 'Referenced widget must remain available to its scenes');
  assert.equal(referencedDelete.data.error, 'WIDGET_REFERENCED_BY_SCENES');
  const publicScene = await request('GET', `/api/public/scenes/${sceneId}`);
  assert.equal(publicScene.status, 200, 'Published scene must be available to OBS');
  assert.equal(publicScene.data.scene.items.length, 1);
  assert.equal(publicScene.data.scene.items[0].widget_id, widgetId);
  assert.equal(publicScene.data.scene.items[0].x, 120);
  assert.equal(JSON.stringify(publicScene.data).includes('account_id'), false);
  assert.equal(JSON.stringify(publicScene.data).includes('PRIVATE DRAFT'), false);
  const sceneDraftAfterPublish = await request('PUT', `/api/creator/widget-studio/scenes/${sceneId}`, {
    cookie: created.cookie,
    body: { config: { ...initialSceneConfig,
      items: [{ ...initialSceneConfig.items[0], x: 220 }] }, expected_version: 3 }
  });
  assert.equal(sceneDraftAfterPublish.status, 200);
  assert.equal(sceneDraftAfterPublish.data.scene.has_unpublished_changes, true);
  assert.equal((await request('GET', `/api/public/scenes/${sceneId}`)).data.scene.items[0].x, 120,
    'A private scene edit must not alter the public OBS snapshot');
  assert.equal((await request('PUT', `/api/creator/widget-studio/scenes/${sceneId}`, {
    cookie: created.cookie, body: { expected_version: 3, name: 'Stale Scene' }
  })).status, 409, 'Stale scene editors must not overwrite changes');
  const secondScenePublish = await request('POST', `/api/creator/widget-studio/scenes/${sceneId}/publish`, {
    cookie: created.cookie, body: { expected_version: 4 }
  });
  assert.equal(secondScenePublish.status, 200);
  assert.equal((await request('GET', `/api/public/scenes/${sceneId}`)).data.scene.items[0].x, 220,
    'Only explicit republish may update the public scene');
  const foreignWidget = await request('POST', '/api/creator/widget-studio/widgets', {
    cookie: otherCookie, body: { name: 'Creator B Widget', widget_type: 'manual_counter' }
  });
  assert.equal(foreignWidget.status, 201);
  const foreignWidgetId = foreignWidget.data.widget.id;
  assert.equal((await request('POST', `/api/creator/widget-studio/widgets/${foreignWidgetId}/publish`, {
    cookie: otherCookie, body: {}
  })).status, 200);
  const creatorBSceneLibrary = await request('GET', '/api/creator/widget-studio/scenes', { cookie: otherCookie });
  assert.ok(creatorBSceneLibrary.data.widgets?.some(widget => widget.id === foreignWidgetId));
  assert.equal(creatorBSceneLibrary.data.widgets?.some(widget => widget.id === widgetId), false,
    'Each account must receive only its own published widgets in Scene Studio');
  const foreignSceneEdit = await request('PUT', `/api/creator/widget-studio/scenes/${sceneId}`, {
    cookie: created.cookie, body: { expected_version: 5,
      config: { ...initialSceneConfig, items: [{
        id: 'foreign', widget_id: foreignWidgetId, x: 15, y: 15
      }] }
    }
  });
  assert.equal(foreignSceneEdit.status, 200,
    'Saving a private draft referencing a foreign widget is not publication');
  assert.equal((await request('POST', `/api/creator/widget-studio/scenes/${sceneId}/publish`, {
    cookie: created.cookie, body: { expected_version: 6 }
  })).status, 409, 'Foreign creator widgets must never be publishable in another owner scene');
  assert.equal((await request('GET', `/api/public/scenes/${sceneId}`)).data.scene.items[0].widget_id, widgetId,
    'Rejected cross-account publication must retain the previously approved OBS scene');
  // Stream Studio is one private, versioned state per Creator; repeated PUTs
  // may not create extra records or silently overwrite concurrent changes.
  assert.equal((await request('GET', '/api/creator/stream-studio')).status, 401,
    'Stream Studio settings require a signed-in Creator');
  const studioInitial = await request('GET', '/api/creator/stream-studio', {
    cookie: created.cookie
  });
  assert.equal(studioInitial.status, 200);
  assert.equal(studioInitial.data.version, null);
  assert.equal(studioInitial.data.scenes.some(scene => scene.id === sceneId), true,
    'Stream Studio must list the authenticated Creator scenes');
  assert.equal(studioInitial.data.widgets.some(widget => widget.id === widgetId), true,
    'Stream Studio must list the authenticated Creator widgets');
  assert.equal((await request('PUT', '/api/creator/stream-studio', {
    cookie: created.cookie, body: null
  })).status, 400, 'A null Studio save must be rejected');
  assert.equal((await request('PUT', '/api/creator/stream-studio', {
    cookie: created.cookie,
    body: { expected_version: null, config: { scene_order: Array(101).fill(sceneId) } }
  })).status, 400, 'Stream Studio scene ordering is bounded');
  assert.equal((await request('PUT', '/api/creator/stream-studio', {
    cookie: created.cookie,
    body: { expected_version: null, config: { note: 'x'.repeat(530000) } }
  })).status, 413, 'Oversized Stream Studio JSON must fail before DB insert');
  const studioCreated = await request('PUT', '/api/creator/stream-studio', {
    cookie: created.cookie,
    body: { expected_version: null, config: {
      preview_scene_id: sceneId, scene_order: [sceneId], workspace_marker: 'private-A'
    } }
  });
  assert.equal(studioCreated.status, 200,
    'First Stream Studio save failed: ' + JSON.stringify(studioCreated.data));
  assert.equal(studioCreated.data.version, 1);
  assert.equal((await request('PUT', '/api/creator/stream-studio', {
    cookie: created.cookie, body: {
      expected_version: null, config: { workspace_marker: 'Stale initial creation' }
    }
  })).status, 409, 'Repeated initialization cannot create another Stream Studio row');
  const studioUpdated = await request('PUT', '/api/creator/stream-studio', {
    cookie: created.cookie, body: {
      expected_version: studioCreated.data.version,
      config: { preview_scene_id: sceneId, scene_order: [sceneId],
        workspace_marker: 'latest-A' }
    }
  });
  assert.equal(studioUpdated.status, 200);
  assert.equal(studioUpdated.data.version, 2);
  const studioRaces = await Promise.all(['Alpha', 'Beta'].map(tag =>
    request('PUT', '/api/creator/stream-studio', {
      cookie: created.cookie, body: {
        expected_version: studioUpdated.data.version,
        config: { workspace_marker: 'Race ' + tag, scene_order: [sceneId] }
      }
    })
  ));
  assert.deepEqual(studioRaces.map(x => x.status).sort((a, b) => a - b), [200, 409],
    'Only one parallel save can update a given Stream Studio version');
  const studioLatest = await request('GET', '/api/creator/stream-studio', {
    cookie: created.cookie
  });
  assert.equal(studioLatest.data.version, 3);
  assert.match(studioLatest.data.config.workspace_marker, /^Race (Alpha|Beta)$/);
  assert.equal((await request('GET', '/api/creator/stream-studio', {
    cookie: otherCookie
  })).data.config.workspace_marker, undefined,
  'Creator B must never see Creator A workspace settings');
  const studioRows = (await request('GET', '/api/creator/projects?kind=stream', {
    cookie: created.cookie
  })).data.projects.filter(row => row.data?.type === 'stream_studio');
  assert.equal(studioRows.length, 1, 'Repeated Stream Studio saves must update one row');
  const studioId = studioRows[0].id;
  assert.equal((await request('POST', '/api/creator/projects', {
    cookie: created.cookie, body: {
      kind: 'stream', name: 'Duplicate via generic API',
      data: { type: 'stream_studio', config: {} }
    }
  })).status, 409, 'Generic projects cannot insert a reserved Studio state');
  assert.equal((await request('PATCH', '/api/creator/projects/' + studioId, {
    cookie: created.cookie,
    body: { name: 'Tampered outside Studio', expected_version: studioLatest.data.version }
  })).status, 409, 'Generic projects cannot overwrite versioned Stream Studio state');
  assert.equal((await request('DELETE', '/api/creator/projects/' + studioId, {
    cookie: created.cookie,
    body: { expected_version: studioLatest.data.version }
  })).status, 409, 'Generic projects cannot archive the Studio state');
  for (const method of ['GET', 'PUT', 'DELETE']) {
    const target = await request(method, '/api/creator/stream-studio/projects/' + studioId, {
      cookie: created.cookie,
      ...(method === 'PUT'
        ? { body: { title: 'Generic bypass', data: {}, expected_version: studioLatest.data.version } }
        : method === 'DELETE'
          ? { body: { expected_version: studioLatest.data.version } }
          : {})
    });
    assert.equal(target.status, 404, 'Generic Stream Studio project path must not expose or alter versioned settings');
  }
  // The previously used untyped stream record is reused in place rather than
  // discarded; no schema migration or automatic deletion is needed.
  const legacyStudio = await request('POST', '/api/creator/projects', {
    cookie: otherCookie,
    body: { kind: 'stream', name: 'Legacy Stream Workspace',
      data: { preview_scene_id: 'legacy-ci-scene', note: 'preserved legacy field' } }
  });
  assert.equal(legacyStudio.status, 201);
  const otherStudioState = await request('GET', '/api/creator/stream-studio', {
    cookie: otherCookie
  });
  assert.equal(otherStudioState.data.config.preview_scene_id, 'legacy-ci-scene');
  assert.equal(otherStudioState.data.version, 1);
  const legacyMigrated = await request('PUT', '/api/creator/stream-studio', {
    cookie: otherCookie,
    body: { expected_version: otherStudioState.data.version,
      config: { preview_scene_id: 'legacy-ci-scene', note: 'preserved legacy field' } }
  });
  assert.equal(legacyMigrated.status, 200);
  assert.equal(legacyMigrated.data.version, 2);
  const migratedOther = (await request('GET', '/api/creator/projects?kind=stream', {
    cookie: otherCookie
  })).data.projects;
  assert.equal(migratedOther.filter(row => row.data?.type === 'stream_studio').length, 1,
    'Legacy Stream Studio is versioned in its existing row');
  assert.equal(migratedOther.some(row => row.id === legacyStudio.data.project.id), true,
    'Legacy workspace ID must remain stable after versioning');

  // Widget package conversion must reuse validated widget creation and owner quotas.
  assert.equal((await request('GET', '/api/creator/widget-studio/packages')).status, 401,
    'Anonymous visitors must not read Creator packages');
  assert.equal((await request('POST', '/api/creator/widget-studio/packages', {
    body: { name: 'Anonymous package' }
  })).status, 401, 'Anonymous visitors must not create Creator packages');
  assert.equal((await request('POST', '/api/creator/widget-studio/packages', {
    cookie: otherCookie, body: null
  })).status, 400, 'Malformed package payloads cannot crash');
  assert.equal((await request('POST', '/api/creator/widget-studio/packages', {
    cookie: otherCookie, body: { outputs: ['<script>'] }
  })).status, 400, 'Unsupported output keys must not be stored');
  assert.equal((await request('POST', '/api/creator/widget-studio/packages', {
    cookie: otherCookie, body: { preview: 'x'.repeat(524288) }
  })).status, 413, 'Package JSON must respect its 512 KiB limit');
  const packageB = await request('POST', '/api/creator/widget-studio/packages', {
    cookie: otherCookie, body: {
      name: 'CI Creator B package', world: 'gaming', outputs: ['widgets']
    }
  });
  assert.equal(packageB.status, 201, 'Valid private package must save');
  const bundleId = packageB.data.package.id;
  assert.equal((await request('GET', '/api/creator/widget-studio/packages', {
    cookie: created.cookie
  })).data.packages.some(p => p.id === bundleId), false,
  'Creator A must not see creator B packages');
  assert.equal((await request('POST', '/api/creator/shop/bundles/not-a-uuid/convert', {
    cookie: otherCookie
  })).status, 404, 'Invalid bundle IDs must fail closed');
  assert.equal((await request('POST', `/api/creator/shop/bundles/${bundleId}/convert`, {
    cookie: created.cookie
  })).status, 404, 'Creator A cannot convert a foreign bundle');
  const bundleConverted = await request('POST', `/api/creator/shop/bundles/${bundleId}/convert`, {
    cookie: otherCookie
  });
  assert.equal(bundleConverted.status, 200,
    'Converting under quota must create an owned widget: ' + JSON.stringify(bundleConverted.data));
  assert.equal(bundleConverted.data.created_widgets.length, 1);
  assert.equal((await request('GET', '/api/creator/widget-studio/widgets', {
    cookie: otherCookie
  })).data.widgets.some(item => item.id === bundleConverted.data.created_widgets[0].id), true,
  'Conversion widget must belong to the requesting Creator');
  const packageA = await request('POST', '/api/creator/widget-studio/packages', {
    cookie: created.cookie, body: { name: 'A package above quota', outputs: ['widgets'] }
  });
  assert.equal(packageA.status, 201);
  const limitBlocked = await request('POST', `/api/creator/shop/bundles/${packageA.data.package.id}/convert`, {
    cookie: created.cookie
  });
  assert.equal(limitBlocked.status, 402,
    'Bundle conversion may not bypass the Free widget quota');



  const deleteBody = { expected_version: unsupportedPublished.data.widget.version, confirmation: 'DELETE_WIDGET' };
  assert.equal((await request('DELETE', `/api/creator/widget-studio/widgets/${unsupportedId}`, {
    cookie: otherCookie, body: deleteBody
  })).status, 404, 'Foreign widget deletion must be denied');
  assert.equal((await request('DELETE', `/api/creator/widget-studio/widgets/${unsupportedId}`, {
    cookie: created.cookie, body: { ...deleteBody, confirmation: '' }
  })).status, 400, 'Deletion must require confirmation');
  assert.equal((await request('DELETE', `/api/creator/widget-studio/widgets/${unsupportedId}`, {
    cookie: created.cookie, body: { ...deleteBody, expected_version: 1 }
  })).status, 409, 'Stale deletion must be rejected');
  const deletedWidget = await request('DELETE', `/api/creator/widget-studio/widgets/${unsupportedId}`, {
    cookie: created.cookie, body: deleteBody
  });
  assert.equal(deletedWidget.status, 200, 'Owner may delete an unreferenced published widget');
  assert.equal(deletedWidget.data.media_preserved, true,
    'Widget deletion must not delete shared media objects');
  assert.equal((await request('GET', `/api/creator/widget-studio/widgets/${unsupportedId}`, {
    cookie: created.cookie
  })).status, 404, 'Deleted widget must not be accessible');
  const foreignOwned = await request('GET', `/api/creator/widget-studio/widgets/${foreignWidgetId}`, { cookie: otherCookie });
  assert.equal((await request('GET', `/api/public/widgets/${foreignWidgetId}`)).status, 200);
  assert.equal((await request('DELETE', `/api/creator/widget-studio/widgets/${foreignWidgetId}`, {
    cookie: otherCookie, body: { expected_version: foreignOwned.data.widget.version, confirmation: 'DELETE_WIDGET' }
  })).status, 200);
  assert.equal((await request('GET', `/api/public/widgets/${foreignWidgetId}`)).status, 404,
    'Deleted published output must stop serving OBS immediately');

  const secondProject = await request('POST', '/api/creator/projects', {
    cookie: otherCookie, body: { kind: 'design', name: 'Private B Design', data: { secret: 'B only' } }
  });
  assert.equal(secondProject.status, 201);
  assert(!(await request('GET', '/api/creator/projects', { cookie: created.cookie }))
    .data.projects?.some(project => project.id === secondProject.data.project.id),
    'Creator A must also be unable to see creator B private data');

  const archived = await request('DELETE', `/api/creator/projects/${encodeURIComponent(projectId)}`, {
    cookie: created.cookie, body: { expected_version: edited.data.project.version }
  });
  assert.equal(archived.status, 200, 'Owner must be able to archive their project');
  const afterArchive = await request('GET', '/api/creator/projects', { cookie: created.cookie });
  assert(!afterArchive.data.projects?.some(p => p.id === projectId), 'Archived projects must be removed from active lists');

  const logout = await request('POST', '/api/account/logout', { cookie: created.cookie });
  assert.equal(logout.status, 200);
  assert.equal((await request('GET', '/api/account/me', { cookie: created.cookie })).data.authenticated, false,
    'Logout must invalidate the old session');

  const login = await request('POST', '/api/account/login', { body: { email, password } });
  assert.equal(login.status, 200, 'Creator must be able to sign back in');
  assert(login.cookie.startsWith('cfs_session='), 'Login must issue a session cookie');
  assert.equal((await request('GET', '/api/account/me', { cookie: login.cookie })).data.authenticated, true);
  // Two-account isolation for settings, media metadata and the actual file bytes.
  const mediaSecond = await request('POST', '/api/account/register', {
    body: { ...registration, email: `creator-other-${randomUUID()}@example.test`, display_name: 'Other Creator' }
  });
  assert.equal(mediaSecond.status, 201);
  const mediaOtherCookie = mediaSecond.cookie;
  const settingsSaved = await request('PUT', '/api/creator/settings', {
    cookie: login.cookie, body: { settings: { accountMarker: 'creator-A-private' } }
  });
  assert.equal(settingsSaved.status, 200);
  const otherSettings = await request('GET', '/api/creator/settings', { cookie: mediaOtherCookie });
  assert.equal(otherSettings.status, 200);
  assert.equal(otherSettings.data.settings?.accountMarker, undefined,
    'Private settings from creator A must not appear in creator B session');

  // Existing settings row also owns the creator_setup namespace.
  const setupPath='/api/creator/modules/launcher/state';
  const initialSetup=await request('GET',setupPath,{cookie:login.cookie});
  assert.equal(initialSetup.status,200);
  assert.equal(initialSetup.data.setup_status,'not_saved');
  assert.equal(initialSetup.data.setup_version,null);
  const prefs={theme:'cfs',start_module:'dashboard',widgets:['follower_goal'],active_game:'',follower_goal:250,show_mode:'standard'};
  const setupBody=(value,version)=>({state:{creator_setup:value},expected_version:version});
  assert.equal((await request('PUT',setupPath,{body:setupBody(prefs,null)})).status,401);
  for(const invalid of [{...prefs,theme:'unknown'},{...prefs,follower_goal:0},{...prefs,widgets:['follower_goal','follower_goal']},{...prefs,admin:true}]){
    assert.equal((await request('PUT',setupPath,{cookie:login.cookie,body:setupBody(invalid,null)})).status,400);
  }
  assert.equal((await request('PUT',setupPath,{cookie:login.cookie,body:{state:{creator_setup:prefs,devices:[]},expected_version:null}})).status,400);
  const firstSetup=await request('PUT',setupPath,{cookie:login.cookie,body:setupBody(prefs,null)});
  assert.equal(firstSetup.status,200);
  assert.match(firstSetup.data.setup_version,/^[0-9a-f]{64}$/);
  const concurrent=await Promise.all([251,252].map(follower_goal=>request('PUT',setupPath,{cookie:login.cookie,body:setupBody({...prefs,follower_goal},firstSetup.data.setup_version)})));
  assert.deepEqual(concurrent.map(x=>x.status).sort(),[200,409]);
  const winner=concurrent.find(x=>x.status===200).data;
  const savedSetup=await request('GET',setupPath,{cookie:login.cookie});
  assert.deepEqual(savedSetup.data.state.creator_setup,winner.state.creator_setup);
  assert.equal(savedSetup.data.setup_version,winner.setup_version);
  assert.equal((await request('GET',setupPath,{cookie:mediaOtherCookie})).data.setup_status,'not_saved');
  const allSettings=await request('GET','/api/creator/settings',{cookie:login.cookie});
  assert.equal(allSettings.data.settings.accountMarker,'creator-A-private');
  assert.equal((await request('PUT','/api/creator/settings',{cookie:login.cookie,body:{settings:{creator_setup:prefs}}})).status,409);
  const simultaneous=await Promise.all([
    request('PUT','/api/creator/settings',{cookie:login.cookie,body:{settings:{accountMarker:'creator-A-updated'}}}),
    request('PUT',setupPath,{cookie:login.cookie,body:setupBody({...prefs,follower_goal:300},winner.setup_version)})
  ]);
  assert(simultaneous.every(x=>x.status===200));
  const afterBoth=await request('GET','/api/creator/settings',{cookie:login.cookie});
  assert.equal(afterBoth.data.settings.accountMarker,'creator-A-updated');
  assert.equal(afterBoth.data.settings.creator_setup.follower_goal,300);
  assert.equal((await request('GET',setupPath,{cookie:mediaOtherCookie})).data.state.creator_setup,null);

  const upload = async (path, mimeType, filename, bytes, extraHeaders = {}) => {
    const response = await fetch(base + path, {
      method: 'POST',
      headers: {
        origin: base, cookie: login.cookie,
        'content-type': mimeType,
        'x-cfs-file-name': encodeURIComponent(filename),
        ...extraHeaders
      },
      body: bytes, signal: AbortSignal.timeout(8000)
    });
    return { status: response.status, data: await response.json() };
  };
  // A real, tiny PNG rather than arbitrary CI bytes. The upload now
  // validates image signatures before writing files or metadata.
  const privateImage = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNg+M/wHwAEAQH/cetH5QAAAABJRU5ErkJggg==',
    'base64'
  );
  // Synthetic ISO BMFF file-type box, not a fully playable video. The
  // upload's first-line container signature is validated before saving.
  const privateVideo = Buffer.from('000000146674797069736f6d0000000069736f6d', 'hex');
  // Authenticated HTTP regression: empty image bodies must return a stable
  // client error before filesystem writes or creator_assets insertion.
  const uploadFilesIfPresent = async () => {
    try { return (await readdir(uploadRoot)).sort(); }
    catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    }
  };
  const filesBeforeEmptyAsset = await uploadFilesIfPresent();
  const assetsBeforeEmpty = await request('GET', '/api/creator/widget-studio/assets',
    { cookie: login.cookie });
  assert.equal(assetsBeforeEmpty.status, 200);
  const emptyAsset = await upload('/api/creator/widget-studio/assets',
    'image/png', 'empty-ci.png', Buffer.alloc(0));
  assert.equal(emptyAsset.status, 400, 'Empty authenticated asset upload must return HTTP 400');
  assert.equal(emptyAsset.data.error, 'INVALID_ASSET_SIZE');
  assert.deepEqual(await uploadFilesIfPresent(), filesBeforeEmptyAsset,
    'Rejected empty asset upload must not create files');
  const assetsAfterEmpty = await request('GET', '/api/creator/widget-studio/assets',
    { cookie: login.cookie });
  assert.equal(assetsAfterEmpty.status, 200);
  assert.equal(assetsAfterEmpty.data.assets.length, assetsBeforeEmpty.data.assets.length,
    'Rejected empty asset upload must not insert metadata');

  // Exact 16 MiB must pass the HTTP size guard and reach the image-signature
  // validation. The deliberately invalid image is rejected as 415, not 413,
  // and must not be persisted.
  const filesBeforeExactLimit = await uploadFilesIfPresent();
  const exactLimit = await upload('/api/creator/widget-studio/assets',
    'image/png', 'exact-limit-invalid-ci.png', Buffer.alloc(16 * 1024 * 1024));
  assert.equal(exactLimit.status, 415,
    'Exactly 16 MiB must reach image validation instead of HTTP 413');
  assert.equal(exactLimit.data.error, 'INVALID_ASSET_SIGNATURE');
  assert.deepEqual(await uploadFilesIfPresent(), filesBeforeExactLimit,
    'Invalid image at exact HTTP size limit must not create files');

  // Chunked at exactly the limit must also reach signature validation,
  // proving that the streaming boundary is inclusive (not off by one).
  let exactChunkIndex = 0;
  const exactChunkedResponse = await fetch(base + '/api/creator/widget-studio/assets', {
    method: 'POST',
    headers: { origin: base, cookie: login.cookie, 'content-type': 'image/png' },
    body: new ReadableStream({
      pull(controller) {
        if (exactChunkIndex++ === 2) return controller.close();
        controller.enqueue(new Uint8Array(8 * 1024 * 1024));
      }
    }),
    duplex: 'half', signal: AbortSignal.timeout(15000)
  });
  assert.equal(exactChunkedResponse.status, 415,
    'Exactly 16 MiB chunked upload must reach signature validation, not HTTP 413');
  assert.equal((await exactChunkedResponse.json()).error, 'INVALID_ASSET_SIGNATURE');
  assert.deepEqual(await uploadFilesIfPresent(), filesBeforeExactLimit,
    'Invalid chunked image at exact limit must not create files');

  const assetsAfterExactLimits = await request('GET', '/api/creator/widget-studio/assets',
    { cookie: login.cookie });
  assert.equal(assetsAfterExactLimits.status, 200);
  assert.equal(assetsAfterExactLimits.data.assets.length, assetsBeforeEmpty.data.assets.length,
    'Invalid exact-limit uploads (regular and chunked) must not insert asset metadata');

  // No Content-Length: exercise the actual authenticated server route using
  // Transfer-Encoding: chunked. The streaming parser must reject >16 MiB.
  const filesBeforeChunked = await uploadFilesIfPresent();
  let chunkIndex = 0;
  const chunkSizes = [8 * 1024 * 1024, 8 * 1024 * 1024, 1];
  const chunkedResponse = await new Promise((resolve, reject) => {
    const target = new URL(base + '/api/creator/widget-studio/assets');
    const client = httpRequest(target, {
      method: 'POST',
      headers: {
        origin: base,
        cookie: login.cookie,
        'content-type': 'image/png',
        'transfer-encoding': 'chunked'
      }
    }, response => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', chunk => { body += chunk; });
      response.on('end', () => resolve({ status: response.statusCode, data: body }));
    });
    client.setTimeout(60000, () => client.destroy(new Error('Chunked upload response timed out')));
    client.on('error', reject);
    (async () => {
      for (const size of chunkSizes) {
        if (!client.write(Buffer.alloc(size))) {
          await new Promise(resolveDrain => client.once('drain', resolveDrain));
        }
      }
      client.end();
    })().catch(reject);
  });
  assert.equal(chunkedResponse.status, 413,
    'an over-limit chunked body must fail before persistence');
  assert.deepEqual(JSON.parse(chunkedResponse.data), { error: 'PAYLOAD_TOO_LARGE' });
  assert.deepEqual(await uploadFilesIfPresent(), filesBeforeChunked,
    'Oversized chunked upload must not create files');
  const assetsAfterChunked = await request('GET', '/api/creator/widget-studio/assets',
    { cookie: login.cookie });
  assert.equal(assetsAfterChunked.data.assets.length, assetsBeforeEmpty.data.assets.length,
    'Oversized chunked upload must not insert metadata');

  const asset = await upload('/api/creator/widget-studio/assets', 'image/png', 'private-ci.png', privateImage);
  assert.equal(asset.status, 201, `Asset upload failed: ${JSON.stringify(asset.data)}`);
  const media = await upload('/api/creator/media/videos', 'video/mp4',
    'private-ci.mp4', privateVideo, { 'x-cfs-duration-ms': '12345' });
  assert.equal(media.status, 201, `Media upload failed: ${JSON.stringify(media.data)}`);
  assert.equal(media.data.media.duration_ms, 12345,
    'Valid upload duration must be persisted as an integer, not text');
  const bufferedVideoLimits = await request('GET', '/api/creator/media/videos',
    { cookie: login.cookie });
  assert.equal(bufferedVideoLimits.status, 200);
  assert.equal(bufferedVideoLimits.data.limits.max_file_bytes, 16 * 1024 * 1024,
    'Creator video upload limit must accurately reflect the current HTTP buffering cap');

  const videoCountBeforeInvalidDuration = bufferedVideoLimits.data.media.length;
  // Node's HTTP parser normalizes surrounding optional header whitespace,
  // so test malformed on-wire values here and whitespace in the pure parser.
  for (const duration of ['-1', '2147483648', 'Infinity', 'NaN', '1.2',
    '1e6', '12ms', '999999999999999']) {
    for (const folder of ['videos', 'clips']) {
      const rejected = await upload('/api/creator/media/' + folder, 'video/mp4',
        'duration-invalid.mp4', privateVideo, { 'x-cfs-duration-ms': duration });
      assert.equal(rejected.status, 400,
        'Malformed duration must be rejected before the database insert');
      assert.equal(rejected.data.error, 'INVALID_MEDIA_DURATION');
    }
  }
  assert.equal((await request('GET', '/api/creator/media/videos',
    { cookie: login.cookie })).data.media.length, videoCountBeforeInvalidDuration,
    'Rejected duration headers must not produce media metadata');

  // The claimed MIME, not an attacker-controlled original suffix, must
  // determine how new upload bytes can be served by the static handler.
  const htmlPayload = Buffer.from('<!doctype html><script>alert("upload-xss")</script>');
  for (const [mime, filename] of [
    ['image/png', 'masquerading.html'],
    ['image/jpeg', 'not-a-real-jpeg.jpg'],
    ['image/webp', 'not-a-real-webp.webp'],
    ['image/gif', 'not-a-real-gif.gif']
  ]) {
    const invalidImage = await upload('/api/creator/widget-studio/assets',
      mime, filename, htmlPayload);
    assert.equal(invalidImage.status, 415,
      'Spoofed image content must be rejected before filesystem or DB writes');
    assert.equal(invalidImage.data.error, 'INVALID_ASSET_SIGNATURE');
  }

  // Every accepted video MIME must have a matching container signature.
  // A spoofed HTML body is rejected before any file or metadata is created.
  const otherVideoHeaders = [
    ['video/quicktime', '.mov', Buffer.from(
      '0000001466747970717420200000000071742020', 'hex')],
    ['video/webm', '.webm', Buffer.from(
      '1a45dfa3874282847765626d', 'hex')],
    ['video/x-matroska', '.mkv', Buffer.from(
      '1a45dfa38b4282886d6174726f736b61', 'hex')]
  ];
  for (const [mime, extension, bytes] of [
    ['video/mp4', '.mp4', privateVideo], ...otherVideoHeaders
  ]) {
    const rejected = await upload('/api/creator/media/videos',
      mime, 'not-real' + extension, htmlPayload);
    assert.equal(rejected.status, 415,
      'HTML with a spoofed video MIME must fail the video signature gate');
    assert.equal(rejected.data.error, 'INVALID_MEDIA_SIGNATURE');

    const accepted = await upload('/api/creator/media/clips',
      mime, 'masquerading.html', bytes);
    assert.equal(accepted.status, 201, 'Matching container header should be stored');
    assert.equal(accepted.data.media.name, 'masquerading.html',
      'Original upload name remains display metadata');
    const url = accepted.data.media.url;
    assert(url.endsWith(extension) && !url.endsWith('.html'),
      'Video storage path must keep a MIME-derived suffix');
    assert.equal((await fetch(base + url)).status, 401,
      'Unpublished video bytes remain account-private');
    for (const method of ['GET', 'HEAD']) {
      const response = await fetch(base + url, {
        method, headers: { cookie: login.cookie }, signal: AbortSignal.timeout(8000)
      });
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('content-type'), mime);
      assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(response.headers.get('cache-control'), 'private, no-store');
      if (method === 'GET') assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes);
    }
  }
  const crossType = await upload('/api/creator/media/clips',
    'video/webm', 'wrong-container.webm', otherVideoHeaders[2][2]);
  assert.equal(crossType.status, 415,
    'Matroska EBML DocType must not be accepted as WebM');
  assert.equal(crossType.data.error, 'INVALID_MEDIA_SIGNATURE');


  assert(!(await request('GET', '/api/creator/widget-studio/assets', { cookie: mediaOtherCookie }))
    .data.assets?.some(item => item.id === asset.data.asset.id),
    'Second creator cannot see private asset metadata');
  assert(!(await request('GET', '/api/creator/media/videos', { cookie: mediaOtherCookie }))
    .data.media?.some(item => item.id === media.data.media.id),
    'Second creator cannot see private media metadata');

  for (const [path, expected] of [
    [asset.data.asset.url, privateImage],
    [media.data.media.url, privateVideo]
  ]) {
    assert(path?.startsWith('/assets/uploads/'), 'Uploaded file must have a private legacy URL');
    for (const [who, cookie, status] of [
      ['anonymous', undefined, 401],
      ['foreign creator', mediaOtherCookie, 404],
      ['owner', login.cookie, 200]
    ]) {
      for (const method of ['GET', 'HEAD']) {
        const response = await fetch(base + path, {
          method, headers: cookie ? { cookie } : {}, signal: AbortSignal.timeout(8000)
        });
        assert.equal(response.status, status, `${who} ${method} ${path} must return ${status}`);
        if (status !== 200) {
          assert.equal(response.headers.get('cache-control'), 'no-store',
            'Denied private upload GET/HEAD responses must not be cached');
          assert.equal(response.headers.get('x-content-type-options'), 'nosniff',
            'Denied private upload GET/HEAD responses must disable MIME sniffing');
        }
        if (status === 200) {
          assert.equal(response.headers.get('cache-control'), 'private, no-store',
            'Private uploads must never be cached as public');
          assert.equal(response.headers.get('x-content-type-options'), 'nosniff',
            'Authenticated GET/HEAD upload responses must disable MIME sniffing');
          assert.equal(response.headers.get('content-type'),
            path === asset.data.asset.url ? 'image/png' : 'video/mp4',
            'Authenticated uploads must preserve their trusted storage MIME');
          if (method === 'GET') {
            const actual = Buffer.from(await response.arrayBuffer());
            assert.deepEqual(actual, expected, 'Owner must receive original upload bytes');
          }
        }
      }
    }
  }

  // Unknown upload paths must not reveal whether bytes exist to unauthenticated callers.
  const missingUploadUrl = '/assets/uploads/nonexistent-private-upload-check.png';
  for (const [who, cookie, expectedStatus] of [
    ['anonymous', undefined, 401],
    ['foreign creator', mediaOtherCookie, 404],
    ['owner', login.cookie, 404]
  ]) {
    for (const method of ['GET', 'HEAD']) {
      const response = await fetch(base + missingUploadUrl, {
        method, headers: cookie ? { cookie } : {}, signal: AbortSignal.timeout(8000)
      });
      assert.equal(response.status, expectedStatus,
        `Unknown upload path must return ${expectedStatus} for ${who} ${method}`);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    }
  }

  // A public project's image reference allows OBS to fetch JUST that image.
  // A different creator cannot publish someone else's asset by referencing its URL.
  const attackerProject = await request('POST', '/api/creator/projects', {
    cookie: mediaOtherCookie,
    body: { kind: 'widget', name: 'Foreign URL reference', data: { image: asset.data.asset.url } }
  });
  assert.equal(attackerProject.status, 201);
  assert.equal((await request('PATCH', `/api/creator/projects/${attackerProject.data.project.id}`, {
    cookie: mediaOtherCookie, body: { status: 'published', expected_version: attackerProject.data.project.version }
  })).status, 200);
  for (const method of ['GET', 'HEAD']) {
    const response = await fetch(base + asset.data.asset.url, { method });
    assert.equal(response.status, 401,
      'A foreign creator published reference must not expose an image via GET or HEAD');
    assert.equal(response.headers.get('cache-control'), 'no-store',
      'Denied foreign publication references must not be cached');
  }

  const ownerProject = await request('POST', '/api/creator/projects', {
    cookie: login.cookie,
    body: {
      kind: 'widget',
      name: 'Owner OBS overlay',
      data: { config: { elements: [{ type: 'image', data: { src: asset.data.asset.url } }] } }
    }
  });
  assert.equal(ownerProject.status, 201);
  for (const method of ['GET', 'HEAD']) {
    const response = await fetch(base + asset.data.asset.url, { method });
    assert.equal(response.status, 401,
      'A draft image reference must not grant anonymous GET or HEAD access');
    assert.equal(response.headers.get('cache-control'), 'no-store',
      'Denied draft image requests must not be cached');
  }
  assert.equal((await request('PATCH', `/api/creator/projects/${ownerProject.data.project.id}`, {
    cookie: login.cookie, body: { status: 'published', expected_version: ownerProject.data.project.version }
  })).status, 200);
  for (const method of ['GET', 'HEAD']) {
    const response = await fetch(base + asset.data.asset.url, { method });
    assert.equal(response.status, 200, 'Published OBS image must be accessible without a login');
    assert.equal(response.headers.get('cache-control'), 'private, no-store',
      'Uploads should not persist in public caches after unpublish');
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff',
      'Publicly referenced OBS images must disable MIME sniffing for GET and HEAD');
    assert.equal(response.headers.get('content-type'), 'image/png',
      'Published OBS images must retain the validated image MIME type');
    if (method === 'GET') assert.deepEqual(Buffer.from(await response.arrayBuffer()), privateImage);
  }
  for (const method of ['GET', 'HEAD']) {
    const response = await fetch(base + media.data.media.url, {
      method, signal: AbortSignal.timeout(8000)
    });
    assert.equal(response.status, 401,
      'Public overlay image reference must not expose private videos via GET or HEAD');
    assert.equal(response.headers.get('cache-control'), 'no-store',
      'Denied private video responses must not be cached');
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff',
      'Denied private video responses must disable MIME sniffing');
  }
  assert.equal((await request('PATCH', `/api/creator/projects/${ownerProject.data.project.id}`, {
    cookie: login.cookie, body: { status: 'private', expected_version: 2 }
  })).status, 200);
  for (const method of ['GET', 'HEAD']) {
    const response = await fetch(base + asset.data.asset.url, { method });
    assert.equal(response.status, 401,
      'Unpublishing the owner widget must immediately revoke anonymous GET/HEAD access');
    assert.equal(response.headers.get('cache-control'), 'no-store',
      'Denied public upload requests must not be cached');
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff',
      'Unpublished image GET/HEAD denials must disable MIME sniffing');
  }
  // Unpublishing revokes public access, not the creator's own access.
  for (const method of ['GET', 'HEAD']) {
    const response = await fetch(base + asset.data.asset.url, {
      method, headers: { cookie: login.cookie }, signal: AbortSignal.timeout(8000)
    });
    assert.equal(response.status, 200,
      'Unpublishing must preserve authenticated owner GET/HEAD access');
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(response.headers.get('content-type'), 'image/png');
    if (method === 'GET') {
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), privateImage,
        'Unpublished owner image bytes must remain intact');
    }
  }
  const savedVideoLeaf = media.data.media.url.slice('/assets/uploads/'.length);
  const savedVideoPath = join(uploadRoot, savedVideoLeaf);
  await access(savedVideoPath);
  const foreignDelete = await request('DELETE',
    `/api/creator/media/videos/${media.data.media.id}`, {
      cookie: mediaOtherCookie
    });
  assert.equal(foreignDelete.status, 404,
    'A second account may not delete another creator\'s video');
  await access(savedVideoPath);
  for (const method of ['GET', 'HEAD']) {
    const response = await fetch(base + media.data.media.url, {
      method, headers: { cookie: login.cookie }, signal: AbortSignal.timeout(8000)
    });
    assert.equal(response.status, 200,
      'Rejected foreign deletion must preserve owner GET/HEAD access');
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(response.headers.get('content-type'), 'video/mp4');
    if (method === 'GET') {
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), privateVideo,
        'Rejected foreign deletion must preserve original video bytes');
    }
  }
  const deleted = await request('DELETE', `/api/creator/media/videos/${media.data.media.id}`, {
    cookie: login.cookie
  });
  assert.equal(deleted.status, 200, 'Owner must be able to delete own media metadata');
  await assert.rejects(access(savedVideoPath), { code: 'ENOENT' },
    'Owned unreferenced video bytes must be physically removed after metadata deletion');
  for (const [who, cookie, expectedStatus] of [
    ['anonymous', undefined, 401],
    ['foreign creator', mediaOtherCookie, 404],
    ['owner', login.cookie, 404]
  ]) {
    for (const method of ['GET', 'HEAD']) {
      const response = await fetch(base + media.data.media.url, {
        method, headers: cookie ? { cookie } : {}, signal: AbortSignal.timeout(8000)
      });
      assert.equal(response.status, expectedStatus,
        `Deleted media must deny ${who} ${method} with HTTP ${expectedStatus}`);
      assert.equal(response.headers.get('cache-control'), 'no-store',
        'Deleted media responses must not be cached');
      assert.equal(response.headers.get('x-content-type-options'), 'nosniff',
        'Deleted media responses must disable MIME sniffing');
    }
  }
  assert.equal((await request('DELETE',
    `/api/creator/media/videos/${media.data.media.id}`, {
      cookie: login.cookie
    })).status, 404, 'Repeat deletion must not touch any other file');
  await assert.rejects(access(savedVideoPath), { code: 'ENOENT' },
    'Repeat deletion must not recreate removed video bytes');
  for (const method of ['GET', 'HEAD']) {
    const response = await fetch(base + media.data.media.url, {
      method, headers: { cookie: login.cookie }, signal: AbortSignal.timeout(8000)
    });
    assert.equal(response.status, 404,
      'Repeated deletion must not restore owner GET/HEAD access');
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  }

  // The HTTP guard shares its counters across both public login aliases.
  // This check runs last because a locked account must remain locked.
  for (let i = 0; i < 8; i++) {
    const endpoint = i % 2 === 0 ? '/api/account/login' : '/api/auth/login';
    const failed = await request('POST', endpoint, { body: { email: mediaSecond.data.account.email, password: 'definitely-wrong-password' } });
    assert.equal(failed.status, 401, 'Failures below quota must return normal invalid-credential response');
  }
  const rateLimited = await request('POST', '/api/account/login', { body: { email: mediaSecond.data.account.email, password } });
  assert.equal(rateLimited.status, 429, 'A correct password must not bypass an active login quota');
  assert.equal(rateLimited.data.error, 'LOGIN_RATE_LIMITED');
  assert.equal((await request('GET', '/api/account/me', { cookie: login.cookie })).data.authenticated, true,
    'Rate-limited login must never invalidate an existing authenticated session');

  // Activated MFA must prevent the password step from creating any usable
  // application session. Test against the isolated disposable PostgreSQL instance.
  const testPool = new pg.Pool({ connectionString: databaseUrl, ssl: false });
  try {
    // A second database row may intentionally share a historical storage_path.
    // Deleting the media row must NOT unlink bytes while a creator_assets row
    // still references them. This is isolated to disposable local PG18.
    const sharedUpload = await upload('/api/creator/media/clips', 'video/mp4',
      'ci-shared-video.mp4', privateVideo);
    assert.equal(sharedUpload.status, 201);
    const sharedMedia = sharedUpload.data.media;
    const sharedLeaf = sharedMedia.url.slice('/assets/uploads/'.length);
    const sharedPath = join(uploadRoot, sharedLeaf);
    await testPool.query(
      "insert into creator_assets(account_id,name,mime_type,size_bytes,storage_path) values($1,$2,$3,$4,$5)",
      [created.data.account.id, 'ci-shared-asset', 'video/mp4', privateVideo.length, sharedLeaf]
    );
    try {
      const removedShared = await request('DELETE',
        '/api/creator/media/clips/' + sharedMedia.id, { cookie: login.cookie });
      assert.equal(removedShared.status, 200);
      await access(sharedPath);
      assert.equal((await fetch(base + sharedMedia.url, {
        headers: { cookie: login.cookie }
      })).status, 200, 'A surviving asset row must preserve shared bytes after media DELETE');
    } finally {
      await testPool.query(
        "delete from creator_assets where account_id=$1 and storage_path=$2 and name=$3",
        [created.data.account.id, sharedLeaf, 'ci-shared-asset']
      );
      await unlink(sharedPath);
    }

    // A second user_media row can also reference the same historical file.
    // The first authorized DELETE must preserve shared bytes; only the final
    // deletion may unlink them. All writes are limited to disposable PG18 CI.
    const dualUpload = await upload('/api/creator/media/clips', 'video/mp4',
      'ci-two-media-refs.mp4', privateVideo);
    assert.equal(dualUpload.status, 201);
    const dualMedia = dualUpload.data.media;
    const dualLeaf = dualMedia.url.slice('/assets/uploads/'.length);
    const dualPath = join(uploadRoot, dualLeaf);
    const additional = await testPool.query(
      "insert into user_media(account_id,folder,name,mime_type,size_bytes,storage_path) " +
      "values($1,'clips',$2,'video/mp4',$3,$4) returning id",
      [created.data.account.id, 'ci-second-reference', privateVideo.length, dualLeaf]
    );
    const additionalId = additional.rows[0].id;
    try {
      const firstDeletion = await request('DELETE',
        '/api/creator/media/clips/' + dualMedia.id, { cookie: login.cookie });
      assert.equal(firstDeletion.status, 200,
        'Deleting the first metadata row must still succeed');
      await access(dualPath);
      const remainingMedia = await request('GET', '/api/creator/media/clips',
        { cookie: login.cookie });
      assert.equal(remainingMedia.status, 200);
      assert(remainingMedia.data.media.some(item => item.id === additionalId),
        'The second user_media reference must remain visible to its owner');
      const lastDeletion = await request('DELETE',
        '/api/creator/media/clips/' + additionalId, { cookie: login.cookie });
      assert.equal(lastDeletion.status, 200);
      await assert.rejects(access(dualPath), { code: 'ENOENT' },
        'Only deletion of the final user_media reference may remove shared bytes');
    } finally {
      await testPool.query(
        "delete from user_media where account_id=$1 and id = any($2::uuid[])",
        [created.data.account.id, [dualMedia.id, additionalId]]
      );
      await unlink(dualPath).catch(error => {
        if (error.code !== 'ENOENT') throw error;
      });
    }

    // The 500-item cap advertised for each media folder must be enforced on
    // real parallel HTTP uploads. All padding rows live only in disposable PG18.
    const clipsBeforeQuota = await request('GET', '/api/creator/media/clips',
      { cookie: login.cookie });
    assert.equal(clipsBeforeQuota.status, 200);
    assert.equal(clipsBeforeQuota.data.limits.max_items, 500);
    const mediaQuotaMarker = 'ci-media-quota-' + randomUUID();
    const padTo499Clips = 499 - clipsBeforeQuota.data.media.length;
    assert(padTo499Clips > 0, 'Disposable CI account must start below media quota');
    await testPool.query(
      "insert into user_media(account_id,folder,name,mime_type,size_bytes,storage_path) " +
      "select $1, 'clips', $2 || n::text, 'video/mp4', 1, $3 || n::text " +
      "from generate_series(1,$4::int) as g(n)",
      [created.data.account.id, mediaQuotaMarker + '-row-',
        mediaQuotaMarker + '-storage-', padTo499Clips]
    );
    const acceptedMediaQuotaUploads = [];
    let otherAccountQuotaUpload = null;
    try {
      assert.equal(await countMedia('/api/creator/media/clips', login.cookie), 499);
      const filesBefore = new Set(await readdir(uploadRoot));
      const attempts = await Promise.all([
        upload('/api/creator/media/clips', 'video/mp4',
          'ci-media-quota-one.mp4', privateVideo),
        upload('/api/creator/media/clips', 'video/mp4',
          'ci-media-quota-two.mp4', privateVideo)
      ]);
      acceptedMediaQuotaUploads.push(...attempts.filter(x => x.status === 201)
        .map(x => ({ folder: 'clips', media: x.data.media })));
      assert.deepEqual(attempts.map(x => x.status).sort(), [201, 402],
        'Exactly one parallel upload may take the last clip quota slot');
      assert.equal(attempts.find(x => x.status === 402).data.error,
        'MEDIA_LIMIT_REACHED');
      assert.equal(await countMedia('/api/creator/media/clips', login.cookie), 500);
      assert.deepEqual(
        (await readdir(uploadRoot)).filter(x => !filesBefore.has(x)),
        storedObjectFiles(acceptedMediaQuotaUploads[0].media.url.slice('/assets/uploads/'.length)),
        'Rejected parallel clip upload must not leave orphan bytes'
      );
      const denied = await upload('/api/creator/media/clips', 'video/mp4',
        'ci-media-quota-serial-denied.mp4', privateVideo);
      assert.equal(denied.status, 402);
      assert.equal(denied.data.error, 'MEDIA_LIMIT_REACHED');
      assert.deepEqual(
        (await readdir(uploadRoot)).filter(x => !filesBefore.has(x)),
        storedObjectFiles(acceptedMediaQuotaUploads[0].media.url.slice('/assets/uploads/'.length)),
        'Serial quota rejection must not leave orphan bytes'
      );
      // Quotas must be account-scoped, not globally shared. The other
      // creator can still upload a clip even when this account has 500.
      const otherClip = await upload('/api/creator/media/clips', 'video/mp4',
        'ci-other-account-quota.mp4', privateVideo, { cookie: mediaOtherCookie });
      if (otherClip.status === 201) otherAccountQuotaUpload = otherClip.data.media;
      assert.equal(otherClip.status, 201,
        'A full clip folder must not exhaust another account quota');

      // The two folders have independent advertised item caps.
      const allowedVideo = await upload('/api/creator/media/videos', 'video/mp4',
        'ci-media-quota-video.mp4', privateVideo);
      if (allowedVideo.status === 201) acceptedMediaQuotaUploads.push(
        { folder: 'videos', media: allowedVideo.data.media });
      assert.equal(allowedVideo.status, 201,
        'A full clips folder must not prevent an upload to videos');
      // Deleting one owned clip must immediately free exactly one slot.
      // Exercise the real DELETE endpoint and subsequent POST at the limit.
      const filledClip = acceptedMediaQuotaUploads.find(x => x.folder === 'clips');
      const filledClipLeaf = filledClip.media.url.slice('/assets/uploads/'.length);
      const removedFilledClip = await request('DELETE',
        '/api/creator/media/clips/' + filledClip.media.id,
        { cookie: login.cookie });
      assert.equal(removedFilledClip.status, 200);
      await assert.rejects(access(join(uploadRoot, filledClipLeaf)), { code: 'ENOENT' });
      acceptedMediaQuotaUploads.splice(acceptedMediaQuotaUploads.indexOf(filledClip), 1);
      const replacementClip = await upload('/api/creator/media/clips', 'video/mp4',
        'ci-media-quota-after-delete.mp4', privateVideo);
      if (replacementClip.status === 201) acceptedMediaQuotaUploads.push(
        { folder: 'clips', media: replacementClip.data.media });
      assert.equal(replacementClip.status, 201,
        'Deleting one clip at the quota limit must free one upload slot');
      assert.equal(await countMedia('/api/creator/media/clips', login.cookie), 500);

    } finally {
      await testPool.query(
        "delete from user_media where account_id=$1 and name like $2",
        [created.data.account.id, mediaQuotaMarker + '-row-%']
      );
      if (otherAccountQuotaUpload) {
        const otherLeaf = otherAccountQuotaUpload.url.slice('/assets/uploads/'.length);
        const otherDeleted = await request('DELETE',
          '/api/creator/media/clips/' + otherAccountQuotaUpload.id,
          { cookie: mediaOtherCookie });
        assert.equal(otherDeleted.status, 200,
          'Other-account quota fixture must be removed by its owner');
        await assert.rejects(access(join(uploadRoot, otherLeaf)), { code: 'ENOENT' });
      }
      for (const accepted of acceptedMediaQuotaUploads) {
        const leaf = accepted.media.url.slice('/assets/uploads/'.length);
        const deletedQuotaUpload = await request('DELETE',
          '/api/creator/media/' + accepted.folder + '/' + accepted.media.id,
          { cookie: login.cookie });
        assert.equal(deletedQuotaUpload.status, 200,
          'The accepted temporary media upload must be deletable');
        await assert.rejects(access(join(uploadRoot, leaf)), { code: 'ENOENT' },
          'Media quota fixture cleanup must remove its own bytes');
      }
    }

    // The already advertised 120-item limit must be enforced at INSERT.
    // All quota fixtures are metadata-only rows in the disposable local PG18 DB.
    const assetListBeforeQuota = await request('GET',
      '/api/creator/widget-studio/assets', { cookie: login.cookie });
    assert.equal(assetListBeforeQuota.status, 200);
    assert.equal(assetListBeforeQuota.data.limits.max_assets, 120);
    assert.equal(assetListBeforeQuota.data.limits.max_total_bytes, 128 * 1024 * 1024);
    const quotaMarker = 'ci-quota-' + randomUUID();
    const padTo119 = 119 - assetListBeforeQuota.data.assets.length;
    assert(padTo119 > 0, 'Disposable CI account should start below the quota');
    await testPool.query(
      "insert into creator_assets(account_id,name,mime_type,size_bytes,storage_path) " +
      "select $1, $2 || n::text, 'image/png', 1, $3 || n::text " +
      "from generate_series(1,$4::int) as g(n)",
      [created.data.account.id, quotaMarker + '-name-', quotaMarker + '-file-', padTo119]
    );
    let acceptedQuotaAsset = null;
    try {
      const filesBefore = new Set(await readdir(uploadRoot));
      const attempts = await Promise.all([
        upload('/api/creator/widget-studio/assets', 'image/png',
          'quota-race-one.png', privateImage),
        upload('/api/creator/widget-studio/assets', 'image/png',
          'quota-race-two.png', privateImage)
      ]);
      assert.deepEqual(attempts.map(x => x.status).sort(), [201, 402],
        'Exactly one concurrent creator asset INSERT may claim the last free slot');
      acceptedQuotaAsset = attempts.find(x => x.status === 201).data.asset;
      assert.equal(attempts.find(x => x.status === 402).data.error,
        'ASSET_LIMIT_REACHED');
      assert.equal((await request('GET', '/api/creator/widget-studio/assets',
        { cookie: login.cookie })).data.assets.length, 120);
      const newFiles = (await readdir(uploadRoot)).filter(x => !filesBefore.has(x));
      assert.deepEqual(newFiles.sort(), storedObjectFiles(acceptedQuotaAsset.url.slice('/assets/uploads/'.length)),
        'Rejected concurrent upload must not leave orphan bytes');
      const full = await upload('/api/creator/widget-studio/assets',
        'image/png', 'quota-serial-denied.png', privateImage);
      assert.equal(full.status, 402);
      assert.equal(full.data.error, 'ASSET_LIMIT_REACHED');
    } finally {
      await testPool.query(
        "delete from creator_assets where account_id=$1 and name like $2",
        [created.data.account.id, quotaMarker + '-name-%']
      );
      if (acceptedQuotaAsset) {
        const stored = acceptedQuotaAsset.url.slice('/assets/uploads/'.length);
        await testPool.query(
          "delete from creator_assets where account_id=$1 and storage_path=$2",
          [created.data.account.id, stored]
        );
        await unlink(join(uploadRoot, stored));
      }
    }

    // Independently assert the byte limit, not just the number of assets.
    const beforeBytes = await request('GET', '/api/creator/widget-studio/assets',
      { cookie: login.cookie });
    const sizePadding = 128 * 1024 * 1024 -
      beforeBytes.data.usage.bytes - privateImage.length + 1;
    assert(sizePadding > 0, 'Quota byte test needs a fresh CI account');
    const byteMarker = 'ci-quota-bytes-' + randomUUID();
    await testPool.query(
      "insert into creator_assets(account_id,name,mime_type,size_bytes,storage_path) " +
      "values ($1,$2,'image/png',$3,$4)",
      [created.data.account.id, byteMarker, sizePadding, byteMarker + '.png']
    );
    try {
      const filesBefore = (await readdir(uploadRoot)).sort();
      const deniedByBytes = await upload('/api/creator/widget-studio/assets',
        'image/png', 'quota-byte-denied.png', privateImage);
      assert.equal(deniedByBytes.status, 402);
      assert.equal(deniedByBytes.data.error, 'ASSET_STORAGE_LIMIT_REACHED');
      assert.deepEqual((await readdir(uploadRoot)).sort(), filesBefore,
        'Byte-over-limit upload must not retain a new file');
    } finally {
      await testPool.query(
        "delete from creator_assets where account_id=$1 and storage_path=$2",
        [created.data.account.id, byteMarker + '.png']
      );
    }

    // Force registration failure in the disposable local CI database after
    // bytes have already been written, then verify filesystem compensation.
    // The constraints affect only these test sentinel filenames and are
    // dropped in finally; production or staging DB URLs are prohibited above.
    for (const scenario of [
      { table: 'creator_assets', path: '/api/creator/widget-studio/assets',
        mime: 'image/png', name: 'ci-db-failure.png', bytes: privateImage,
        constraint: 'ci_test_asset_registration_failure' },
      { table: 'user_media', path: '/api/creator/media/videos',
        mime: 'video/mp4', name: 'ci-db-failure.mp4', bytes: privateVideo,
        constraint: 'ci_test_media_registration_failure' }
    ]) {
      await testPool.query(`alter table ${scenario.table} add constraint ${scenario.constraint}
        check (name <> '${scenario.name}')`);
      try {
        const before = (await readdir(uploadRoot)).sort();
        const rejected = await upload(scenario.path, scenario.mime,
          scenario.name, scenario.bytes);
        assert.equal(rejected.status, 500,
          'Synthetic database constraint failure must fail the request');
        assert.equal(rejected.data.error, 'INTERNAL_SERVER_ERROR',
          'Database failure details must not leak to the client');
        const afterFailure = (await readdir(uploadRoot)).sort();
        const newFiles = afterFailure.filter(file => !before.includes(file));
        const objectKey = newFiles.find(file => !file.startsWith('.'));
        assert(objectKey, 'A failed persistent registration must retain a journal-addressable object until cleanup');
        assert.deepEqual(newFiles, storedObjectFiles(objectKey),
          'Only the failed upload object and its local metadata may remain');
        const journal = await testPool.query(
          'select state, account_id, owner_id, registered_record_id from creator_upload_object_writes where object_key=$1',
          [objectKey]
        );
        assert.equal(journal.rows.length, 1, 'Failed bytes must have a durable cleanup journal entry');
        assert.equal(journal.rows[0].state, 'cleanup_pending',
          'Rejected registration must move its journal entry into controlled cleanup');
        assert.equal(journal.rows[0].account_id, created.data.account.id);
        assert.equal(journal.rows[0].owner_id, created.data.account.id);
        assert.equal(journal.rows[0].registered_record_id, null,
          'Rejected registration must not claim a registered media row');
        const metadata = await testPool.query(
          `select exists(select 1 from ${scenario.table} where storage_path=$1) as registered`,
          [objectKey]
        );
        assert.equal(metadata.rows[0].registered, false,
          'Rejected database insert must not leave a media metadata record');
        const inaccessible = await request('GET', '/assets/uploads/' + objectKey,
          { cookie: login.cookie });
        assert.equal(inaccessible.status, 404,
          'A cleanup-pending object must remain inaccessible without a registered media row');
        assert.equal(await uploadStorage.delete(objectKey), true,
          'The isolated test must remove its own exact failed object after verifying journal protection');
        assert.deepEqual((await readdir(uploadRoot)).sort(), before,
          'Isolated test cleanup must remove the exact failed upload bytes');
      } finally {
        await testPool.query(
          `alter table ${scenario.table} drop constraint ${scenario.constraint}`);
      }
    }

    // Pre-hardening uploads may retain active-document extensions. Their
    // owner can still download bytes, but the browser must not render them.
    for (const [suffix, legacyBytes] of [
      ['html', Buffer.from('<!doctype html><script>alert("legacy")</script>')],
      ['svg', Buffer.from('<svg xmlns="http://www.w3.org/2000" onload="alert(1)"></svg>')]
    ]) {
      const legacyStorage = randomUUID() + '-old-upload.' + suffix;
      await writeFile(join(uploadRoot, legacyStorage), legacyBytes, { flag: 'wx' });
      try {
        await testPool.query(
          "insert into creator_assets(account_id,name,mime_type,size_bytes,storage_path) values($1,$2,$3,$4,$5)",
          [created.data.account.id, 'legacy-image.' + suffix, 'image/png', legacyBytes.length, legacyStorage]
        );
        const legacyUrl = '/assets/uploads/' + legacyStorage;
        for (const method of ['GET', 'HEAD']) {
          const anonymous = await fetch(base + legacyUrl, {
            method, signal: AbortSignal.timeout(8000)
          });
          assert.equal(anonymous.status, 401,
            'Legacy active-document uploads must remain private for GET and HEAD');
          const response = await fetch(base + legacyUrl, {
            method, headers: { cookie: login.cookie }, signal: AbortSignal.timeout(8000)
          });
          assert.equal(response.status, 200);
          assert.equal(response.headers.get('content-type'), 'application/octet-stream',
            'Legacy .' + suffix + ' uploads must not be rendered as active documents');
          assert.equal(response.headers.get('content-disposition'), 'attachment; filename="download"',
            'Legacy downloads must use a safe fixed attachment filename');
          assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
          assert.equal(response.headers.get('cache-control'), 'private, no-store');
          if (method === 'GET') assert.deepEqual(Buffer.from(await response.arrayBuffer()), legacyBytes);
        }
      } finally {
        await testPool.query("delete from creator_assets where storage_path=$1", [legacyStorage]);
        await unlink(join(uploadRoot, legacyStorage));
      }
    }

    const setup = await request('POST', '/api/account/mfa/setup', {
      cookie: login.cookie, body: { password }
    });
    assert.equal(setup.status, 200, `MFA setup failed: ${JSON.stringify(setup.data)}`);
    const testSecret = setup.data.secret;
    assert(testSecret, 'Authenticator setup must create a secret');
    const enabled = await request('POST', '/api/account/mfa/enable', {
      cookie: login.cookie, body: { code: totpCode(testSecret) }
    });
    assert.equal(enabled.status, 200, `MFA enable failed: ${JSON.stringify(enabled.data)}`);
    const duplicateEnable = await request('POST', '/api/account/mfa/enable', {
      cookie: login.cookie, body: { code: totpCode(testSecret) }
    });
    assert.equal(duplicateEnable.status, 409, 'MFA must never be enabled twice with overwritten recovery codes');
    const failedRotation = await request('POST', '/api/account/mfa/recovery-codes', {
      cookie: login.cookie, body: { code: 'incorrect' }
    });
    assert.equal(failedRotation.status, 400, 'Invalid authenticator cannot rotate recovery codes');

    const recoveryCode = enabled.data.recovery_codes?.[0];
    assert(recoveryCode, 'MFA setup must issue recovery codes');
    assert.match(recoveryCode, /^[A-F0-9]{20}$/, 'New recovery codes must contain 80 bits');
    const initialStored = (await testPool.query(
      "select recovery_codes from account_mfa where account_id=$1", [created.data.account.id]
    )).rows[0].recovery_codes;
    assert(initialStored.every(value => /^scrypt\$[a-f0-9]{32}\$[a-f0-9]{64}$/.test(value)),
      'Database must store only salted recovery-code hashes');
    assert(!initialStored.includes(recoveryCode), 'No raw recovery codes may appear in PostgreSQL');
    assert.equal((await request('GET', '/api/account/me', { cookie: created.cookie })).data.authenticated, false,
      'Enabling MFA must revoke older sessions');
    assert.equal((await request('GET', '/api/account/me', { cookie: login.cookie })).data.authenticated, true,
      'The current setup session remains available to save recovery codes');

    const pending = await request('POST', '/api/account/login', { body: { email, password } });
    assert.equal(pending.status, 200);
    assert.equal(pending.data.mfa_required, true, 'An MFA-enabled account requires a second factor');
    assert.equal(pending.data.authenticated, false);
    assert(pending.cookie.startsWith('cfs_mfa_pending='), 'Pending challenge cookie is required');
    assert(!pending.cookie.includes('cfs_session='), 'Password may not create a full session');
    assert.equal((await request('GET', '/api/account/me', { cookie: pending.cookie })).data.authenticated, false);
    assert.equal((await request('GET', '/api/creator/projects', { cookie: pending.cookie })).status, 401);

    const wrong = await request('POST', '/api/account/mfa/login', {
      cookie: pending.cookie, body: { code: 'abcdef' }
    });
    assert.equal(wrong.status, 401, 'Invalid MFA code must be rejected');
    assert.equal((await request('GET', '/api/creator/projects', { cookie: pending.cookie })).status, 401);
    const code = totpCode(testSecret);
    const success = await request('POST', '/api/account/mfa/login', {
      cookie: pending.cookie, body: { code }
    });
    assert.equal(success.status, 200, `Valid TOTP login failed: ${JSON.stringify(success.data)}`);
    assert(success.cookie.startsWith('cfs_session='), 'Full session only after valid MFA');
    assert.equal((await request('GET', '/api/account/me', { cookie: success.cookie })).data.authenticated, true);
    assert.equal((await request('POST', '/api/account/mfa/login', {
      cookie: pending.cookie, body: { code }
    })).status, 401, 'Consumed challenge cannot be replayed');
    const replayStep = await request('POST', '/api/account/login', { body: { email, password } });
    assert.equal(replayStep.data.mfa_required, true);
    assert.equal((await request('POST', '/api/account/mfa/login', {
      cookie: replayStep.cookie, body: { code }
    })).status, 401, 'Consumed TOTP must not work in a new challenge while still in its time window');
    assert.equal((await request('GET', '/api/creator/projects', { cookie: replayStep.cookie })).status, 401);
    const afterReplay = (await testPool.query(
      "select last_login_totp_step from account_mfa where account_id=$1", [created.data.account.id]
    )).rows[0];
    assert(afterReplay.last_login_totp_step !== null, 'Accepted TOTP step must persist in PostgreSQL');
    const differentRecovery = await request('POST', '/api/account/mfa/login', {
      cookie: replayStep.cookie, body: { recovery_code: enabled.data.recovery_codes[2] }
    });
    assert.equal(differentRecovery.status, 200, 'Recovery-code fallback must still work after a rejected repeated TOTP');


    const recoveryPending = await request('POST', '/api/account/login', { body: { email, password } });
    assert.equal(recoveryPending.data.mfa_required, true);
    const recovery = await request('POST', '/api/account/mfa/login', {
      cookie: recoveryPending.cookie, body: { recovery_code: recoveryCode }
    });
    assert.equal(recovery.status, 200);
    assert.equal(recovery.data.recovery_code_used, true);
    const remainingCodes = (await testPool.query(
      "select recovery_codes from account_mfa where account_id=$1", [created.data.account.id]
    )).rows[0].recovery_codes;
    assert(!remainingCodes.includes(recoveryCode), 'Recovery code must be consumed atomically');

    const replayPending = await request('POST', '/api/account/login', { body: { email, password } });
    assert.equal((await request('POST', '/api/account/mfa/login', {
      cookie: replayPending.cookie, body: { recovery_code: recoveryCode }
    })).status, 401, 'A used recovery code must never work again');
    for (let i = 0; i < 4; i++) {
      assert.equal((await request('POST', '/api/account/mfa/login', {
        cookie: replayPending.cookie, body: { code: 'invalid' }
      })).status, 401);
    }
    assert.equal((await request('POST', '/api/account/mfa/login', {
      cookie: replayPending.cookie, body: { code: totpCode(testSecret) }
    })).status, 401, 'Five failed attempts must invalidate the challenge');
    // Two concurrent MFA-disable requests may never both succeed. The winner
    // must also revoke all full sessions and pending login challenges.
    const previousCodes = enabled.data.recovery_codes;
    const rotationAttempts = await Promise.all([
      request('POST', '/api/account/mfa/recovery-codes', {
        cookie: success.cookie, body: { code: totpCode(testSecret) }
      }),
      request('POST', '/api/account/mfa/recovery-codes', {
        cookie: success.cookie, body: { code: totpCode(testSecret) }
      })
    ]);
    assert.deepEqual(rotationAttempts.map(result => result.status).sort((a,b) => a-b), [200, 429],
      'Concurrent valid MFA recovery rotations must produce exactly one new code set');
    const rotated = rotationAttempts.find(result => result.status === 200);
    const repeatedRotation = await request('POST', '/api/account/mfa/recovery-codes', {
      cookie: success.cookie, body: { code: totpCode(testSecret) }
    });
    assert.equal(repeatedRotation.status, 429, 'Recovery rotation cooldown must persist across new HTTP requests');
    const freshCodes = rotated.data.recovery_codes;
    assert.equal(freshCodes?.length, 8);
    const persistedRotation = (await testPool.query(
      "select recovery_codes, recovery_rotated_at from account_mfa where account_id=$1",
      [created.data.account.id]
    )).rows[0];
    assert(persistedRotation.recovery_rotated_at, 'Rotation timestamp must be stored in PostgreSQL');
    const afterRotation = persistedRotation.recovery_codes;
    assert(afterRotation.every(value => /^scrypt\$[a-f0-9]{32}\$[a-f0-9]{64}$/.test(value)),
      'Rotation must persist only hashes');
    assert(!afterRotation.includes(freshCodes[1]), 'Rotation must not persist plaintext');
    const obsoletePending = await request('POST', '/api/account/login', { body: { email, password } });
    assert.equal((await request('POST', '/api/account/mfa/login', {
      cookie: obsoletePending.cookie, body: { recovery_code: previousCodes[1] }
    })).status, 401, 'Rotating codes must invalidate previous recovery codes');
    // A new password submission must not reset pending-code attempts or
    // mint unlimited fresh challenges. The account-wide quota is in Postgres.
    const quotaBefore = (await testPool.query(
      "select login_challenge_window_count from account_mfa where account_id=$1",
      [created.data.account.id]
    )).rows[0].login_challenge_window_count;
    assert(quotaBefore >= 5 && quotaBefore <= 8,
      'The existing MFA login attempts must already count against the account quota');
    const remainingChallengeSlots = 8 - quotaBefore;
    const concurrentChallenges = await Promise.all(
      Array.from({ length: remainingChallengeSlots + 3 }, () =>
        request('POST', '/api/account/login', { body: { email, password } }))
    );
    assert.equal(concurrentChallenges.filter(result =>
      result.status === 200 && result.data.mfa_required === true
    ).length, remainingChallengeSlots, 'Only the remaining challenge slots may be issued');
    assert.equal(concurrentChallenges.filter(result =>
      result.status === 429 && result.data.error === 'MFA_CHALLENGE_RATE_LIMITED'
    ).length, 3, 'Excess password-correct logins must be rate limited across the account');
    assert.equal((await testPool.query(
      "select login_challenge_window_count from account_mfa where account_id=$1",
      [created.data.account.id]
    )).rows[0].login_challenge_window_count, 8,
    'Concurrent challenge issuance must not exceed its persisted maximum');
    const blockedChallenge = await request('POST', '/api/account/login', {
      body: { email, password }
    });
    assert.equal(blockedChallenge.status, 429);
    assert.equal(blockedChallenge.cookie, '', 'A blocked login must not issue a pending MFA cookie');
    assert.equal((await request('POST', '/api/account/mfa/login', {
      cookie: obsoletePending.cookie, body: { recovery_code: freshCodes[0] }
    })).status, 200, 'An earlier pending challenge must survive additional login requests');
    const disableCode = freshCodes[1];
    const racePending = concurrentChallenges.find(result =>
      result.status === 200 && result.data.mfa_required === true
    );
    assert(racePending?.cookie, 'A pending challenge is needed for the login-disable race');
    const [disableOne, disableTwo, racingLogin] = await Promise.all([
      request('POST', '/api/account/mfa/disable', { cookie: success.cookie, body: { recovery_code: disableCode } }),
      request('POST', '/api/account/mfa/disable', { cookie: success.cookie, body: { recovery_code: disableCode } }),
      request('POST', '/api/account/mfa/login', {
        cookie: racePending.cookie, body: { recovery_code: freshCodes[3] }
      })
    ]);
    const disableAttempts = [disableOne, disableTwo];
    assert([200, 401].includes(racingLogin.status),
      'A racing MFA login must succeed before disable or fail after disable, never deadlock');
    if (racingLogin.status === 200) {
      assert.equal((await request('GET', '/api/account/me', { cookie: racingLogin.cookie })).data.authenticated,
        false, 'Disabling MFA must also invalidate a newly issued racing session');
    }
    assert.deepEqual(disableAttempts.map(result => result.status).sort((a,b) => a-b)[0], 200,
      'Exactly one concurrent MFA-disable request must succeed');
    assert([401, 409].includes(disableAttempts.map(result => result.status).sort((a,b) => a-b)[1]),
      'Concurrent attempt must be rejected after the first disables MFA');
    const stateAfterDisable = (await testPool.query(
      "select enabled,recovery_codes from account_mfa where account_id=$1", [created.data.account.id]
    )).rows[0];
    assert.equal(stateAfterDisable.enabled, false);
    assert.deepEqual(stateAfterDisable.recovery_codes, [], 'Disable must remove all recovery-code hashes');
    assert.equal((await request('GET', '/api/account/me', { cookie: success.cookie })).data.authenticated, false,
      'Disabling MFA must revoke the previously authenticated session');
    assert.equal((await request('POST', '/api/account/mfa/login', {
      cookie: replayPending.cookie, body: { code: totpCode(testSecret) }
    })).status, 401, 'Disabling MFA must cancel pending login challenges');
    assert.equal((await testPool.query(
      "select count(*)::int as count from mfa_login_challenges where account_id=$1",
      [created.data.account.id]
    )).rows[0].count, 0);
    const disabledAccountLogin = await request('POST', '/api/account/login', { body: { email, password } });
    assert.equal(disabledAccountLogin.status, 200, 'After explicit MFA-disable, normal login must be possible');
    assert.equal(disabledAccountLogin.data.authenticated, true);
    assert(disabledAccountLogin.cookie.startsWith('cfs_session='));

    // Isolated PostgreSQL HTTP acceptance: PlayStation sync only uses a paired,
    // non-revoked launcher, and malformed messages never cause partial writes.
    const bridge = deviceId => ({
      'x-cfs-launcher-secret': ciLauncherSecret,
      'x-cfs-device-id': deviceId
    });
    async function pairDevice(cookie, label) {
      const registered = await request('POST', '/api/launcher/devices/register', {
        extraHeaders: bridge('00000000-0000-4000-8000-000000000000'),
        body: { machine_name: label }
      });
      assert.equal(registered.status, 201, 'Device registration requires configured bridge credential');
      const pendingHeartbeat = await request('POST', '/api/launcher/heartbeat', {
        extraHeaders: bridge(registered.data.device.id), body: {}
      });
      assert.equal(pendingHeartbeat.status, 403);
      assert.equal(pendingHeartbeat.data.error, 'DEVICE_NOT_ACTIVE',
        'An unconfirmed device must remain pending, not active');
      const code = registered.data.device.user_code;
      const confirmations = await Promise.all([
        request('POST', '/api/creator/launcher/device-link/confirm', {
          cookie, body: { user_code: code }
        }),
        request('POST', '/api/creator/launcher/device-link/confirm', {
          cookie, body: { user_code: code }
        })
      ]);
      assert.deepEqual(confirmations.map(result => result.status).sort((a, b) => a - b), [200, 400],
        'A device code must be consumed atomically: exactly one concurrent confirmation succeeds');
      const activeHeartbeat = await request('POST', '/api/launcher/heartbeat', {
        extraHeaders: bridge(registered.data.device.id), body: {}
      });
      assert.equal(activeHeartbeat.status, 200);
      assert.equal(activeHeartbeat.data.device.status, 'active');
      return registered.data.device.id;
    }
    const psCookie = disabledAccountLogin.cookie;
    const deviceOne = await pairDevice(psCookie, 'PostgreSQL PlayStation A');
    const deviceTwo = await pairDevice(psCookie, 'PostgreSQL PlayStation B');
    const foreignDevice = await pairDevice(otherCookie, 'PostgreSQL PlayStation Foreign');
    const expiredRegistration = await request('POST', '/api/launcher/devices/register', {
      extraHeaders: bridge('00000000-0000-4000-8000-000000000000'),
      body: { machine_name: 'Expired launcher fixture' }
    });
    assert.equal(expiredRegistration.status, 201);
    await testPool.query(
      "update launcher_devices set expires_at=now()-interval '1 minute' where id=$1",
      [expiredRegistration.data.device.id]
    );
    const expiredHeartbeat = await request('POST', '/api/launcher/heartbeat', {
      extraHeaders: bridge(expiredRegistration.data.device.id), body: {}
    });
    assert.equal(expiredHeartbeat.status, 410);
    assert.equal(expiredHeartbeat.data.error, 'DEVICE_LINK_EXPIRED');
    // Export job acceptance is confined to this disposable PostgreSQL DB.
    // Migration 027 binds the exact claiming device.
    const exportProjectA = await request('POST', '/api/creator/cut-studio/projects', {
      cookie: psCookie, body: { title: 'Creator A cut export' }
    });
    const exportProjectB = await request('POST', '/api/creator/cut-studio/projects', {
      cookie: otherCookie, body: { title: 'Creator B cut export' }
    });
    assert.equal(exportProjectA.status, 201);
    assert.equal(exportProjectB.status, 201);
    const exportIdA = exportProjectA.data.project.id;
    const exportIdB = exportProjectB.data.project.id;
    const exportPathA = '/api/creator/cut-studio/projects/' + exportIdA + '/export-jobs';
    const exportPathB = '/api/creator/cut-studio/projects/' + exportIdB + '/export-jobs';
    assert.equal((await request('POST', exportPathA, { body: {} })).status, 401,
      'Anonymous users cannot queue exports');
    assert.equal((await request('GET', '/api/creator/cut-studio/jobs')).status, 401,
      'Anonymous visitors cannot read export job payloads');
    assert.equal((await request('POST', exportPathA, {
      cookie: otherCookie, body: {}
    })).status, 404, 'Other creators may not enqueue a foreign export');
    assert.equal((await request('POST', '/api/creator/cut-studio/projects/not-a-uuid/export-jobs', {
      cookie: psCookie, body: {}
    })).status, 404, 'Malformed project UUIDs must fail closed');
    assert.equal((await request('POST', exportPathA, {
      cookie: psCookie, body: null
    })).status, 400, 'Null export payload must fail validation');
    assert.equal((await request('POST', exportPathA, {
      cookie: psCookie, body: { data: 'x'.repeat(70000) }
    })).status, 413, 'Export JSON must be bounded');
    const exportCreate = await Promise.all(Array.from({ length: 4 }, (_, i) =>
      request('POST', exportPathA, {
        cookie: psCookie, body: { format: 'mp4', ordinal: i }
      })
    ));
    assert.deepEqual(exportCreate.map(x => x.status).sort((a, b) => a - b),
      [202, 202, 202, 429],
      'Concurrent exports must never bypass the per-account queue limit');
    const exportJobsA = exportCreate.filter(x => x.status === 202).map(x => x.data.job.id);
    assert.equal((await request('GET', '/api/creator/cut-studio/jobs', {
      cookie: otherCookie
    })).data.jobs.some(job => exportJobsA.includes(job.id)), false,
    'Creator B cannot read Creator A export queue');
    const queuedB = await request('POST', exportPathB, {
      cookie: otherCookie, body: { format: 'webm' }
    });
    assert.equal(queuedB.status, 202);
    const exportJobB = queuedB.data.job.id;
    assert.equal((await request('GET', '/api/launcher/jobs', {
      extraHeaders: { 'x-cfs-device-id': foreignDevice }
    })).status, 401, 'Launcher must include the configured bridge credential');
    assert.equal((await request('GET', '/api/launcher/jobs', {
      extraHeaders: bridge('not-a-uuid')
    })).status, 401, 'Malformed launcher IDs must fail closed before PostgreSQL access');
    const foreignClaim = await request('GET', '/api/launcher/jobs', {
      extraHeaders: bridge(foreignDevice)
    });
    assert.equal(foreignClaim.status, 200);
    assert.deepEqual(foreignClaim.data.jobs.map(job => job.id), [exportJobB],
      'Foreign launcher can claim only its own account export');
    const exportJobBLease = foreignClaim.data.jobs[0].updated_at;
    const ownClaim = await request('GET', '/api/launcher/jobs', {
      extraHeaders: bridge(deviceOne)
    });
    assert.equal(ownClaim.status, 200);
    assert.equal(ownClaim.data.jobs.length, 1);
    const claimedA = ownClaim.data.jobs[0].id;
    let leaseUpdatedAt = ownClaim.data.jobs[0].updated_at;
    assert(exportJobsA.includes(claimedA));
    const statusPathA = '/api/launcher/jobs/' + claimedA;
    assert.equal((await testPool.query("select claimed_by_device from tool_jobs where id=$1",[claimedA])).rows[0].claimed_by_device,deviceOne);
    assert.equal((await request('PUT', statusPathA, {
      extraHeaders: bridge(deviceTwo), body: { status: 'completed', result: {}, lease_updated_at: leaseUpdatedAt }
    })).status, 409, 'A second active device of the SAME account cannot finish this claim');
    assert.equal((await request('PUT', statusPathA, {
      extraHeaders: bridge(deviceTwo), body: { status: 'processing', lease_updated_at: leaseUpdatedAt }
    })).status, 409, 'A second active device cannot start this claim');
    assert.equal((await testPool.query("select status from tool_jobs where id=$1",[claimedA])).rows[0].status,'claimed');
    assert.equal((await request('PUT', statusPathA, {
      extraHeaders: bridge(foreignDevice), body: { status: 'completed', result: {}, lease_updated_at: leaseUpdatedAt }
    })).status, 409, 'Active foreign-device credentials cannot complete other-account exports');
    assert.equal((await request('PUT', '/api/launcher/jobs/' + exportJobB, {
      extraHeaders: bridge(deviceOne), body: { status: 'failed', lease_updated_at: exportJobBLease }
    })).status, 409, 'Creator A launcher cannot modify Creator B claimed export');
    assert.equal((await request('PUT', statusPathA, {
      extraHeaders: bridge('bad-device'), body: { status: 'completed' }
    })).status, 401, 'Malformed launcher IDs must fail closed before job mutation');
    assert.equal((await request('PUT', statusPathA, {
      extraHeaders: { 'x-cfs-device-id': deviceOne }, body: { status: 'completed' }
    })).status, 401);
    assert.equal((await request('PUT', statusPathA, {
      extraHeaders: bridge(deviceOne), body: null
    })).status, 400, 'Missing status is never silently defaulted to processing');
    assert.equal((await request('PUT', statusPathA, {
      extraHeaders: bridge(deviceOne), body: { status: 'not-a-status' }
    })).status, 400);
    assert.equal((await request('PUT', statusPathA, {
      extraHeaders: bridge(deviceOne), body: { status: 'processing', result: [] }
    })).status, 400, 'A result payload cannot be an array');
    assert.equal((await request('PUT', statusPathA, {
      extraHeaders: bridge(deviceOne),
      body: { status: 'completed', result: { data: 'x'.repeat(70000) } }
    })).status, 413, 'Launcher result JSON has a byte limit');
    const startedExport = await request('PUT', statusPathA, {
      extraHeaders: bridge(deviceOne), body: { status: 'processing', lease_updated_at: leaseUpdatedAt }
    });
    assert.equal(startedExport.status, 200, 'Owning launcher can start its claimed export');
    leaseUpdatedAt = startedExport.data.job.updated_at;
    assert.equal((await request('POST', statusPathA + '/heartbeat', {
      extraHeaders: bridge(deviceTwo), body: { lease_updated_at: leaseUpdatedAt }
    })).status, 409, 'Another device of the same account cannot extend this processing lease');
    const activeJobHeartbeat = await request('POST', statusPathA + '/heartbeat', {
      extraHeaders: bridge(deviceOne), body: { lease_updated_at: leaseUpdatedAt }
    });
    assert.equal(activeJobHeartbeat.status, 200, 'The owning active device can extend its processing lease');
    assert.equal(activeJobHeartbeat.data.job.status, 'processing');
    const oldLeaseUpdatedAt = activeJobHeartbeat.data.job.updated_at;
    await testPool.query("update tool_jobs set updated_at=now()-interval '2 minutes' where id=$1", [claimedA]);
    const recoveries = await Promise.all([
      request('GET', '/api/launcher/jobs?resume=1', { extraHeaders: bridge(deviceOne) }),
      request('GET', '/api/launcher/jobs?resume=1', { extraHeaders: bridge(deviceOne) })
    ]);
    assert.deepEqual(recoveries.map(result => result.data.jobs.length).sort(), [0, 1],
      'Concurrent stale-lease recovery requests must produce only one owner');
    const recoveredJob = recoveries.filter(result => result.data.jobs.length === 1)[0].data.jobs[0];
    assert.equal(recoveredJob.status, 'claimed');
    assert.equal((await request('POST', statusPathA + '/heartbeat', {
      extraHeaders: bridge(deviceOne), body: { lease_updated_at: oldLeaseUpdatedAt }
    })).status, 409, 'The previous processing session is fenced once the stale claim is recovered');
    leaseUpdatedAt = recoveredJob.updated_at;
    assert.equal((await request('PUT', statusPathA, {
      extraHeaders: bridge(deviceOne), body: { status: 'processing', lease_updated_at: leaseUpdatedAt }
    })).status, 200, 'The explicitly recovered job can be started again by its owning device');
    const resumedJob = (await testPool.query("select updated_at from tool_jobs where id=$1", [claimedA])).rows[0];
    leaseUpdatedAt = new Date(resumedJob.updated_at).toISOString();
    assert.equal((await request('PUT', statusPathA, {
      extraHeaders: bridge(deviceOne), body: { status: 'processing', lease_updated_at: leaseUpdatedAt }
    })).status, 409, 'Duplicate in-progress transition must be rejected');
    const completedExport = await request('PUT', statusPathA, {
      extraHeaders: bridge(deviceOne), body: { status: 'completed', result: { filename: 'ci-result.mp4' }, lease_updated_at: leaseUpdatedAt }
    });
    assert.equal(completedExport.status, 200);
    assert.equal(completedExport.data.job.status, 'completed');
    const repeatedCompletion = await request('PUT', statusPathA, {
      extraHeaders: bridge(deviceOne), body: { status: 'completed', result: { filename: 'ci-result.mp4' } }
    });
    assert.equal(repeatedCompletion.status, 200, 'Repeating an identical terminal result is idempotent');
    assert.equal(repeatedCompletion.data.idempotent, true);
    assert.equal((await request('PUT', statusPathA, {
      extraHeaders: bridge(deviceOne), body: { status: 'completed', result: { filename: 'different.mp4' }, lease_updated_at: leaseUpdatedAt }
    })).status, 409, 'A conflicting terminal result cannot overwrite the accepted result');
    assert.equal((await request('PUT', statusPathA, {
      extraHeaders: bridge(deviceOne), body: { status: 'failed' }
    })).status, 409, 'Completed jobs cannot transition backwards');
    assert.equal((await request('POST', '/api/creator/cut-studio/jobs/' + claimedA + '/cancel', {
      cookie: psCookie
    })).status, 409, 'Completed jobs cannot be canceled');
    for (const id of exportJobsA.filter(x => x !== claimedA)) {
      assert.equal((await request('POST', '/api/creator/cut-studio/jobs/' + id + '/cancel', {
        cookie: otherCookie
      })).status, 409, 'Foreign creator cannot cancel jobs');
      assert.equal((await request('POST', '/api/creator/cut-studio/jobs/' + id + '/cancel', {
        cookie: psCookie
      })).status, 200, 'Owner can cancel an unclaimed job');
    }
    const recreatedExport = await request('POST', exportPathA, {
      cookie: psCookie, body: { format: 'mp4' }
    });
    assert.equal(recreatedExport.status, 202,
      'Completed and canceled exports must release queue capacity');
    assert.equal((await request('POST', '/api/creator/cut-studio/jobs/' +
      recreatedExport.data.job.id + '/cancel', { cookie: psCookie })).status, 200);
    assert.equal((await request('PUT', '/api/launcher/jobs/' + exportJobB, {
      extraHeaders: bridge(foreignDevice), body: { status: 'completed', result: {}, lease_updated_at: exportJobBLease }
    })).status, 200, 'Other creator own device can complete its own export');
    // Unknown legacy claimant remains unassigned and cannot be silently adopted.
    const legacyJobRow=(await testPool.query("insert into tool_jobs(account_id,project_id,kind,status) values($1,$2,'cut_export','claimed') returning id,updated_at",[created.data.account.id,exportIdA])).rows[0];const legacyJob=legacyJobRow.id,legacyJobLease=legacyJobRow.updated_at;
    assert.equal((await request('PUT','/api/launcher/jobs/'+legacyJob,{extraHeaders:bridge(deviceOne),body:{status:'completed',lease_updated_at:legacyJobLease}})).status,409);
    assert.equal((await request('PUT','/api/launcher/jobs/'+legacyJob,{extraHeaders:bridge(deviceTwo),body:{status:'completed',lease_updated_at:legacyJobLease}})).status,409);
    assert.equal((await request('POST','/api/creator/cut-studio/jobs/'+legacyJob+'/cancel',{cookie:psCookie})).status,200);
    // Non-export jobs must remain invisible to the export claimant.
    const otherKind=(await testPool.query("insert into tool_jobs(account_id,project_id,kind,status) values($1,$2,'ci_non_export','queued') returning id",[created.data.account.id,exportIdA])).rows[0].id;
    try{
      const queued=await request('POST',exportPathA,{cookie:psCookie,body:{format:'mp4'}});
      assert.equal(queued.status,202);
      const claims=await Promise.all([deviceOne,deviceTwo].map(id=>request('GET','/api/launcher/jobs',{extraHeaders:bridge(id)})));
      assert(claims.every(x=>x.status===200));
      assert.equal(claims.flatMap(x=>x.data.jobs).length,1);
      const index=claims.findIndex(x=>x.data.jobs.length===1);
      const claimant=[deviceOne,deviceTwo][index],other=[deviceTwo,deviceOne][index],job=queued.data.job.id;
      assert.equal(claims[index].data.jobs[0].id,job);
      assert.equal((await request('PUT','/api/launcher/jobs/'+job,{extraHeaders:bridge(other),body:{status:'completed',lease_updated_at:claims[index].data.jobs[0].updated_at}})).status,409);
      assert.equal((await request('PUT','/api/launcher/jobs/'+job,{extraHeaders:bridge(claimant),body:{status:'completed',lease_updated_at:claims[index].data.jobs[0].updated_at}})).status,200);
      assert.equal((await testPool.query("select status,claimed_by_device from tool_jobs where id=$1",[otherKind])).rows[0].status,'queued');
    }finally{await testPool.query("delete from tool_jobs where id=$1",[otherKind]);}
    // The opt-in Cut Studio atomic-save endpoint commits project + all timeline
    // clip revisions together; stale/broken requests must change neither.
    const atomicCut = await request('POST', '/api/creator/cut-studio/projects', {
      cookie: psCookie, body: { title: 'Atomic Cut CI', notes: 'original' }
    });
    assert.equal(atomicCut.status, 201);
    const atomicCutId = atomicCut.data.project.id;
    const cutUrl = '/api/creator/cut-studio/projects/' + atomicCutId;
    const saveUrl = cutUrl + '/save';
    assert.equal((await request('PUT', saveUrl, {
      body: { project: { title: 'Unauthenticated' }, clips: [] }
    })).status, 401, 'Anonymous callers cannot alter Cut Studio projects');
    assert.equal((await request('PUT', '/api/creator/cut-studio/projects/not-a-uuid/save', {
      cookie: psCookie, body: {}
    })).status, 404, 'Malformed Cut IDs return not-found');
    assert.equal((await request('PUT', saveUrl, {
      cookie: psCookie, body: null
    })).status, 400, 'Malformed combined save is rejected');
    const legacyClip = await request('POST', cutUrl + '/clips', {
      cookie: psCookie, body: { label: 'Intro', in_ms: 0, out_ms: 1500 }
    });
    assert.equal(legacyClip.status, 201);
    const cutOpened = await request('GET', cutUrl, { cookie: psCookie });
    assert.equal(cutOpened.status, 200);
    assert.equal(cutOpened.data.project.version, 2,
      'Legacy clip changes must advance project revisions for the atomic endpoint');
    const firstClip = cutOpened.data.project.data.clips[0];
    assert.equal(firstClip.id, legacyClip.data.clip.id);
    const cutSnapshot = {
      project: {
        title: 'Atomically saved cut', notes: 'new project note',
        expected_version: cutOpened.data.project.version,
        base_updated_at: cutOpened.data.project.updated_at
      },
      clips: [{ id: firstClip.id, base_updated_at: firstClip.updated_at,
        in_ms: 0, out_ms: 1550, caption: 'New timeline caption' }]
    };
    assert.equal((await request('PUT', saveUrl, {
      cookie: otherCookie, body: cutSnapshot
    })).status, 404, 'Foreign Creator cannot save another account timeline');
    assert.equal((await request('PUT', saveUrl, {
      cookie: psCookie, body: {
        ...cutSnapshot, project: { ...cutSnapshot.project, expected_version: 1 }
      }
    })).status, 409, 'Stale project version cannot commit a timeline');
    assert.equal((await request('PUT', saveUrl, {
      cookie: psCookie, body: {
        ...cutSnapshot, clips: [{ ...cutSnapshot.clips[0], in_ms: 1600, out_ms: 1500 }]
      }
    })).status, 400, 'Invalid clip ranges must reject the entire save');
    assert.equal((await request('PUT', saveUrl, {
      cookie: psCookie, body: { ...cutSnapshot, clips: [] }
    })).status, 409, 'A partial clip list cannot silently delete existing timeline clips');
    assert.equal((await request('PUT', saveUrl, {
      cookie: psCookie, body: {
        ...cutSnapshot, project: { ...cutSnapshot.project, notes: 'x'.repeat(600000) }
      }
    })).status, 413, 'Cut project JSONB payload must be bounded');
    const beforeAtomic = (await request('GET', cutUrl, { cookie: psCookie })).data.project;
    assert.equal(beforeAtomic.name, 'Atomic Cut CI',
      'Rejected saves must not modify project title');
    assert.equal(beforeAtomic.data.clips[0].out_ms, 1500,
      'Rejected saves must not modify clips');
    const atomicallySaved = await request('PUT', saveUrl, {
      cookie: psCookie, body: cutSnapshot
    });
    assert.equal(atomicallySaved.status, 200, 'Valid Cut Studio atomic save must succeed');
    assert.equal(atomicallySaved.data.project.version, 3);
    assert.equal(atomicallySaved.data.clips[0].caption, 'New timeline caption');
    const afterAtomic = (await request('GET', cutUrl, { cookie: psCookie })).data.project;
    assert.equal(afterAtomic.name, 'Atomically saved cut');
    assert.equal(afterAtomic.data.clips[0].out_ms, 1550);
    assert.equal(afterAtomic.version, 3);
    assert.equal((await request('PUT', saveUrl, {
      cookie: psCookie, body: cutSnapshot
    })).status, 409, 'Replayed atomic snapshot must not overwrite a new revision');
    const raceSnapshot = {
      project: {
        title: 'Race candidate', expected_version: afterAtomic.version,
        base_updated_at: afterAtomic.updated_at
      },
      clips: [{
        id: afterAtomic.data.clips[0].id,
        base_updated_at: afterAtomic.data.clips[0].updated_at,
        in_ms: 0, out_ms: 1650
      }]
    };
    const racingSaves = await Promise.all(['Race Alpha', 'Race Beta'].map(title =>
      request('PUT', saveUrl, {
        cookie: psCookie,
        body: { ...raceSnapshot, project: { ...raceSnapshot.project, title } }
      })
    ));
    assert.deepEqual(racingSaves.map(x => x.status).sort((a, b) => a - b), [200, 409],
      'Only one simultaneous atomic Cut Studio save may commit');
    const afterRace = (await request('GET', cutUrl, { cookie: psCookie })).data.project;
    assert.equal(afterRace.version, 4);
    const legacyEdit = await request('PUT', cutUrl + '/clips/' + firstClip.id, {
      cookie: psCookie, body: { caption: 'Legacy clip revision' }
    });
    assert.equal(legacyEdit.status, 200);
    const afterLegacy = (await request('GET', cutUrl, { cookie: psCookie })).data.project;
    assert.equal(afterLegacy.version, 5,
      'A legacy clip edit must also invalidate stale atomic-save revisions');
    assert.equal((await request('PUT', saveUrl, {
      cookie: psCookie, body: raceSnapshot
    })).status, 409, 'Atomic endpoint must not overwrite an intervening legacy clip edit');
    // Cut Studio browser contract: full editor metadata, clip rows and exact
    // PostgreSQL versions are visible and kept in sync across structural edits.
    const editorLoaded = await request('GET', cutUrl, { cookie: psCookie });
    assert.equal(editorLoaded.status, 200);
    assert.equal(editorLoaded.data.project.version, 5);
    assert.equal(editorLoaded.data.project.notes, 'new project note',
      'Editor needs its project metadata at the top level');
    assert.equal(editorLoaded.data.clips.length, 1,
      'Editor must receive clips as a top-level response array');
    assert.equal((await request('POST', cutUrl + '/clips', {
      cookie: psCookie, body: {
        label: 'Stale UI create', in_ms: 0, out_ms: 1000,
        base_updated_at: afterAtomic.updated_at
      }
    })).status, 409, 'Stale browser revisions must not create a clip');
    assert.equal((await request('POST', cutUrl + '/clips', {
      cookie: psCookie, body: {
        label: 'Invalid clip range', in_ms: 1600, out_ms: 1400
      }
    })).status, 400, 'Invalid browser clip range must be rejected');
    const secondCutClip = await request('POST', cutUrl + '/clips', {
      cookie: psCookie, body: {
        label: 'Outro', id: firstClip.id, updated_at: '1970-01-01T00:00:00Z',
        base_updated_at: editorLoaded.data.project.updated_at,
        in_ms: 0, out_ms: 3000
      }
    });
    assert.equal(secondCutClip.status, 201,
      'Adding another valid clip must succeed: ' + JSON.stringify(secondCutClip.data));
    assert.notEqual(secondCutClip.data.clip.id, firstClip.id,
      'Client cannot spoof a clip UUID or duplicate a clip');
    assert.notEqual(secondCutClip.data.clip.updated_at, '1970-01-01T00:00:00Z',
      'Clip revision must be server-generated');
    assert.equal(secondCutClip.data.project_version, 6);
    const twoClips = (await request('GET', cutUrl, { cookie: psCookie })).data;
    assert.equal(twoClips.project.version, secondCutClip.data.project_version);
    assert.equal(Date.parse(twoClips.project.updated_at),
      Date.parse(secondCutClip.data.project_updated_at),
      'Client must receive the real database update timestamp');
    assert.equal(twoClips.clips.length, 2);
    assert.equal((await request('PUT', cutUrl + '/clips/order', {
      cookie: psCookie, body: { clip_ids: [firstClip.id, firstClip.id] }
    })).status, 400, 'Duplicate ordering IDs cannot delete a clip');
    assert.equal((await request('PUT', cutUrl + '/clips/order', {
      cookie: psCookie, body: {
        clip_ids: twoClips.clips.map(x => x.id),
        base_updated_at: editorLoaded.data.project.updated_at
      }
    })).status, 409, 'Stale reorder requests must not overwrite the timeline');
    const reorderClipIds = twoClips.clips.map(x => x.id).reverse();
    const reorderedCut = await request('PUT', cutUrl + '/clips/order', {
      cookie: psCookie, body: {
        clip_ids: reorderClipIds,
        base_updated_at: twoClips.project.updated_at
      }
    });
    assert.equal(reorderedCut.status, 200);
    assert.equal(reorderedCut.data.project_version, 7);
    assert.deepEqual(reorderedCut.data.clips.map(x => x.id), reorderClipIds);
    const afterOrder = (await request('GET', cutUrl, { cookie: psCookie })).data;
    assert.equal(afterOrder.project.version, 7);
    const selectedClip = afterOrder.clips[0];
    assert.equal((await request('PUT', cutUrl + '/clips/' + selectedClip.id, {
      cookie: psCookie, body: {
        project_base_updated_at: afterOrder.project.updated_at,
        clip_base_updated_at: selectedClip.updated_at,
        in_ms: 4000, out_ms: 3000
      }
    })).status, 400);
    const updatedCutClip = await request('PUT', cutUrl + '/clips/' + selectedClip.id, {
      cookie: psCookie, body: {
        project_base_updated_at: afterOrder.project.updated_at,
        clip_base_updated_at: selectedClip.updated_at,
        caption: 'Reviewed new caption'
      }
    });
    assert.equal(updatedCutClip.status, 200);
    assert.equal(updatedCutClip.data.project_version, 8);
    assert.equal(updatedCutClip.data.clip.caption, 'Reviewed new caption');
    const afterClipUpdate = (await request('GET', cutUrl, { cookie: psCookie })).data;
    assert.equal((await request('DELETE', cutUrl + '/clips/' + selectedClip.id, {
      cookie: psCookie, body: {
        project_base_updated_at: afterClipUpdate.project.updated_at,
        clip_base_updated_at: selectedClip.updated_at
      }
    })).status, 409, 'Deleting an edited clip needs its latest clip revision');
    const deletedCutClip = await request('DELETE', cutUrl + '/clips/' + selectedClip.id, {
      cookie: psCookie, body: {
        project_base_updated_at: afterClipUpdate.project.updated_at,
        clip_base_updated_at: updatedCutClip.data.clip.updated_at
      }
    });
    assert.equal(deletedCutClip.status, 200);
    assert.equal(deletedCutClip.data.project_version, 9);
    const afterDelete = (await request('GET', cutUrl, { cookie: psCookie })).data;
    assert.equal(afterDelete.clips.length, 1);
    assert.equal(afterDelete.project.version, 9);
    const concurrentCutAdds = await Promise.all(['Parallel A', 'Parallel B'].map(label =>
      request('POST', cutUrl + '/clips', {
        cookie: psCookie,
        body: { label, in_ms: 0, out_ms: 1000,
          base_updated_at: afterDelete.project.updated_at }
      })
    ));
    assert.deepEqual(concurrentCutAdds.map(x => x.status).sort((a, b) => a - b),
      [201, 409], 'Parallel clip creates cannot both overwrite the same project revision');
    const afterAdds = (await request('GET', cutUrl, { cookie: psCookie })).data;
    assert.equal(afterAdds.clips.length, 2);
    assert.equal(afterAdds.project.version, 10);
    // Project settings use the dedicated API; they must never drop timeline
    // clips or bypass the same revision guard through generic CRUD.
    assert.equal((await request('POST', '/api/creator/projects', {
      cookie: psCookie, body: { kind: 'cut', name: 'Generic bypass', data: {} }
    })).status, 409, 'Cut projects cannot be created through generic project APIs');
    assert.equal((await request('PATCH', '/api/creator/projects/' + atomicCutId, {
      cookie: psCookie, body: { data: { clips: [] }, expected_version: afterAdds.project.version }
    })).status, 409, 'Generic updates cannot silently remove existing cut clips');
    assert.equal((await request('DELETE', '/api/creator/projects/' + atomicCutId, {
      cookie: psCookie, body: { expected_version: afterAdds.project.version }
    })).status, 409, 'Generic delete cannot bypass Cut revision checks');
    assert.equal((await request('PUT', cutUrl, {
      cookie: psCookie,
      body: { title: 'No clips allowed', base_updated_at: afterAdds.project.updated_at,
        clips: [] }
    })).status, 409, 'Project settings updates must not accept a replacement clip list');
    assert.equal((await request('PUT', cutUrl, {
      cookie: otherCookie,
      body: { title: 'Foreign settings', base_updated_at: afterAdds.project.updated_at }
    })).status, 404, 'Foreign creator cannot update settings');
    const settingsSave = await request('PUT', cutUrl, {
      cookie: psCookie, body: {
        title: 'Cut UI settings saved', notes: 'settings-only edit',
        base_updated_at: afterAdds.project.updated_at,
        expected_version: afterAdds.project.version
      }
    });
    assert.equal(settingsSave.status, 200,
      'Dedicated settings save failed: ' + JSON.stringify(settingsSave.data));
    assert.equal(settingsSave.data.project.version, 11);
    const afterSettings = (await request('GET', cutUrl, { cookie: psCookie })).data;
    assert.equal(afterSettings.project.name, 'Cut UI settings saved');
    assert.equal(afterSettings.project.notes, 'settings-only edit');
    assert.equal(afterSettings.clips.length, 2,
      'Saving settings must preserve all existing timeline clips');
    assert.equal((await request('PUT', cutUrl, {
      cookie: psCookie,
      body: { title: 'Stale settings', base_updated_at: afterAdds.project.updated_at }
    })).status, 409, 'Stale project settings must not overwrite recent timeline work');
    assert.equal((await request('DELETE', cutUrl, {
      cookie: psCookie, body: { base_updated_at: afterAdds.project.updated_at }
    })).status, 409, 'Stale archive must not delete a newly edited Cut project');
    assert.equal((await request('DELETE', cutUrl, {
      cookie: psCookie, body: { base_updated_at: afterSettings.project.updated_at,
        expected_version: afterSettings.project.version }
    })).status, 200, 'Project owner can archive after confirming current revision');
    assert.equal((await request('GET', cutUrl, { cookie: psCookie })).status, 404,
      'Archived Cut project must disappear from owner access');




    assert.equal((await request('POST', '/api/launcher/playstation/sync', {
      body: { games: [] }
    })).status, 401, 'Unauthenticated device must not synchronize');
    assert.equal((await request('POST', '/api/launcher/playstation/sync', {
      extraHeaders: bridge('bad-device-id'), body: { games: [] }
    })).status, 401, 'Malformed device IDs must fail closed before PostgreSQL');
    assert.equal((await request('POST', '/api/launcher/playstation/sync', {
      extraHeaders: bridge(deviceOne), body: { games: [{
        title: 'Invalid calendar entry', last_played_at: '2026-02-30T12:00:00Z'
      }] }
    })).status, 400, 'Invalid calendar dates must be rejected');
    assert.equal((await request('POST', '/api/launcher/playstation/sync', {
      extraHeaders: bridge(deviceOne), body: { videos: [{
        title: 'Private host', url: 'https://localhost./secret'
      }] }
    })).status, 400, 'Trailing-dot internal URLs must be rejected');
    assert.equal((await request('GET', '/api/creator/playstation', { cookie: psCookie })).data.connected,
      false, 'Rejected imports cannot mark a previously unused profile connected');
    const videoUrl = 'https://videos.example.com/highlight/one';
    const firstPayload = {
      profile: { platform: 'PS5', display_name: 'CI Player' },
      games: [{ title: 'Racing', platform: 'PS5',
        cover_url: 'https://cdn.example.com/cover.jpg',
        last_played_at: '2026-11-12T19:00:00Z', in_catalog: true }],
      videos: [{ title: 'First Highlight', url: videoUrl }]
    };
    const firstSync = await request('POST', '/api/launcher/playstation/sync', {
      extraHeaders: bridge(deviceOne), body: firstPayload
    });
    assert.equal(firstSync.status, 200, 'Valid sync failed: ' + JSON.stringify(firstSync.data));
    assert.equal(firstSync.data.account_id, undefined,
      'Sync response must not disclose the paired account ID');
    const firstState = (await request('GET', '/api/creator/playstation', {
      cookie: psCookie
    })).data;
    assert.equal(firstState.connected, true);
    assert.equal(firstState.online, true,
      'A just-synced active launcher should be presented as online');
    assert.equal(firstState.sync_state, 'current',
      'Recently synced PlayStation data must be reported current');
    assert.equal(firstState.active_game, null,
      'Previously recorded game history cannot prove a live game');
    assert.equal(firstState.game_catalog.length, 1);
    assert.equal(firstState.videos.length, 1);
    const initialVideoId = firstState.videos[0].id;
    const replaySync = await request('POST', '/api/launcher/playstation/sync', {
      extraHeaders: bridge(deviceOne), body: firstPayload
    });
    assert.equal(replaySync.status, 200);
    const replayState = (await request('GET', '/api/creator/playstation', {
      cookie: psCookie
    })).data;
    assert.equal(replayState.game_catalog.length, 1,
      'Repeated games must use the existing unique catalog row');
    assert.equal(replayState.videos.length, 1,
      'Repeated video URLs must not duplicate rows');
    assert.equal(replayState.videos[0].id, initialVideoId,
      'Repeated video updates must preserve existing IDs');
    assert.equal((await request('POST', '/api/launcher/playstation/sync', {
      extraHeaders: bridge(deviceOne),
      body: { games: [{ title: 'Never committed', platform: 'PS5' }],
        videos: [{ title: 'Rejected', url: 'http://127.0.0.1/private' }] }
    })).status, 400, 'One invalid video must invalidate the entire sync payload');
    assert.equal((await request('GET', '/api/creator/playstation', {
      cookie: psCookie
    })).data.game_catalog.length, 1,
    'Invalid batch must not create partial game rows');
    const concurrent = await Promise.all([deviceOne, deviceTwo].map(id =>
      request('POST', '/api/launcher/playstation/sync', {
        extraHeaders: bridge(id), body: {
          videos: [{ title: 'Updated Highlight', url: videoUrl }]
        }
      })
    ));
    assert.deepEqual(concurrent.map(x => x.status), [200, 200],
      'Two active devices of the same creator must serialize safely');
    const parallelState = (await request('GET', '/api/creator/playstation', {
      cookie: psCookie
    })).data;
    assert.equal(parallelState.videos.length, 1);
    assert.equal(parallelState.videos[0].id, initialVideoId);
    assert.equal(parallelState.videos[0].title, 'Updated Highlight');
    assert.equal((await request('POST', '/api/launcher/playstation/sync', {
      extraHeaders: bridge(deviceOne), body: { videos: [] }
    })).status, 200);
    assert.equal((await request('GET', '/api/creator/playstation', {
      cookie: psCookie
    })).data.videos.length, 1,
    'Empty video sync must not silently delete historical data in this release');
    const foreignState = (await request('GET', '/api/creator/playstation', {
      cookie: otherCookie
    })).data;
    assert.equal(foreignState.connected, false,
      'Creator B must not see creator A PlayStation profile');
    assert.deepEqual(foreignState.videos, []);
    assert.equal((await request('POST', '/api/launcher/playstation/sync', {
      extraHeaders: bridge(foreignDevice),
      body: { games: [{ title: 'Private B Game', platform: 'PC' }] }
    })).status, 200);
    assert.equal((await request('GET', '/api/creator/playstation', {
      cookie: psCookie
    })).data.game_catalog.some(game => game.title === 'Private B Game'), false,
    'A paired launcher may write only to its own creator account');
    // Revocation must handle both a queued claim and a currently processing
    // export without allowing either job to remain bound to the revoked device.
    const revokeClaimed = await request('POST', exportPathA, {
      cookie: psCookie, body: { format: 'mp4' }
    });
    assert.equal(revokeClaimed.status, 202);
    const revokeClaimedId = revokeClaimed.data.job.id;
    const claimedBeforeRevoke = await request('GET', '/api/launcher/jobs', {
      extraHeaders: bridge(deviceOne)
    });
    assert.equal(claimedBeforeRevoke.status, 200);
    assert.equal(claimedBeforeRevoke.data.jobs.some(job => job.id === revokeClaimedId), true,
      'The first revoke fixture must be claimed by device one');

    const revokeProcessing = await request('POST', exportPathA, {
      cookie: psCookie, body: { format: 'mp4' }
    });
    assert.equal(revokeProcessing.status, 202);
    const revokeProcessingId = revokeProcessing.data.job.id;
    const processingBeforeRevoke = await request('GET', '/api/launcher/jobs', {
      extraHeaders: bridge(deviceOne)
    });
    assert.equal(processingBeforeRevoke.status, 200);
    assert.equal(processingBeforeRevoke.data.jobs.some(job => job.id === revokeProcessingId), true,
      'The second revoke fixture must be claimed by device one');
    const revokeProcessingLease = processingBeforeRevoke.data.jobs.find(job => job.id === revokeProcessingId).updated_at;
    assert.equal((await request('PUT', '/api/launcher/jobs/' + revokeProcessingId, {
      extraHeaders: bridge(deviceOne), body: { status: 'processing', lease_updated_at: revokeProcessingLease }
    })).status, 200);

    assert.equal((await request('DELETE', '/api/creator/launcher/devices/' + deviceOne, {
      cookie: psCookie
    })).status, 200);
    const revokedJobs = (await testPool.query(
      "select id,status,claimed_by_device,error from tool_jobs where id = any($1::uuid[])",
      [[revokeClaimedId, revokeProcessingId]]
    )).rows;
    const revokedClaimedRow = revokedJobs.find(row => row.id === revokeClaimedId);
    const revokedProcessingRow = revokedJobs.find(row => row.id === revokeProcessingId);
    assert.equal(revokedClaimedRow.status, 'queued',
      'A claimed job must return to the queue after device revocation');
    assert.equal(revokedClaimedRow.claimed_by_device, null);
    assert.equal(revokedProcessingRow.status, 'failed',
      'A processing job must fail closed after device revocation');
    assert.equal(revokedProcessingRow.claimed_by_device, null);
    assert.match(revokedProcessingRow.error || '', /revoked/i);
    const revokedHeartbeat = await request('POST', '/api/launcher/heartbeat', {
      extraHeaders: bridge(deviceOne), body: {}
    });
    assert.equal(revokedHeartbeat.status, 403);
    assert.equal(revokedHeartbeat.data.error, 'DEVICE_REVOKED');
    assert.equal((await request('POST', '/api/launcher/playstation/sync', {
      extraHeaders: bridge(deviceOne), body: { games: [] }
    })).status, 403, 'Revoked devices must not sync');
    assert.equal((await request('GET', '/api/launcher/jobs', {
      extraHeaders: bridge(deviceOne)
    })).status, 403, 'Revoked launcher must not claim export jobs');
    assert.equal((await request('PUT', '/api/launcher/jobs/' + claimedA, {
      extraHeaders: bridge(deviceOne), body: { status: 'failed' }
    })).status, 403, 'Revoked launcher must not submit any export status updates');
    assert.equal((await request('POST', '/api/launcher/playstation/sync', {
      extraHeaders: bridge(deviceTwo), body: { profile: { display_name: 'Still connected' } }
    })).status, 200, 'A separate active paired device may continue syncing');
    const currentPs = (await request('GET', '/api/creator/playstation', {
      cookie: psCookie
    })).data;
    assert.equal(currentPs.sync_state, 'current');
    assert.equal(currentPs.online, true);
    // These mutations target only the locally disposable CI database.
    // Historical account activity must never be misrepresented as live status.
    await testPool.query(
      "update launcher_devices set last_seen_at=now()-interval '5 minutes' where id=$1",
      [deviceTwo]
    );
    const offlinePs = (await request('GET', '/api/creator/playstation', {
      cookie: psCookie
    })).data;
    assert.equal(offlinePs.sync_state, 'offline');
    assert.equal(offlinePs.online, false);
    assert.equal(offlinePs.active_game, null);
    assert.equal(offlinePs.game_catalog.length, 1,
      'Going offline preserves historical games');
    await testPool.query(
      "update launcher_devices set last_seen_at=now() where id=$1",
      [deviceTwo]
    );
    await testPool.query(
      "update creator_playstation_profiles set updated_at=now()-interval '15 minutes' where account_id=$1",
      [created.data.account.id]
    );
    const stalePs = (await request('GET', '/api/creator/playstation', {
      cookie: psCookie
    })).data;
    assert.equal(stalePs.sync_state, 'stale');
    assert.equal(stalePs.launcher_online, true);
    assert.equal(stalePs.online, false);
    assert.equal(stalePs.last_synced_at !== null, true);
    assert.equal(stalePs.active_game, null);

  } finally {
    await testPool.end();
  }
  console.log('PostgreSQL E2E passed: registration, duplicate rejection, password check, account isolation, scene/widget ownership, creator CRUD, logout and admin denial.');
} finally {
  server.kill('SIGTERM');
  await delay(300);
  if (server.exitCode === null) server.kill('SIGKILL');
}
