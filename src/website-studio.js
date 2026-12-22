import { getPool } from "./db.js";
import { requireAdminMutation } from "./admin-elevation.js";
import { requireAdmin } from "./projects.js";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_DOCUMENT_BYTES = 256 * 1024;
const pageStatuses = new Set(["draft", "published", "archived"]);
const safeComponents = new Set([
  "section", "container", "columns", "heading", "text", "image", "gallery",
  "video", "button", "card", "hero", "divider", "spacer", "notice", "faq",
  "social_links", "product_card", "product_grid", "community", "platform_stats",
  "stream_status", "creator_tool_link"
]);
const safeStyleKeys = new Set(["accent", "surface", "text", "muted", "radius", "align", "width"]);
const approvedExternalHosts = new Set(["twitch.tv", "www.twitch.tv", "youtube.com", "www.youtube.com", "tiktok.com", "www.tiktok.com", "instagram.com", "www.instagram.com", "discord.com", "www.discord.com", "facebook.com", "www.facebook.com"]);
const projectRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const existingWebsitePages = [
  { slug: "home", title: "Startseite", source_path: "index.html", route: "/", public: true },
  { slug: "account", title: "Account", source_path: "pages/account.html", route: "/pages/account.html", public: false },
  { slug: "admin", title: "Admin", source_path: "pages/admin.html", route: "/pages/admin.html", public: false },
  { slug: "creator-suite", title: "Creator Suite", source_path: "pages/creator-suite.html", route: "/pages/creator-suite.html", public: false },
  { slug: "dashboard", title: "Creator Dashboard", source_path: "pages/dashboard.html", route: "/pages/dashboard.html", public: false },
  { slug: "shop", title: "Creator Shop", source_path: "pages/shop.html", route: "/pages/shop.html", public: true },
  { slug: "merch", title: "Merch Shop", source_path: "pages/merch.html", route: "/pages/merch.html", public: true },
  { slug: "integrations", title: "Integrationen", source_path: "pages/integrations.html", route: "/pages/integrations.html", public: false },
  { slug: "support", title: "Support", source_path: "pages/support.html", route: "/pages/support.html", public: true }
];
const defaultDesign = Object.freeze({
  background: "/assets/img/brand/cfs-site-background-r110.webp",
  logo: "/assets/img/brand/cfs-zockt-mark-clean-lossless.webp",
  font_family: "Inter, system-ui, sans-serif",
  colors: { accent: "#18d7f0", surface: "#071a2a", text: "#f4fbff", muted: "#a7bfd2" },
  header: { title: "cfs_zockt", show_logo: "true" },
  footer: { text: "Gaming. Streams. Designs." }
});
const mediaPrefix = "/assets/uploads/";
function localMediaPath(value) {
  if (typeof value !== "string" || !value.startsWith("/")) return null;
  let pathname;
  try { pathname = decodeURIComponent(new URL(value, "http://website-studio.invalid").pathname); }
  catch {
    if (!value.startsWith(mediaPrefix)) return null;
  }
  if (!value.startsWith(mediaPrefix) && !pathname?.startsWith(mediaPrefix)) return null;
  const path = pathname?.slice(mediaPrefix.length);
  if (!pathname?.startsWith(mediaPrefix) || value !== pathname || !path ||
      !/^[a-zA-Z0-9._/-]+$/.test(path) || path.split("/").some(part => !part || part === "." || part === ".." || part.startsWith("."))) {
    throw Object.assign(new Error("INVALID_WEBSITE_MEDIA_REFERENCE"), { code: "INVALID_WEBSITE_MEDIA_REFERENCE" });
  }
  return path;
}
const safeUrl = value => {
  const url = String(value || "").trim();
  if (!url) return "";
  if (url.startsWith("/") && !url.startsWith("//") && !/[<>"'`\\\u0000-\u0020\u007f]/.test(url)) {
    try { localMediaPath(url); return url; } catch { return ""; }
  }
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" && approvedExternalHosts.has(parsed.hostname.toLowerCase()) && !/[<>"'`]/.test(url)) return parsed.toString();
  } catch {}
  return "";
};

function existingPage(sourcePath) {
  return existingWebsitePages.find(page => page.source_path === sourcePath || page.slug === sourcePath) || null;
}

