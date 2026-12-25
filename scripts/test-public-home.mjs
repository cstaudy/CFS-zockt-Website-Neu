import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const root = new URL('../', import.meta.url);
const html = await readFile(new URL('index.html', root), 'utf8');
const script = await readFile(new URL('assets/js/cfs-home-tiktok.js', root), 'utf8');
const helpScript = await readFile(new URL('assets/js/cfs-help-v6.js', root), 'utf8');
const guideScript = await readFile(new URL('assets/js/cfs-guide-v5.js', root), 'utf8');
const optimizedMark = await stat(new URL('assets/img/brand/cfs-zockt-mark-clean-540.webp', root));
assert.match(script, /VIDEO_REQUEST_TIMEOUT_MS = 5000/, 'TikTok homepage request must have a bounded timeout');

const mainNav = html.match(/<nav\b[^>]*id="r104MainNav"[^>]*>[\s\S]*?<\/nav>/)?.[0];
assert(mainNav, 'Main navigation must exist');
assert.match(mainNav, /href="https:\/\/www\.tiktok\.com\/@cfs_zockt"/, 'TikTok profile must be reachable in main navigation');
assert.match(mainNav, /<details class="r104-nav-group">[\s\S]*?<summary>Kanäle<\/summary>[\s\S]*?href="\/pages\/youtube\.html"[\s\S]*?href="\/pages\/instagram\.html"[\s\S]*?href="https:\/\/www\.tiktok\.com\/@cfs_zockt"/, 'Social and platform destinations must be grouped under the clear Kanäle navigation item');
assert.match(html, /class="r104-discord" href="\/pages\/social\.html#discord-community"/, 'Discord community must be reachable from header');
const socialPage = await readFile(new URL('pages/social.html', root), 'utf8');
assert.match(socialPage, /id="discord-community"/, 'Discord header link must resolve to the community section');
assert.match(socialPage, /<a\b[^>]*data-discord-invite/, 'Community section must expose the configured invite action');
assert.doesNotMatch(html, /https:\/\/discord\.gg\/3bfAkcJTp/, 'Retired hardcoded invite must not be used on home');
const creatorSuite = await readFile(new URL('pages/creator-suite.html', root), 'utf8');
assert.match(creatorSuite, /<title>CFS_Zockt Creator Suite \| cfs_zockt<\/title>/, 'Public product page must identify the exact TikTok app name');
assert.match(creatorSuite, /geschlossenen Beta; Zugang gibt es nach Freischaltung/i, 'Public product page must not imply open availability');
const tikTokPage = await readFile(new URL('pages/tiktok.html', root), 'utf8');
for (const scope of ['user.info.basic', 'user.info.profile', 'user.info.stats', 'video.list']) {
  assert.ok(tikTokPage.includes(`<code>${scope}</code>`), `TikTok UI must explain the requested ${scope} permission`);
}
assert.match(tikTokPage, /veröffentlicht keine Inhalte und liefert keinen allgemeinen LIVE-Status/i, 'TikTok UI must explain the read-only boundary');
assert.match(html, /href="https:\/\/www\.twitch\.tv\/cfs_zockt"/, 'Twitch channel must be linked');
assert.match(html, /id="refTikTokVideos"/, 'Video grid is required');
assert.match(html, /id="liveStatusBadge"/, 'Live-status panel is required');
assert.match(html, /<link\s+rel="preload"\s+as="image"\s+href="\/assets\/img\/brand\/cfs-site-background-r110\.webp"\s+fetchpriority="high"\s*\/?\s*>/, 'Visible hero background must be discoverable before CSS evaluation');
assert.match(helpScript, /const MARK = "\/assets\/img\/brand\/cfs-zockt-mark-clean-540\.webp";/, 'Help mark must use the approved optimized WebP delivery asset');
assert.match(guideScript, /const MARK = "\/assets\/img\/brand\/cfs-zockt-mark-clean-540\.webp";/, 'Guide mark must use the approved optimized WebP delivery asset');
assert(optimizedMark.size < 200_000, `Optimized public mark must remain below 200 KB (got ${optimizedMark.size})`);
assert.doesNotMatch(helpScript, /cfs-zockt-mark-clean\.png/, 'Help must not reintroduce the large PNG mark');
assert.doesNotMatch(guideScript, /cfs-zockt-mark-clean\.png/, 'Guide must not reintroduce the large PNG mark');

