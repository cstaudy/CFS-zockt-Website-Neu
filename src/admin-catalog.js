import { getPool } from "./db.js";
import { requireAdmin } from "./projects.js";
import { requireAdminMutation } from "./admin-elevation.js";

const KEY = /^[a-z0-9][a-z0-9_-]{1,80}$/;
const kinds = new Set(["design", "template", "panel_set", "asset"]);
const statuses = new Set(["draft", "ready", "paused", "archived"]);
const MAX_PAYLOAD = 256 * 1024;

function schemaError(error) {
  return error?.code === "42P01" ? { error: "SHOP_CATALOG_SCHEMA_REQUIRED", status: 503 } : null;
}

function view(row) {
  const payload = row.payload && typeof row.payload === "object" ? row.payload : {};
  return { id: row.product_key, product_key: row.product_key, kind: row.kind, title: row.title, description: row.description || "", status: row.status, payload, version: Number(payload.version || 1), pricing_mode: "free", offer_enabled: false, detail_url: `/pages/shop-product.html?id=${encodeURIComponent(row.product_key)}`, created_at: row.created_at, updated_at: row.updated_at };
}

async function auth(req) {
  const account = await requireAdmin(req);
  return account.error ? { account } : { account, pool: getPool() };
}

async function writeAuth(req) {
  const account = await requireAdminMutation(req);
  return account.error ? { account } : { account, pool: account.pool || getPool() };
}

