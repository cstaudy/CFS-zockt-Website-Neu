import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const read = file => readFile(new URL(file, root), "utf8");
const [page, script, assets] = await Promise.all([
  read("pages/widget-studio.html"),
  read("assets/js/cfs-asset-download.js"),
  read("src/assets.js")
]);

assert.match(page, /cfs-asset-download\.css/);
assert.match(page, /cfs-asset-download\.js/);
assert.match(script, /\/api\/creator\/widget-studio\/assets/);
assert.match(script, /anchor\.download/);
assert.match(script, /MutationObserver/);
assert.match(assets, /validVideoSignature/);
assert.match(assets, /export async function deleteAsset/);
assert.match(assets, /asset_delete_storage_cleanup_failed/);
console.log("CREATOR_MEDIA_LIBRARY_TEST_PASS");
