import { getPool } from "./db.js";
import { requireAdminMutation } from "./admin-elevation.js";
import { requireAdmin } from "./projects.js";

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
const safeUrl = value => {
  const url = String(value || "").trim();
  if (!url) return "";
  if (url.startsWith("/") && !url.startsWith("//") && !/[<>"'`]/.test(url)) return url;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" && approvedExternalHosts.has(parsed.hostname.toLowerCase()) && !/[<>"'`]/.test(url)) return parsed.toString();
  } catch {}
  return "";
};

function schemaError(error) {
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
  const serialized = JSON.stringify(cleaned);
  if (Buffer.byteLength(serialized, "utf8") > MAX_DOCUMENT_BYTES) return bad("WEBSITE_DOCUMENT_TOO_LARGE", 413);
  return { document: cleaned };
}

function pageView(row) {
  return row && { id: row.id, slug: row.slug, title: row.title, template_key: row.template_key, status: row.status, revision: row.revision, published_revision: row.published_revision, created_at: row.created_at, updated_at: row.updated_at };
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
    const rows = (await admin.pool.query("select id,slug,title,template_key,status,revision,published_revision,created_at,updated_at from website_studio_pages where account_id=$1 and status <> 'archived' order by updated_at desc", [admin.id])).rows;
    return { ok: true, pages: rows.map(pageView) };
  } catch (error) { return schemaError(error) || { error: "WEBSITE_STUDIO_LIST_FAILED", status: 503 }; }
}

export async function getWebsitePage(req, idOrSlug) {
  const admin = await adminRead(req);
  if (admin.error) return admin;
  try {
    const page = (await admin.pool.query("select id,slug,title,template_key,status,revision,published_revision,created_at,updated_at from website_studio_pages where account_id=$1 and (id::text=$2 or slug=$2)", [admin.id, String(idOrSlug)])).rows[0];
    if (!page) return { error: "WEBSITE_PAGE_NOT_FOUND", status: 404 };
    const version = (await admin.pool.query("select id,revision,state,document,created_at from website_studio_page_versions where page_id=$1 and account_id=$2 order by revision desc limit 1", [page.id, admin.id])).rows[0] || null;
    return { ok: true, page: pageView(page), version };
  } catch (error) { return schemaError(error) || { error: "WEBSITE_STUDIO_READ_FAILED", status: 503 }; }
}

export async function createWebsitePage(req, body) {
  const admin = await requireAdminMutation(req);
  if (admin.error) return admin;
  const slug = String(body?.slug || "").trim().toLowerCase();
  const title = cleanText(body?.title, 160);
  const templateKey = cleanText(body?.template_key || "standard-page", 80);
  const checked = sanitizeDocument(body?.document || { children: [] });
  if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(slug) || !title || !templateKey || checked.error) return bad(checked.error || "INVALID_WEBSITE_PAGE");
  const pool = admin.pool || getPool();
  const client = await pool.connect();
  try {
    await client.query("begin");
    const page = (await client.query("insert into website_studio_pages(account_id,slug,title,template_key) values($1,$2,$3,$4) returning *", [admin.id, slug, title, templateKey])).rows[0];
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
    const updated = (await client.query("update website_studio_pages set revision=revision+1,updated_at=now(),status='draft' where id=$1 and account_id=$2 and revision=$3 and status <> 'archived' returning *", [id, admin.id, expected])).rows[0];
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

export async function publicWebsiteContent() {
  try {
    const pool = getPool();
    const rows = (await pool.query("select p.slug,v.document from website_studio_pages p join website_studio_page_versions v on v.page_id=p.id and v.revision=p.published_revision and v.state='published' where p.slug='home' and p.status='published' limit 1")).rows;
    return rows[0] ? { ok: true, available: true, source: "website_studio", content: rows[0].document } : { ok: true, available: false, source: "static_page_defaults", content: {} };
  } catch (error) {
    if (error?.code === "42P01" || error?.code === "ECONNREFUSED") return { ok: true, available: false, source: "static_page_defaults", content: {} };
    return { ok: true, available: false, source: "static_page_defaults", content: {} };
  }
}

export const websiteStudioContract = { safeComponents: [...safeComponents], safeStyleKeys: [...safeStyleKeys], maxDocumentBytes: MAX_DOCUMENT_BYTES };