async function importedDocument(sourcePath) {
  const entry = existingPage(sourcePath);
  if (!entry) return bad("INVALID_WEBSITE_SOURCE");
  const fullPath = resolve(projectRoot, entry.source_path);
  if (!fullPath.startsWith(`${projectRoot}/`) && !fullPath.startsWith(`${projectRoot}\\`)) return bad("INVALID_WEBSITE_SOURCE");
  let html;
  try { html = await readFile(fullPath, "utf8"); } catch { return bad("WEBSITE_SOURCE_NOT_FOUND", 404); }
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/<[^>]+>/g, "").trim() || entry.title;
  const description = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i)?.[1]?.trim() || `Sicherer Website-Studio-Entwurf für ${entry.route}.`;
  return { document: { version: 1, children: [{ type: "hero", title: title.slice(0, 160), text: description.slice(0, 2000) }] }, entry };
}

function schemaError(error) {
  if (error?.code === "INVALID_WEBSITE_MEDIA_REFERENCE") return { error: error.code, status: 400 };
  return error?.code === "42P01" ? { error: "WEBSITE_STUDIO_SCHEMA_REQUIRED", status: 503 } : null;
}

function bad(error, status = 400) { return { error, status }; }

function cleanText(value, max = 2000) {
  const text = String(value ?? "").trim();
  return text.length <= max && !/[<>]/.test(text) ? text : null;
}

function cleanNode(node, depth = 0) {
  if (!node || typeof node !== "object" || Array.isArray(node) || depth > 10) return null;
  const type = String(node.type || "");
  if (!safeComponents.has(type)) return null;
  const result = { type };
  if (node.id !== undefined) {
    const id = String(node.id);
    if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id)) return null;
    result.id = id;
  }
  for (const key of ["text", "title", "label", "alt", "eyebrow", "description"]) {
    if (node[key] !== undefined) {
      const value = cleanText(node[key], key === "description" ? 4000 : 2000);
      if (value === null) return null;
      result[key] = value;
    }
  }
  for (const key of ["href", "src", "poster"]) {
    if (node[key] !== undefined) {
      const value = safeUrl(node[key]);
      if (!value) return null;
      result[key] = value;
    }
  }
  if (node.style !== undefined) {
    if (!node.style || typeof node.style !== "object" || Array.isArray(node.style)) return null;
    result.style = {};
    for (const [key, value] of Object.entries(node.style)) {
      if (!safeStyleKeys.has(key)) return null;
      const clean = cleanText(value, 80);
      if (clean === null) return null;
      result.style[key] = clean;
    }
  }
  if (node.items !== undefined) {
    if (!Array.isArray(node.items) || node.items.length > 40) return null;
    result.items = node.items.map(item => cleanNode(item, depth + 1) || cleanText(item, 2000)).filter(Boolean);
    if (result.items.length !== node.items.length) return null;
  }
  if (node.children !== undefined) {
    if (!Array.isArray(node.children) || node.children.length > 40) return null;
    result.children = node.children.map(item => cleanNode(item, depth + 1)).filter(Boolean);
    if (result.children.length !== node.children.length) return null;
  }
  return result;
}

export function sanitizeDocument(document) {
  if (!document || typeof document !== "object" || Array.isArray(document)) return bad("INVALID_WEBSITE_DOCUMENT");
  if (!Array.isArray(document.children) || document.children.length > 80) return bad("INVALID_WEBSITE_COMPONENT");
  const root = document.children.map(item => cleanNode(item)).filter(Boolean);
  if (root.length !== document.children.length) return bad("INVALID_WEBSITE_COMPONENT");
  const cleaned = { version: 1, children: root };
  if (document.background !== undefined) {
    const background = safeUrl(document.background);
    if (!background) return bad("INVALID_WEBSITE_BACKGROUND");
    cleaned.background = background;
  }
  const serialized = JSON.stringify(cleaned);
  if (Buffer.byteLength(serialized, "utf8") > MAX_DOCUMENT_BYTES) return bad("WEBSITE_DOCUMENT_TOO_LARGE", 413);
  return { document: cleaned };
}

function pageView(row) {
  return row && { id: row.id, slug: row.slug, title: row.title, source_path: row.source_path || null, template_key: row.template_key, status: row.status, revision: row.revision, published_revision: row.published_revision, created_at: row.created_at, updated_at: row.updated_at };
}

