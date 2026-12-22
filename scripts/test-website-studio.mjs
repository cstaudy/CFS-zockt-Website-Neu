import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sanitizeDocument, websiteStudioContract } from "../src/website-studio.js";

const sql = readFileSync("docs/operations/WEBSITE_STUDIO_ADDITIVE_MIGRATION_DRAFT.sql", "utf8");
const server = readFileSync("server.js", "utf8");
const studioServer = readFileSync("src/website-studio.js", "utf8");
const page = readFileSync("pages/website-studio.html", "utf8");
const studioJs = readFileSync("assets/js/website-studio.js", "utf8");
const shopPage = readFileSync("pages/shop-admin.html", "utf8");
const shopAdapter = readFileSync("src/admin-catalog.js", "utf8");
const shopAdmin = readFileSync("assets/js/shop-admin.js", "utf8");
const publicRenderer = readFileSync("assets/js/cfs-public-content-v181.js", "utf8");
const accepted = sanitizeDocument({ children: [
  { type: "hero", title: "CFS Zockt", text: "Sicherer Entwurf" },
  { type: "button", label: "Zur Community", href: "/pages/community.html" },
  { type: "image", src: "/assets/img/brand/cfs-site-background-r110.webp", alt: "Berg und See" }
] });
assert.equal(accepted.error, undefined);
assert.equal(accepted.document.children.length, 3);
assert.equal(sanitizeDocument({ children: [{ type: "raw_html", text: "<script>alert(1)</script>" }] }).error, "INVALID_WEBSITE_COMPONENT");
assert.equal(sanitizeDocument({ children: [{ type: "text", text: "<img src=x onerror=alert(1)>" }] }).error, "INVALID_WEBSITE_COMPONENT");
assert.equal(sanitizeDocument({ children: [{ type: "button", href: "javascript:alert(1)" }] }).error, "INVALID_WEBSITE_COMPONENT");
assert.equal(sanitizeDocument({ children: [{ type: "button", href: "https://untrusted.invalid/example" }] }).error, "INVALID_WEBSITE_COMPONENT");
for (const src of ["/assets/uploads/../uploads/private.png", "/assets/%75ploads/private.png", "/assets/uploads/private.png?x=1", "/assets/uploads/private.png#fragment", "/assets/uploads/%70rivate.png", "/assets/uploads//private.png"]) {
  assert.equal(sanitizeDocument({ children: [{ type: "image", src, alt: "test" }] }).error, "INVALID_WEBSITE_COMPONENT", `Reject noncanonical upload reference: ${src}`);
}
assert.equal(sanitizeDocument({ children: [{ type: "image", src: "/assets/uploads/private.png", alt: "test" }] }).error, undefined);
assert.ok(websiteStudioContract.safeComponents.includes("product_grid"));
assert.ok(websiteStudioContract.maxDocumentBytes >= 256 * 1024);
for (const table of ["website_studio_pages", "website_studio_page_versions", "website_studio_designs", "website_studio_navigation", "website_studio_media", "website_studio_audit"]) assert.match(sql, new RegExp(`create table if not exists ${table}`));
for (const table of ["website_studio_templates", "website_studio_components"]) assert.match(sql, new RegExp(`create table if not exists ${table}`));
assert.match(sql, /on delete cascade/);
assert.match(sql, /on delete set null/);
assert.match(sql, /source_path text/);
assert.match(server, /\/api\/admin\/website-studio\/pages/);
assert.match(server, /publicWebsiteContent/);
assert.match(server, /\/api\/admin\/website-studio\/workspace/);
assert.match(server, /\/api\/admin\/website-studio\/workspace\/publish/);
assert.match(server, /\/api\/admin\/website-studio\/media\/upload/);
assert.match(server, /\/api\/admin\/website-studio\/templates/);
assert.match(server, /\/api\/admin\/website-studio\/components/);
assert.match(server, /\/api\/admin\/store\/media\/upload/);
assert.match(server, /website_studio_pages page/);
assert.match(server, /to_regclass\('public\.website_studio_pages'\)/);
assert.match(publicRenderer, /applyPublishedDocument/);
assert.match(shopPage, /Creator Shop/);
assert.match(shopPage, /CFS Merch Shop/);
assert.match(shopAdapter, /INVALID_PRODUCT_VARIANTS/);
assert.match(shopAdapter, /INVALID_PRODUCT_IMAGES/);
assert.match(shopAdapter, /COMMERCE_DISABLED/);
assert.match(shopAdapter, /price_draft/);
assert.match(shopAdmin, /price_draft/);
assert.match(page, /ENTWURF SPEICHERN/);
assert.match(page, /VERÖFFENTLICHEN/);
assert.match(page, /studioExistingPages/);
assert.match(page, /studioDesignRestore/);
assert.match(page, /studioNavLocation/);
assert.match(studioJs, /workspaceReady/);
assert.match(studioJs, /await workspaceReady/);
assert.match(studioJs, /studioWorkspacePublish/);
assert.match(studioJs, /workspace\/publish/);
assert.match(studioJs, /changedDuringSave/);
assert.match(studioJs, /lastSavedDocument/);
assert.match(studioJs, /hasUnsavedPageChanges/);
assert.match(studioJs, /Bitte zuerst den aktuellen Entwurf speichern/);
assert.match(studioJs, /window\.addEventListener\("beforeunload"/);
assert.match(readFileSync("scripts/test-authenticated-browser.mjs", "utf8"), /Website Studio preserves edits made during an in-flight save/);
assert.match(publicRenderer, /applyPublishedDesign/);
assert.match(publicRenderer, /cfsStudioPublishedPage/);
assert.match(sql, /published_revision integer/);
assert.match(sql, /published_document jsonb/);
assert.match(studioServer, /export async function publishWebsiteStudioWorkspace/);
assert.doesNotMatch(studioServer, /set revision=revision\+1,updated_at=now\(\),status='draft'/);
assert.match(studioServer, /v\.account_id=p\.account_id/);
assert.match(studioServer, /where account_id=\$1 and published_revision is not null/);
assert.match(studioServer, /publishLocalMedia\(client, admin.id, design.document\)/);
assert.match(studioServer, /publishLocalMedia\(client, admin.id, current.document\)/);
assert.match(studioServer, /publishedMediaAvailable\(pool, accountId, \[row.document, design, navigation.map/);
assert.match(server, /design.published_document/);
assert.match(server, /nav.published_document/);
console.log("Website Studio contract: safe component allow-list, XSS/URL rejection, additive schema tables, admin routes and draft/publish UI passed.");

