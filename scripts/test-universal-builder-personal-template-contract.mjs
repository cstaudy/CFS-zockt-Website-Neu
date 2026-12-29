import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/universal-builder.js", import.meta.url), "utf8");
const server = await readFile(new URL("../server.js", import.meta.url), "utf8");
const section = (start, end) => {
  const from = source.indexOf(start), to = source.indexOf(end, from + start.length);
  assert(from >= 0 && to > from, `Missing implementation block ${start}.`);
  return source.slice(from, to);
};

const list = section("export async function builderState", "export async function saveBundle");
assert.match(list, /where account_id=\$1[\s\S]*?coalesce\(data->>'type',''\)='universal_template'/);
assert.match(list, /templates:templateRows\.rows\.map\(view\)/);

const save = section("export async function savePersonalTemplate", "export async function renamePersonalTemplate");
assert.match(save, /account\(req\)/);
assert.match(save, /insert into creator_projects\(account_id,kind,name,data\) values\(\$1,'design',\$2,\$3::jsonb\)/);
assert.match(save, /type:"universal_template"/);
assert.match(save, /validateUniversalBundleConfig/);

const rename = section("export async function renamePersonalTemplate", "export async function deletePersonalTemplate");
assert.match(rename, /where id=\$1 and account_id=\$2 and kind='design'[\s\S]*?data->>'type'='universal_template'[\s\S]*?version=\$5/);
const remove = section("export async function deletePersonalTemplate", "export async function renameBundle");
assert.match(remove, /where id=\$1 and account_id=\$2 and kind='design'[\s\S]*?data->>'type'='universal_template'[\s\S]*?version=\$3/);
assert.match(remove, /status='archived'/);
assert.match(server, /\/api\/creator\/universal-builder\/templates" && method === "POST"/);
assert.match(server, /personalTemplate&&method==="PATCH"/);
assert.match(server, /personalTemplate&&method==="DELETE"/);
assert.doesNotMatch(source, /CREATE TABLE|ALTER TABLE|DROP TABLE/i, "Personal template support must use the existing creator_projects schema.");

console.log("Universal Builder personal-template contract passed: account-scoped reads/writes, version checks, archive delete, validation, routes, and no schema migration.");