function sanitizeDesign(document) {
  if (!document || typeof document !== "object" || Array.isArray(document)) return bad("INVALID_WEBSITE_DESIGN");
  const allowed = ["background", "logo", "font_family", "colors", "header", "footer", "page_defaults"];
  if (Object.keys(document).some(key => !allowed.includes(key))) return bad("INVALID_WEBSITE_DESIGN");
  const result = {};
  for (const key of ["background", "logo", "font_family"]) {
    if (document[key] !== undefined) {
      const value = key === "font_family" ? cleanText(document[key], 120) : safeUrl(document[key]);
      if (value === null || (key !== "font_family" && !value)) return bad("INVALID_WEBSITE_DESIGN");
      result[key] = value;
    }
  }
  for (const key of ["colors", "header", "footer", "page_defaults"]) {
    if (document[key] !== undefined) {
      if (!document[key] || typeof document[key] !== "object" || Array.isArray(document[key]) || Object.keys(document[key]).length > 24) return bad("INVALID_WEBSITE_DESIGN");
      result[key] = {};
      for (const [nestedKey, value] of Object.entries(document[key])) {
        const clean = cleanText(value, 120);
        if (clean === null) return bad("INVALID_WEBSITE_DESIGN");
        result[key][nestedKey] = clean;
      }
    }
  }
  return { document: result };
}

function sanitizeNavigation(items) {
  if (!Array.isArray(items) || items.length > 40) return bad("INVALID_WEBSITE_NAVIGATION");
  const result = items.map(item => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const label = cleanText(item.label, 120), href = safeUrl(item.href);
    if (!label || !href) return null;
    return { label, href, visible: item.visible !== false, external: /^https:\/\//.test(href) };
  });
  return result.some(item => !item) ? bad("INVALID_WEBSITE_NAVIGATION") : { document: result };
}

function collectLocalMediaPaths(value, paths = new Set()) {
  if (Array.isArray(value)) {
    for (const item of value) collectLocalMediaPaths(item, paths);
    return paths;
  }
  if (typeof value === "string") {
    const path = localMediaPath(value);
    if (path !== null) paths.add(path);
    return paths;
  }
  if (!value || typeof value !== "object") return paths;
  for (const item of Object.values(value)) collectLocalMediaPaths(item, paths);
  return paths;
}

// Both the media registry and the original creator asset must belong to the
// publishing account. Explicit publication and visibility updates are atomic.
async function publishLocalMedia(client, accountId, document) {
  const paths = [...collectLocalMediaPaths(document)].sort();
  if (!paths.length) return true;
  const rows = (await client.query(
    "select media.storage_path from website_studio_media media where media.account_id=$1 and media.storage_path=any($2::text[]) and exists(select 1 from creator_assets asset where asset.account_id=media.account_id and asset.storage_path=media.storage_path) order by media.storage_path for update",
    [accountId, paths]
  )).rows;
  if (new Set(rows.map(row => row.storage_path)).size !== paths.length) return false;
  await client.query("update website_studio_media set visibility='published' where account_id=$1 and storage_path=any($2::text[])", [accountId, paths]);
  return true;
}

async function publishedMediaAvailable(pool, accountId, document) {
  const paths = [...collectLocalMediaPaths(document)];
  if (!paths.length) return true;
  const rows = (await pool.query(
    "select media.storage_path from website_studio_media media where media.account_id=$1 and media.storage_path=any($2::text[]) and media.visibility='published' and exists(select 1 from creator_assets asset where asset.account_id=media.account_id and asset.storage_path=media.storage_path)",
    [accountId, paths]
  )).rows;
  return new Set(rows.map(row => row.storage_path)).size === paths.length;
}

async function adminRead(req) {
  const admin = await requireAdmin(req);
  return admin.error ? admin : { ...admin, pool: getPool() };
}

async function audit(pool, admin, action, resourceType, resourceId, revision, metadata = {}) {
  await pool.query("insert into website_studio_audit(account_id,action,resource_type,resource_id,revision,metadata) values($1,$2,$3,$4,$5,$6::jsonb)", [admin.id, action, resourceType, resourceId || null, revision || null, JSON.stringify(metadata)]);
}

export async function listWebsitePages(req) {
  const admin = await adminRead(req);
  if (admin.error) return admin;
  try {
    const rows = (await admin.pool.query("select id,slug,title,source_path,template_key,status,revision,published_revision,created_at,updated_at from website_studio_pages where account_id=$1 and status <> 'archived' order by updated_at desc", [admin.id])).rows;
    return { ok: true, pages: rows.map(pageView), available_pages: existingWebsitePages };
  } catch (error) { return schemaError(error) || { error: "WEBSITE_STUDIO_LIST_FAILED", status: 503 }; }
}

