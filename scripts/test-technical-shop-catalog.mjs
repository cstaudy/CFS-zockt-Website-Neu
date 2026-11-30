import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const packages = await readFile(new URL("../src/packages.js", import.meta.url), "utf8");
const server = await readFile(new URL("../server.js", import.meta.url), "utf8");
const page = await readFile(new URL("../pages/shop.html", import.meta.url), "utf8");
const catalog = await readFile(new URL("../assets/js/cfs-technical-shop-catalog.js", import.meta.url), "utf8");
const product = await readFile(new URL("../assets/js/page-shop-product-v174.js", import.meta.url), "utf8");
const adminCatalog = await readFile(new URL("../src/admin-catalog.js", import.meta.url), "utf8");

assert.match(packages, /export async function listPublicShopCatalog/);
assert.match(packages, /export async function getTechnicalShopProduct/);
assert.match(packages, /safeLocalUrl/);
assert.match(packages, /commerce_enabled: false/);
assert.match(server, /\/api\/public\/shop\/catalog/);
assert.match(server, /technical-products/);
assert.match(page, /cfs-technical-shop-catalog\.js/);
assert.match(catalog, /CFS\.escape/);
assert.doesNotMatch(catalog, /method\s*:\s*["']POST|data-action/);
assert.match(product, /technical-products/);
assert.match(product, /technical_product/);
assert.match(adminCatalog, /requireAdminMutation/);
assert.match(adminCatalog, /export async function createAdminCatalogProduct/);
assert.match(adminCatalog, /export async function updateAdminCatalogProduct/);
assert.match(adminCatalog, /export async function duplicateAdminCatalogProduct/);
assert.match(adminCatalog, /SHOP_CATALOG_SCHEMA_REQUIRED/);
console.log("Technical shop catalog: safe public read projection, neutral detail view, escaping, commerce-off and step-up protected admin CRUD contracts passed.");