const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
assert.equal(new Set(ids).size, ids.length, 'Duplicate HTML IDs break UI controls');
const anchors = [...html.matchAll(/href="#([^"]+)"/g)].map(match => match[1]);
assert.deepEqual([...new Set(anchors.filter(anchor => !ids.includes(anchor)))], [], 'All homepage anchors must have targets');

async function renderVideos(response, options = {}) {
  const { fail = false, timeout = false } = options === true ? { fail: true } : options;
  const box = { innerHTML: '' };
  const document = {
    readyState: 'complete',
    getElementById: id => id === 'refTikTokVideos' ? box : null
  };
  const fetch = async (path, options) => {
    assert.equal(path, '/api/public/tiktok/videos');
    assert.equal(options.cache, 'no-store');
    assert(options.signal, 'TikTok request must be abortable');
    if (fail) throw new Error('offline');
    if (timeout) return new Promise((resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(new Error('timeout')), { once: true });
    });
    return { ok: true, json: async () => response };
  };
  runInNewContext(script, {
    document, fetch, URL, Set, console, AbortController,
    setTimeout: (callback) => setTimeout(callback, 0),
    clearTimeout
  });
  await new Promise(resolve => setImmediate(resolve));
  await new Promise(resolve => setTimeout(resolve, 10));
  return box.innerHTML;
}

const firstUrl = 'https://www.tiktok.com/@cfs_zockt/video/1234567';
const secondUrl = 'https://www.tiktok.com/@cfs_zockt/video/2345678';
const videos = [
  { id: '1', url: firstUrl, title: 'Clips & <Scripts>', thumbnail_url: 'https://p16-sign.tiktokcdn.com/cover.jpg' },
  { id: '1', url: firstUrl, title: 'Duplikat' },
  { id: '2', url: secondUrl, title: 'Echter zweiter Clip' },
  { id: '3', url: 'javascript:alert(1)', title: 'Unsicherer Link' },
  { id: '4', url: 'https://www.tiktok.com.evil.invalid/@cfs_zockt/video/123', title: 'Falsche Domain' },
  { id: '5', url: 'https://www.tiktok.com/@cfs_zockt/video/3456789', thumbnail_url: 'javascript:alert(1)', title: 'Ohne Thumbnail' }
];
const rendered = await renderVideos({ videos });
assert.equal((rendered.match(/class="ref-video-card"/g) || []).length, 3, 'Only unique real TikTok videos should render');
assert(rendered.includes('Clips &amp; &lt;Scripts&gt;'), 'Video title must be HTML escaped');
assert(!rendered.includes('javascript:'), 'Unsafe URL must never render');
assert(!rendered.includes('Duplikat'), 'Duplicate videos must not render');
assert(!rendered.includes('cfs-original-design-previews'), 'Design previews must not masquerade as videos');
const unavailable = await renderVideos({ videos: [] });
assert.match(unavailable, /keine bestätigten Videos verfügbar/i, 'Empty videos must be clearly identified');
assert.match(unavailable, /https:\/\/www\.tiktok\.com\/@cfs_zockt/, 'Empty state must offer real TikTok profile');
assert(!unavailable.includes('<img'), 'Empty state must not display fake thumbnails');
assert.match(await renderVideos(null, true), /keine bestätigten Videos verfügbar/i, 'Network failure must have honest fallback');

assert.match(await renderVideos(null, { timeout: true }), /Videos verf/i, 'Timeout must have honest fallback');
console.log('Public home: unique IDs, valid anchors, Discord/TikTok/Twitch, authentic unique videos and honest fallbacks verified.');