function validate(body, partial = false) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { error: "INVALID_SHOP_PRODUCT", status: 400 };
  if (!partial && (!KEY.test(String(body.product_key || "")) || !kinds.has(String(body.kind || "")) || !String(body.title || "").trim())) return { error: "INVALID_SHOP_PRODUCT", status: 400 };
  if (body.product_key !== undefined && !KEY.test(String(body.product_key))) return { error: "INVALID_PRODUCT_KEY", status: 400 };
  if (body.kind !== undefined && !kinds.has(String(body.kind))) return { error: "INVALID_PRODUCT_KIND", status: 400 };
  if (body.status !== undefined && !statuses.has(String(body.status))) return { error: "INVALID_PRODUCT_STATUS", status: 400 };
  if (body.title !== undefined && (!String(body.title).trim() || String(body.title).length > 180)) return { error: "INVALID_PRODUCT_TITLE", status: 400 };
  if (body.description !== undefined && String(body.description).length > 4000) return { error: "INVALID_PRODUCT_DESCRIPTION", status: 400 };
  if (body.payload !== undefined) {
    if (!body.payload || typeof body.payload !== "object" || Array.isArray(body.payload) || Buffer.byteLength(JSON.stringify(body.payload), "utf8") > MAX_PAYLOAD) return { error: "INVALID_PRODUCT_PAYLOAD", status: 400 };
    const payload = body.payload;
    if (payload.shop !== undefined && !["creator", "merch"].includes(String(payload.shop))) return { error: "INVALID_SHOP_SCOPE", status: 400 };
    if (payload.categories !== undefined && (!Array.isArray(payload.categories) || payload.categories.length > 20 || payload.categories.some(value => !/^[^<>]{1,80}$/.test(String(value).trim())))) return { error: "INVALID_PRODUCT_CATEGORIES", status: 400 };
    if (payload.variants !== undefined && (!Array.isArray(payload.variants) || payload.variants.length > 40 || payload.variants.some(variant => !variant || typeof variant !== "object" || !/^[a-z0-9][a-z0-9_-]{0,60}$/i.test(String(variant.key || "")) || !/^[^<>]{1,160}$/.test(String(variant.label || "").trim())))) return { error: "INVALID_PRODUCT_VARIANTS", status: 400 };
    if (payload.images !== undefined && (!Array.isArray(payload.images) || payload.images.length > 20 || payload.images.some(value => { const url = String(value || ""); return !(url.startsWith("/assets/uploads/") || url.startsWith("/assets/img/")) || url.includes("..") || /[<>"'`]/.test(url); }))) return { error: "INVALID_PRODUCT_IMAGES", status: 400 };
    if (payload.price_draft !== undefined && (typeof payload.price_draft !== "string" || payload.price_draft.length > 160 || /[<>`]/.test(payload.price_draft))) return { error: "INVALID_PRICE_DRAFT", status: 400 };
    if (["price", "stock", "billing", "checkout"].some(key => Object.hasOwn(payload, key))) return { error: "COMMERCE_DISABLED", status: 409 };
  }
  return null;
}

export async function listAdminCatalog(req) {
  const a = await auth(req);
  if (a.account?.error) return a.account;
  try {
    const rows = (await a.pool.query("select product_key,kind,title,description,status,payload,created_at,updated_at from shop_products order by updated_at desc limit 500")).rows;
    return { ok: true, enabled: true, commerce_enabled: false, products: rows.map(view), collections: [], assets: [], message: "Technischer Katalog; Billing und Commerce bleiben deaktiviert." };
  } catch (error) { return schemaError(error) || { error: "SHOP_CATALOG_READ_FAILED", status: 503 }; }
}

export async function createAdminCatalogProduct(req, body) {
  const a = await writeAuth(req);
  if (a.account?.error) return a.account;
  const invalid = validate(body); if (invalid) return invalid;
  try {
    const row = (await a.pool.query(`insert into shop_products(product_key,kind,title,description,status,payload,created_by)
      values($1,$2,$3,$4,$5,$6::jsonb,$7) returning product_key,kind,title,description,status,payload,created_at,updated_at`, [String(body.product_key), String(body.kind), String(body.title).trim(), String(body.description || "").slice(0, 4000), String(body.status || "draft"), JSON.stringify(body.payload || {}), a.account.id])).rows[0];
    await a.pool.query("insert into audit_events(account_id,event_name,metadata) values($1,'shop_product_created',$2::jsonb)", [a.account.id, JSON.stringify({ product_key: row.product_key, kind: row.kind })]);
    return { ok: true, product: view(row) };
  } catch (error) { if (error?.code === "23505") return { error: "PRODUCT_KEY_EXISTS", status: 409 }; return schemaError(error) || { error: "SHOP_PRODUCT_CREATE_FAILED", status: 503 }; }
}

export async function updateAdminCatalogProduct(req, productKey, body) {
  const a = await writeAuth(req);
  if (a.account?.error) return a.account;
  if (!KEY.test(String(productKey))) return { error: "PRODUCT_NOT_FOUND", status: 404 };
  const invalid = validate(body, true); if (invalid) return invalid;
  const fields = [], values = [productKey];
  for (const [column, key] of [["kind", "kind"], ["title", "title"], ["description", "description"], ["status", "status"]]) if (body[key] !== undefined) { values.push(String(body[key]).trim()); fields.push(`${column}=$${values.length}`); }
  if (body.payload !== undefined) { values.push(JSON.stringify(body.payload)); fields.push(`payload=$${values.length}::jsonb`); }
  if (!fields.length) return { error: "NO_CHANGES", status: 400 };
  fields.push("updated_at=now()");
  try {
    const row = (await a.pool.query(`update shop_products set ${fields.join(",")} where product_key=$1 returning product_key,kind,title,description,status,payload,created_at,updated_at`, values)).rows[0];
    if (!row) return { error: "PRODUCT_NOT_FOUND", status: 404 };
    await a.pool.query("insert into audit_events(account_id,event_name,metadata) values($1,'shop_product_changed',$2::jsonb)", [a.account.id, JSON.stringify({ product_key: productKey, fields: fields.map(field => field.split("=")[0]) })]);
    return { ok: true, product: view(row) };
  } catch (error) { return schemaError(error) || { error: "SHOP_PRODUCT_UPDATE_FAILED", status: 503 }; }
}

export async function duplicateAdminCatalogProduct(req, productKey) {
  const a = await writeAuth(req); if (a.account?.error) return a.account;
  if (!KEY.test(String(productKey))) return { error: "PRODUCT_NOT_FOUND", status: 404 };
  try {
    const source = (await a.pool.query("select product_key,kind,title,description,payload from shop_products where product_key=$1", [productKey])).rows[0];
    if (!source) return { error: "PRODUCT_NOT_FOUND", status: 404 };
    const key = `${source.product_key}-copy-${Date.now().toString(36)}`.slice(0, 80);
    const row = (await a.pool.query(`insert into shop_products(product_key,kind,title,description,status,payload,created_by)
      values($1,$2,$3,$4,'draft',$5::jsonb,$6) returning product_key,kind,title,description,status,payload,created_at,updated_at`, [key, source.kind, `${source.title} Kopie`.slice(0, 180), source.description, JSON.stringify(source.payload || {}), a.account.id])).rows[0];
    return { ok: true, product: view(row) };
  } catch (error) { return schemaError(error) || { error: "SHOP_PRODUCT_DUPLICATE_FAILED", status: 503 }; }
}

export async function setAdminCatalogStatus(req, productKey, status) {
  return updateAdminCatalogProduct(req, productKey, { status });
}

export async function bumpAdminCatalogVersion(req, productKey, body) {
  const a = await writeAuth(req);
  if (a.account?.error) return a.account;
  if (!KEY.test(String(productKey))) return { error: "PRODUCT_NOT_FOUND", status: 404 };
  try {
    const row = (await a.pool.query("select product_key,payload from shop_products where product_key=$1", [productKey])).rows[0];
    if (!row) return { error: "PRODUCT_NOT_FOUND", status: 404 };
    const payload = row.payload && typeof row.payload === "object" ? { ...row.payload } : {};
    const current = Number.isSafeInteger(Number(payload.version)) ? Number(payload.version) : 1;
    const bump = String(body?.bump || "patch");
    if (!["patch", "minor"].includes(bump)) return { error: "INVALID_PRODUCT_VERSION_BUMP", status: 400 };
    payload.version = current + 1;
    payload.release_notes = String(body?.release_notes || "").trim().slice(0, 1200);
    return updateAdminCatalogProduct(req, productKey, { payload });
  } catch (error) { return schemaError(error) || { error: "SHOP_PRODUCT_VERSION_FAILED", status: 503 }; }
}
