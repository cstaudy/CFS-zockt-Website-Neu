import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const dirs = ['pages', 'widgets', 'games', 'auth'];
const pages = ['index.html'];
for (const dir of dirs) {
  for (const name of await readdir(join(root, dir))) {
    if (name.endsWith('.html')) pages.push(`${dir}/${name}`);
  }
}
pages.sort();

function auditHtml(html) {
  // Page-level static checks; runtime-generated DOM remains a separate browser test.
  // Ignore comments so snippets in historical notes do not create false positives.
  const source = html.replace(/<!--[\s\S]*?-->/g, '');
  const ids = [...source.matchAll(/\bid\s*=\s*["']([^"']+)["']/gi)].map(m => m[1]);
  const anchors = [...source.matchAll(/\bhref\s*=\s*["']#([^"']+)["']/gi)].map(m => m[1]);
  const unique = new Set();
  const duplicates = new Set();
  for (const id of ids) {
    if (unique.has(id)) duplicates.add(id);
    unique.add(id);
  }
  const missing = new Set(anchors.filter(anchor => !unique.has(anchor)));
  return { duplicates: [...duplicates], missing: [...missing], idCount: ids.length, anchorCount: anchors.length };
}

function parseLocalReference(raw, page) {
  const value = String(raw || '').trim();
  if (!value || value.startsWith('#')) return null;
  let url;
  try {
    url = new URL(value, `https://cfs-zockt.local/${page}`);
  } catch {
    return null;
  }
  if (url.origin !== 'https://cfs-zockt.local') return null;
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return { invalid: true, raw: value };
  }
  const target = posix.normalize(pathname.startsWith('/')
    ? pathname.slice(1)
    : posix.join(posix.dirname(page), pathname));
  if (!target || target === '..' || target.startsWith('../')) return { invalid: true, raw: value };
  return {
    path: target === '.' ? 'index.html' : target,
    hash: url.hash ? decodeURIComponent(url.hash.slice(1)) : ''
  };
}

function localFile(reference) {
  if (!reference?.path) return null;
  const file = join(root, ...reference.path.split('/'));
  return file.startsWith(root) ? file : null;
}

function extractAttributeReferences(source, pattern) {
  return [...source.matchAll(pattern)].map(match => match[1]);
}

assert.deepEqual(auditHtml('<div id="one"></div><span id="one"></span>').duplicates, ['one']);
assert.deepEqual(auditHtml('<a href="#missing">Test</a>').missing, ['missing']);
assert.deepEqual(auditHtml('<a href="#valid">Test</a><section id="valid"></section>').missing, []);
assert.deepEqual(auditHtml('<!-- <p id="old"></p> --><p id="old"></p>').duplicates, []);
assert.deepEqual(parseLocalReference('/pages/account.html?tab=security#security', 'index.html'), {
  path: 'pages/account.html',
  hash: 'security'
});
assert.deepEqual(parseLocalReference('../assets/site.css?v=2', 'pages/account.html'), {
  path: 'assets/site.css',
  hash: ''
});
assert.equal(parseLocalReference('https://example.test/assets/site.css', 'index.html'), null);

const problems = [];
let totalIds = 0;
let totalAnchors = 0;
let totalCrossPageLinks = 0;
let totalLocalResources = 0;
for (const page of pages) {
  const html = await readFile(join(root, page), 'utf8');
  const { duplicates, missing, idCount, anchorCount } = auditHtml(html);
  totalIds += idCount;
  totalAnchors += anchorCount;
  for (const id of duplicates) problems.push(`${page}: duplicate HTML ID #${id}`);
  for (const id of missing) problems.push(`${page}: broken same-page anchor #${id}`);

  const source = html.replace(/<!--[\s\S]*?-->/g, '');
  const pageLinks = extractAttributeReferences(source, /<a\b[^>]*\bhref\s*=\s*["']([^"']+)["']/gi);
  const resources = extractAttributeReferences(source, /<(?:link|script|img|source|video|audio)\b[^>]*\b(?:href|src|poster)\s*=\s*["']([^"']+)["']/gi);
  for (const raw of pageLinks) {
    const reference = parseLocalReference(raw, page);
    if (!reference || (!reference.path.endsWith('.html') && reference.path !== 'index.html')) continue;
    totalCrossPageLinks++;
    const file = localFile(reference);
    if (!file || !existsSync(file)) {
      problems.push(`${page}: missing local page ${raw}`);
      continue;
    }
    if (reference.hash) {
      const targetHtml = await readFile(file, 'utf8');
      const targetIds = new Set([...targetHtml.replace(/<!--[\s\S]*?-->/g, '').matchAll(/\bid\s*=\s*["']([^"']+)["']/gi)].map(match => match[1]));
      if (!targetIds.has(reference.hash)) problems.push(`${page}: broken cross-page anchor ${raw}`);
    }
  }
  for (const raw of resources) {
    const reference = parseLocalReference(raw, page);
    if (!reference) continue;
    totalLocalResources++;
    const file = localFile(reference);
    if (!file || !existsSync(file)) problems.push(`${page}: missing local resource ${raw}`);
  }
}
assert(pages.length >= 50, `Unexpectedly few HTML pages: ${pages.length}`);
assert.equal(problems.length, 0, `HTML identity/anchor validation failed:\n${problems.join('\n')}`);
console.log(`HTML integrity: ${pages.length} pages, ${totalIds} IDs, ${totalAnchors} local anchors, ${totalCrossPageLinks} local page links and ${totalLocalResources} local resources checked; dynamic runtime content remains a separate browser test.`);