export async function getWebsitePage(req, idOrSlug) {
  const admin = await adminRead(req);
  if (admin.error) return admin;
  try {
    const page = (await admin.pool.query("select id,slug,title,source_path,template_key,status,revision,published_revision,created_at,updated_at from website_studio_pages where account_id=$1 and (id::text=$2 or slug=$2)", [admin.id, String(idOrSlug)])).rows[0];
    if (!page) return { error: "WEBSITE_PAGE_NOT_FOUND", status: 404 };
    const version = (await admin.pool.query("select id,revision,state,document,created_at from website_studio_page_versions where page_id=$1 and account_id=$2 order by revision desc limit 1", [page.id, admin.id])).rows[0] || null;
    return { ok: true, page: pageView(page), version };
  } catch (error) { return schemaError(error) || { error: "WEBSITE_STUDIO_READ_FAILED", status: 503 }; }
}

export async function createWebsitePage(req, body) {
  const admin = await requireAdminMutation(req);
  if (admin.error) return admin;
  const imported = body?.source_path ? await importedDocument(String(body.source_path)) : null;
  if (imported?.error) return imported;
  const slug = String(imported?.entry?.slug || body?.slug || "").trim().toLowerCase();
  const title = cleanText(imported?.entry?.title || body?.title, 160);
  const templateKey = cleanText(body?.template_key || "standard-page", 80);
  const checked = sanitizeDocument(body?.document || imported?.document || { children: [] });
  if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(slug) || !title || !templateKey || checked.error) return bad(checked.error || "INVALID_WEBSITE_PAGE");
  const pool = admin.pool || getPool();
  const client = await pool.connect();
  try {
    await client.query("begin");
    const page = (await client.query("insert into website_studio_pages(account_id,slug,title,source_path,template_key) values($1,$2,$3,$4,$5) returning *", [admin.id, slug, title, imported?.entry?.source_path || null, templateKey])).rows[0];
    const version = (await client.query("insert into website_studio_page_versions(page_id,account_id,revision,state,document,created_by) values($1,$2,1,'draft',$3::jsonb,$2) returning id,revision,state,document,created_at", [page.id, admin.id, JSON.stringify(checked.document)])).rows[0];
    await audit(client, admin, "page_created", "page", page.id, 1, { slug });
    await client.query("commit");
    return { ok: true, page: pageView(page), version };
  } catch (error) { await client.query("rollback").catch(() => {}); return error?.code === "23505" ? bad("WEBSITE_PAGE_SLUG_EXISTS", 409) : schemaError(error) || { error: "WEBSITE_STUDIO_CREATE_FAILED", status: 503 }; }
  finally { client.release(); }
}

export async function saveWebsiteDraft(req, id, body) {
  const admin = await requireAdminMutation(req);
  if (admin.error) return admin;
  const checked = sanitizeDocument(body?.document);
  const expected = Number(body?.expected_revision);
  if (checked.error || !Number.isSafeInteger(expected) || expected < 1) return bad(checked.error || "INVALID_WEBSITE_REVISION");
  const pool = admin.pool || getPool();
  const client = await pool.connect();
  try {
    await client.query("begin");
    const updated = (await client.query("update website_studio_pages set revision=revision+1,updated_at=now() where id=$1 and account_id=$2 and revision=$3 and status <> 'archived' returning *", [id, admin.id, expected])).rows[0];
    if (!updated) { await client.query("rollback"); return { error: "WEBSITE_PAGE_REVISION_CONFLICT", status: 409 }; }
    const version = (await client.query("insert into website_studio_page_versions(page_id,account_id,revision,state,document,created_by) values($1,$2,$3,'draft',$4::jsonb,$2) returning id,revision,state,document,created_at", [id, admin.id, updated.revision, JSON.stringify(checked.document)])).rows[0];
    await audit(client, admin, "draft_saved", "page", id, updated.revision);
    await client.query("commit");
    return { ok: true, page: pageView(updated), version };
  } catch (error) { await client.query("rollback").catch(() => {}); return schemaError(error) || { error: "WEBSITE_STUDIO_SAVE_FAILED", status: 503 }; }
  finally { client.release(); }
}

