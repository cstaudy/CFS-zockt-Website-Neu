import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const read = file => readFile(new URL(file, root), "utf8");
const [page, script, style, projects] = await Promise.all([
  read("pages/dashboard.html"),
  read("assets/js/cfs-project-overview.js"),
  read("assets/css/cfs-project-overview.css"),
  read("src/projects.js")
]);

assert.match(page, /id="creatorProjectsPanel"/);
assert.match(page, /id="creatorProjectCreateForm"/);
assert.match(page, /cfs-project-overview\.css/);
assert.match(page, /cfs-project-overview\.js/);
assert.match(script, /\/api\/creator\/projects\?limit=50/);
assert.match(script, /method: "POST"/);
assert.match(script, /mediaCount/);
assert.match(script, /export_status/);
assert.match(script, /WEITERBEARBEITEN/);
assert.match(style, /@media\(max-width:900px\)/);
assert.match(projects, /select id, kind, name, data, status, version, created_at, updated_at/);
assert.match(projects, /status <> 'archived'/);
console.log("CREATOR_PROJECT_OVERVIEW_TEST_PASS");
