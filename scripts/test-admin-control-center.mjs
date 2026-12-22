import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const read = file => readFile(new URL(file, root), "utf8");
const [server, assets, adminSummary, adminCreators, adminTerminal, page] = await Promise.all([
  read("server.js"),
  read("src/assets.js"),
  read("assets/js/admin-control-center-v181.js"),
  read("assets/js/admin-creators.js"),
  read("assets/js/page-admin-v197.js"),
  read("pages/admin-creators.html")
]);

assert.match(server, /import \{ listAssets, uploadAsset, updateAsset, deleteAsset \} from "\.\/src\/assets\.js"/);
assert.match(server, /creatorAssetMatch = url\.pathname\.match\(\/\^\\\/api\\\/creator\\\/widget-studio\\\/assets/);
assert.match(server, /creatorAssetMatch && method === "PATCH"/);
assert.match(server, /creatorAssetMatch && method === "DELETE"/);
assert.match(server, /DATABASE_NOT_CONFIGURED/);
assert.match(server, /countRows\(pool,"select count\(\*\)::int as count from website_studio_pages/);
assert.match(server, /assets:\{total:assetsTotal,approved:null,pending:null\}/);

assert.match(assets, /validVideoSignature/);
assert.match(assets, /mediaType: image \? "image" : video \? "video" : "audio"/);
assert.match(assets, /\$\{account\.id\}-\$\{randomUUID\(\)\}/);
assert.match(assets, /export async function updateAsset/);
assert.match(assets, /export async function deleteAsset/);
assert.match(assets, /ASSET_IN_USE/);
assert.match(assets, /to_regclass\('public\.website_studio_media'\)/);

assert.match(adminSummary, /s\.assets\?\.total/);
assert.match(adminCreators, /value===null\|\|value===undefined\|\|value===""/);
assert.match(adminTerminal, /Assets erfasst/);
assert.doesNotMatch(adminTerminal, /data\.assets\?\.approved \|\| 0/);
assert.match(page, /ASSETS GESAMT/);
assert.match(page, /Kein Freigabestatus gespeichert/);
console.log("ADMIN_CONTROL_CENTER_TEST_PASS");