export async function publishWebsitePage(req, id, body = {}) {
  const admin = await requireAdminMutation(req);
  if (admin.error) return admin;
  const expected = Number(body?.expected_revision);
  if (!Number.isSafeInteger(expected) || expected < 1) return bad("INVALID_WEBSITE_REVISION");
  const pool = admin.pool || getPool();
  const client = await pool.connect();
  try {
    await client.query("begin");
    const source = (await client.query("select document from website_studio_page_versions where page_id=$1 and account_id=$2 and revision=$3 and state <> 'archived'", [id, admin.id, expected])).rows[0];
    if (!source) { await client.query("rollback"); return { error: "WEBSITE_PAGE_REVISION_CONFLICT", status: 409 }; }
    if (!await publishLocalMedia(client, admin.id, source.document)) {
      await client.query("rollback");
      return { error: "WEBSITE_MEDIA_REFERENCE_NOT_OWNED", status: 409 };
    }
    const page = (await client.query("update website_studio_pages set status='published',published_revision=revision,updated_at=now() where id=$1 and account_id=$2 and revision=$3 and status <> 'archived' returning *", [id, admin.id, expected])).rows[0];
    if (!page) { await client.query("rollback"); return { error: "WEBSITE_PAGE_REVISION_CONFLICT", status: 409 }; }
    await client.query("update website_studio_page_versions set state='archived' where page_id=$1 and account_id=$2 and state='published'", [id, admin.id]);
    await client.query("update website_studio_page_versions set state='published' where page_id=$1 and account_id=$2 and revision=$3", [id, admin.id, page.revision]);
    await audit(client, admin, "page_published", "page", id, page.revision);
    await client.query("commit");
    return { ok: true, page: pageView(page) };
  } catch (error) { await client.query("rollback").catch(() => {}); return schemaError(error) || { error: "WEBSITE_STUDIO_PUBLISH_FAILED", status: 503 }; }
  finally { client.release(); }
}

export async function listWebsiteVersions(req, id) {
  const admin = await adminRead(req);
  if (admin.error) return admin;
  try {
    const rows = (await admin.pool.query("select id,revision,state,document,created_at from website_studio_page_versions where page_id=$1 and account_id=$2 order by revision desc limit 50", [id, admin.id])).rows;
    return { ok: true, versions: rows };
  } catch (error) { return schemaError(error) || { error: "WEBSITE_STUDIO_VERSIONS_FAILED", status: 503 }; }
}

export async function restoreWebsiteVersion(req, id, body = {}) {
  const admin = await requireAdminMutation(req);
  if (admin.error) return admin;
  const expected = Number(body?.expected_revision), target = Number(body?.target_revision);
  if (!Number.isSafeInteger(expected) || expected < 1 || !Number.isSafeInteger(target) || target < 1) return bad("INVALID_WEBSITE_REVISION");
  const pool = admin.pool || getPool(), client = await pool.connect();
  try {
    await client.query("begin");
    const source = (await client.query("select document from website_studio_page_versions where page_id=$1 and account_id=$2 and revision=$3", [id, admin.id, target])).rows[0];
    if (!source) { await client.query("rollback"); return { error: "WEBSITE_VERSION_NOT_FOUND", status: 404 }; }
    const checked = sanitizeDocument(source.document);
    if (checked.error) { await client.query("rollback"); return checked; }
    const page = (await client.query("update website_studio_pages set revision=revision+1,updated_at=now() where id=$1 and account_id=$2 and revision=$3 and status <> 'archived' returning *", [id, admin.id, expected])).rows[0];
    if (!page) { await client.query("rollback"); return { error: "WEBSITE_PAGE_REVISION_CONFLICT", status: 409 }; }
    const version = (await client.query("insert into website_studio_page_versions(page_id,account_id,revision,state,document,created_by) values($1,$2,$3,'draft',$4::jsonb,$2) returning id,revision,state,document,created_at", [id, admin.id, page.revision, JSON.stringify(checked.document)])).rows[0];
    await audit(client, admin, "version_restored", "page", id, page.revision, { target_revision: target });
    await client.query("commit");
    return { ok: true, page: pageView(page), version };
  } catch (error) { await client.query("rollback").catch(() => {}); return schemaError(error) || { error: "WEBSITE_STUDIO_RESTORE_FAILED", status: 503 }; }
  finally { client.release(); }
}

async function readWebsiteStudioWorkspace(pool, accountId) {
  const [design, navigation, media, templates, components] = await Promise.all([
    pool.query("select revision,document,updated_at,published_revision,published_document,published_at from website_studio_designs where account_id=$1", [accountId]),
    pool.query("select location,revision,document,updated_at,published_revision,published_document,published_at from website_studio_navigation where account_id=$1 order by location", [accountId]),
    pool.query("select id,asset_key,storage_path,mime_type,alt_text,metadata,visibility,created_at from website_studio_media where account_id=$1 order by created_at desc limit 200", [accountId]),
    pool.query("select id,template_key,name,document,status,revision,updated_at from website_studio_templates where account_id=$1 and status <> 'archived' order by updated_at desc", [accountId]),
    pool.query("select id,component_key,name,document,status,revision,updated_at from website_studio_components where account_id=$1 and status <> 'archived' order by updated_at desc", [accountId])
  ]);
  return {
    ok: true,
    design: design.rows[0] || { revision: 0, document: {}, published_revision: null, published_document: null, published_at: null },
    navigation: navigation.rows,
    media: media.rows.map(row => ({ ...row, url: `/assets/uploads/${row.storage_path}` })),
    templates: templates.rows,
    components: components.rows
  };
}

export async function getWebsiteStudioWorkspace(req) {
  const admin = await adminRead(req);
  if (admin.error) return admin;
  try {
    return await readWebsiteStudioWorkspace(admin.pool, admin.id);
  } catch (error) { return schemaError(error) || { error: "WEBSITE_STUDIO_WORKSPACE_FAILED", status: 503 }; }
}

export async function saveWebsiteStudioWorkspace(req, body = {}) {
  const admin = await requireAdminMutation(req);
  if (admin.error) return admin;
  const design = body.design ? sanitizeDesign(body.design.document) : null;
  if (design?.error) return design;
  const expectedDesign = Number(body.design?.expected_revision ?? 0);
  const navigation = Array.isArray(body.navigation) ? body.navigation.map(item => ({ ...item, checked: sanitizeNavigation(item.document) })) : [];
  if (navigation.some(item => item.checked?.error || !["primary", "footer", "mobile"].includes(item.location))) return bad("INVALID_WEBSITE_NAVIGATION");
  const pool = admin.pool || getPool(), client = await pool.connect();
  try {
    await client.query("begin");
    if (design) {
      const current = (await client.query("select revision from website_studio_designs where account_id=$1 for update", [admin.id])).rows[0];
      if (current ? Number(current.revision) !== expectedDesign : expectedDesign !== 0) { await client.query("rollback"); return { error: "WEBSITE_DESIGN_REVISION_CONFLICT", status: 409 }; }
      if (current) await client.query("update website_studio_designs set revision=revision+1,document=$2::jsonb,updated_by=$1,updated_at=now() where account_id=$1", [admin.id, JSON.stringify(design.document)]);
      else await client.query("insert into website_studio_designs(account_id,revision,document,updated_by) values($1,1,$2::jsonb,$1)", [admin.id, JSON.stringify(design.document)]);
      await audit(client, admin, "design_saved", "design", null, current ? Number(current.revision) + 1 : 1);
    }
    for (const item of navigation) {
      const current = (await client.query("select revision from website_studio_navigation where account_id=$1 and location=$2 for update", [admin.id, item.location])).rows[0];
      const expected = Number(item.expected_revision ?? 0);
      if (current ? Number(current.revision) !== expected : expected !== 0) { await client.query("rollback"); return { error: "WEBSITE_NAVIGATION_REVISION_CONFLICT", status: 409 }; }
      if (current) await client.query("update website_studio_navigation set revision=revision+1,document=$3::jsonb,updated_by=$1,updated_at=now() where account_id=$1 and location=$2", [admin.id, item.location, JSON.stringify(item.checked.document)]);
      else await client.query("insert into website_studio_navigation(account_id,location,revision,document,updated_by) values($1,$2,1,$3::jsonb,$1)", [admin.id, item.location, JSON.stringify(item.checked.document)]);
      await audit(client, admin, "navigation_saved", "navigation", null, current ? Number(current.revision) + 1 : 1, { location: item.location });
    }
    await client.query("commit");
    return getWebsiteStudioWorkspace(req);
  } catch (error) { await client.query("rollback").catch(() => {}); return schemaError(error) || { error: "WEBSITE_STUDIO_WORKSPACE_SAVE_FAILED", status: 503 }; }
  finally { client.release(); }
}

export async function publishWebsiteStudioWorkspace(req, body = {}) {
  const admin = await requireAdminMutation(req);
  if (admin.error) return admin;
  const expectedDesign = Number(body.design?.expected_revision ?? 0);
  const navigation = Array.isArray(body.navigation) ? body.navigation : [];
  if (!Number.isSafeInteger(expectedDesign) || expectedDesign < 0 || navigation.some(item => !["primary", "footer", "mobile"].includes(item?.location) || !Number.isSafeInteger(Number(item?.expected_revision ?? 0)) || Number(item.expected_revision ?? 0) < 0)) return bad("INVALID_WEBSITE_PUBLICATION");
  const pool = admin.pool || getPool(), client = await pool.connect();
  try {
    await client.query("begin");
    const design = (await client.query("select revision,document,published_revision from website_studio_designs where account_id=$1 for update", [admin.id])).rows[0];
    if (design ? Number(design.revision) !== expectedDesign : expectedDesign !== 0) { await client.query("rollback"); return { error: "WEBSITE_DESIGN_REVISION_CONFLICT", status: 409 }; }
    if (design) {
      if (!await publishLocalMedia(client, admin.id, design.document)) {
        await client.query("rollback");
        return { error: "WEBSITE_MEDIA_REFERENCE_NOT_OWNED", status: 409 };
      }
      await client.query("update website_studio_designs set published_revision=revision,published_document=document,published_at=now() where account_id=$1", [admin.id]);
      await audit(client, admin, "design_published", "design", null, design.revision);
    }
    for (const item of navigation) {
      const expected = Number(item.expected_revision ?? 0);
      const current = (await client.query("select revision,document from website_studio_navigation where account_id=$1 and location=$2 for update", [admin.id, item.location])).rows[0];
      if (current ? Number(current.revision) !== expected : expected !== 0) { await client.query("rollback"); return { error: "WEBSITE_NAVIGATION_REVISION_CONFLICT", status: 409 }; }
      if (current) {
        if (!await publishLocalMedia(client, admin.id, current.document)) {
          await client.query("rollback");
          return { error: "WEBSITE_MEDIA_REFERENCE_NOT_OWNED", status: 409 };
        }
        await client.query("update website_studio_navigation set published_revision=revision,published_document=document,published_at=now() where account_id=$1 and location=$2", [admin.id, item.location]);
        await audit(client, admin, "navigation_published", "navigation", null, current.revision, { location: item.location });
      }
    }
    await client.query("commit");
    return { ok: true, workspace: await readWebsiteStudioWorkspace(pool, admin.id) };
  } catch (error) { await client.query("rollback").catch(() => {}); return schemaError(error) || { error: "WEBSITE_STUDIO_WORKSPACE_PUBLISH_FAILED", status: 503 }; }
  finally { client.release(); }
}

export async function registerWebsiteMedia(req, asset, body = {}) {
  const admin = await requireAdminMutation(req);
  if (admin.error) return admin;
  const assetUrl = safeUrl(asset?.url);
  if (!asset?.id || !assetUrl?.startsWith("/assets/uploads/")) return bad("INVALID_WEBSITE_MEDIA");
  const storagePath = assetUrl.slice("/assets/uploads/".length);
  const altText = cleanText(body.alt_text || asset.name, 240);
  if (altText === null || !/^[a-zA-Z0-9._/-]+$/.test(storagePath) || storagePath.includes("..")) return bad("INVALID_WEBSITE_MEDIA");
  try {
    const row = (await (admin.pool || getPool()).query("insert into website_studio_media(account_id,asset_key,storage_path,mime_type,alt_text,metadata,visibility) values($1,$2,$3,$4,$5,$6::jsonb,'private') returning id,asset_key,storage_path,mime_type,alt_text,metadata,visibility,created_at", [admin.id, asset.id, storagePath, String(asset.mime_type || "application/octet-stream"), altText, JSON.stringify({ source: "creator_assets" })])).rows[0];
    await audit(admin.pool || getPool(), admin, "media_registered", "media", row.id, null, { asset_key: asset.id });
    return { ok: true, media: { ...row, url: assetUrl } };
  } catch (error) { return error?.code === "23505" ? { error: "WEBSITE_MEDIA_EXISTS", status: 409 } : schemaError(error) || { error: "WEBSITE_MEDIA_REGISTER_FAILED", status: 503 }; }
}

function namedResourceKey(value) {
  const key = String(value || "").trim().toLowerCase();
  return /^[a-z0-9][a-z0-9-]{0,79}$/.test(key) ? key : null;
}

export async function saveWebsiteTemplate(req, body = {}) {
  const admin = await requireAdminMutation(req);
  if (admin.error) return admin;
  const key = namedResourceKey(body.template_key), name = cleanText(body.name, 160), checked = sanitizeDocument(body.document);
  if (!key || !name || checked.error) return bad(checked.error || "INVALID_WEBSITE_TEMPLATE");
  try {
    const row = (await (admin.pool || getPool()).query(`insert into website_studio_templates(account_id,template_key,name,document,status,revision)
      values($1,$2,$3,$4::jsonb,'draft',1)
      on conflict (account_id,template_key) do update set name=excluded.name,document=excluded.document,status='draft',revision=website_studio_templates.revision+1,updated_at=now()
      returning id,template_key,name,document,status,revision,updated_at`, [admin.id, key, name, JSON.stringify(checked.document)])).rows[0];
    await audit(admin.pool || getPool(), admin, "template_saved", "template", row.id, row.revision, { template_key: key });
    return { ok: true, template: row };
  } catch (error) { return schemaError(error) || { error: "WEBSITE_TEMPLATE_SAVE_FAILED", status: 503 }; }
}

export async function saveWebsiteComponent(req, body = {}) {
  const admin = await requireAdminMutation(req);
  if (admin.error) return admin;
  const key = namedResourceKey(body.component_key), name = cleanText(body.name, 160), node = cleanNode(body.document);
  if (!key || !name || !node) return bad("INVALID_WEBSITE_COMPONENT");
  try {
    const row = (await (admin.pool || getPool()).query(`insert into website_studio_components(account_id,component_key,name,document,status,revision)
      values($1,$2,$3,$4::jsonb,'draft',1)
      on conflict (account_id,component_key) do update set name=excluded.name,document=excluded.document,status='draft',revision=website_studio_components.revision+1,updated_at=now()
      returning id,component_key,name,document,status,revision,updated_at`, [admin.id, key, name, JSON.stringify(node)])).rows[0];
    await audit(admin.pool || getPool(), admin, "component_saved", "component", row.id, row.revision, { component_key: key });
    return { ok: true, component: row };
  } catch (error) { return schemaError(error) || { error: "WEBSITE_COMPONENT_SAVE_FAILED", status: 503 }; }
}

export async function publicWebsiteContent(slug = "home") {
  try {
    const pool = getPool();
    const rows = (await pool.query("select p.account_id,p.slug,p.source_path,v.document from website_studio_pages p join website_studio_page_versions v on v.page_id=p.id and v.account_id=p.account_id and v.revision=p.published_revision and v.state='published' where p.slug=$1 and p.status='published' order by p.updated_at desc", [String(slug || "home")])).rows;
    const publicRows = rows.filter(row => existingPage(row.source_path)?.public !== false);
    if (publicRows.length !== 1) return { ok: true, available: false, source: "static_page_defaults", content: {}, design: defaultDesign, navigation: [] };
    const row = publicRows[0];
    const accountId = row.account_id;
    const design = accountId ? ((await pool.query("select published_document from website_studio_designs where account_id=$1 and published_revision is not null", [accountId])).rows[0]?.published_document || defaultDesign) : defaultDesign;
    const navigation = accountId ? (await pool.query("select location,published_document as document,published_revision as revision,published_at as updated_at from website_studio_navigation where account_id=$1 and published_revision is not null order by location", [accountId])).rows : [];
    if (!await publishedMediaAvailable(pool, accountId, [row.document, design, navigation.map(item => item.document)])) {
      return { ok: true, available: false, source: "static_page_defaults", content: {}, design: defaultDesign, navigation: [] };
    }
    return { ok: true, available: true, source: "website_studio", content: row.document, design, navigation };
  } catch (error) {
    if (error?.code === "42P01" || error?.code === "ECONNREFUSED") return { ok: true, available: false, source: "static_page_defaults", content: {} };
    return { ok: true, available: false, source: "static_page_defaults", content: {} };
  }
}

export const websiteStudioContract = { safeComponents: [...safeComponents], safeStyleKeys: [...safeStyleKeys], maxDocumentBytes: MAX_DOCUMENT_BYTES, approvedExternalHosts: [...approvedExternalHosts] };

