import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { normalizeAudioPreset } from "../src/modules.js";
import { validateUniversalBundleConfig } from "../src/universal-builder.js";

const audio = { preset_name: "Mein Stream", master: 80, voice: 85, game: 65, soundboard: 70 };
assert.deepEqual(normalizeAudioPreset(audio), audio);
assert.equal(normalizeAudioPreset({ ...audio, master: 101 }), null);
assert.equal(normalizeAudioPreset({ ...audio, voice: 1.5 }), null);
assert.equal(normalizeAudioPreset({ ...audio, extra: true }), null);
assert.equal(normalizeAudioPreset({ ...audio, preset_name: "\u0000bad" }), null);

const bundle = {
  design_key: "blitze",
  platforms: ["obs", "twitch"],
  elements: [{
    id: "title_1",
    type: "text",
    platform: "obs",
    text: "CFS ZOCKT",
    position: { x: 10, y: 20 },
    size: { width: 640, height: 120 }
  }],
  settings: { format: "landscape", accent: "#20c7ff" }
};
assert.equal(validateUniversalBundleConfig(bundle), bundle);
assert.equal(validateUniversalBundleConfig({ ...bundle, platforms: ["obs", "obs"] }), null);
assert.equal(validateUniversalBundleConfig({ ...bundle, elements: [{ ...bundle.elements[0], source_url: "https://external.example/image.png" }] }), null);
assert.equal(validateUniversalBundleConfig({ ...bundle, elements: Array.from({ length: 25 }, (_, index) => ({ ...bundle.elements[0], id: `item_${index}` })) }), null);

const modules = await readFile(new URL("../src/modules.js", import.meta.url), "utf8");
assert.match(modules, /AUDIO_PRESET_VERSION_CONFLICT/);
assert.match(modules, /creator_projects[\s\S]+for update/);
assert.match(modules, /version=version\+1/);
const builder = await readFile(new URL("../src/universal-builder.js", import.meta.url), "utf8");
assert.match(builder, /and version=\$5 returning/);
assert.match(builder, /and version=\$4 returning/);
assert.match(builder, /BUNDLE_VERSION_CONFLICT/);
assert.match(builder, /validateUniversalBundleConfig/);
const toolProjects = await readFile(new URL("../src/tool-projects.js", import.meta.url), "utf8");
assert.match(toolProjects, /PROJECT_VERSION_CONFLICT/);
assert.match(toolProjects, /and version=\$6 returning/);
assert.match(toolProjects, /deleteToolProject\(req,kind,id,body=\{\}\)/);
const projects = await readFile(new URL("../src/projects.js", import.meta.url), "utf8");
assert.match(projects, /INVALID_PROJECT_VERSION/);
assert.match(projects, /version = version \+ 1/);
assert.match(projects, /PROJECT_VERSION_CONFLICT/);
assert.match(projects, /deleteProject\(req, id, body = \{\}\)/);
const audioPage = await readFile(new URL("../assets/js/page-audio-studio.js", import.meta.url), "utf8");
assert.match(audioPage, /expected_version:audioVersion/);
const widgetPage = await readFile(new URL("../assets/js/widget-studio.js", import.meta.url), "utf8");
const widgetMarkup = await readFile(new URL("../pages/widget-studio.html", import.meta.url), "utf8");
const renderCreateStart = widgetPage.indexOf("function renderCreate(){");
const renderCreateEnd = widgetPage.indexOf("async function createWidget(", renderCreateStart);
assert(renderCreateStart >= 0 && renderCreateEnd > renderCreateStart, "Widget create renderer should remain inspectable");
const renderCreate = widgetPage.slice(renderCreateStart, renderCreateEnd);
assert(!/id=\"wsTemplateGrid\"/.test(widgetMarkup), "The current widget page intentionally has no legacy template grid");
assert.match(renderCreate, /const d=def\(\),grid=\$\(\"#wsTemplateGrid\"\)[\s\S]*?if\(!grid\)return;[\s\S]*?\$\(\"#wsTemplateHeading\"\)\.textContent=/, "Legacy template renderer must stop safely when its old surface is absent");
assert.match(renderCreate, /const availableTypes=\$\(\"#wsAvailableTypes\"\);if\(availableTypes\)availableTypes\.textContent=/, "Optional availability label must not break widget type rendering");
const scenePage = await readFile(new URL("../assets/js/scene-studio.js", import.meta.url), "utf8");
const sceneSaveStart = scenePage.indexOf("async function save(){");
const sceneSaveEnd = scenePage.indexOf("async function publish(", sceneSaveStart + 1);
assert(sceneSaveStart >= 0 && sceneSaveEnd > sceneSaveStart, "Scene save path should remain inspectable");
const sceneSave = scenePage.slice(sceneSaveStart, sceneSaveEnd);
assert.match(sceneSave, /configSnapshot=clone\(state\.config\)/, "Scene save must capture an immutable request snapshot");
assert.match(sceneSave, /expected_version:expectedVersion/, "Scene save must retain optimistic revision checking");
assert.match(sceneSave, /changedDuringSave[\s\S]*?state\.dirty=true/, "Scene save must retain edits made while the request is pending");
assert.doesNotMatch(sceneSave, /await load\(\)/, "Scene save must not reload and overwrite unsaved in-flight edits");
const audioMixer = await readFile(new URL("../assets/js/audio-mixer-studio-v1.js", import.meta.url), "utf8");
assert.match(audioMixer, /mixRevision\+\+/);
assert.match(audioMixer, /revision\s*!==\s*mixRevision[\s\S]*?Der Upload enthält den vorherigen Mix/);
const audioBrowserTest = await readFile(new URL("../scripts/test-audio-mixer-browser.mjs", import.meta.url), "utf8");
assert.match(audioBrowserTest, /__resolveMixUpload[\s\S]*?vorherigen Mix[\s\S]*?audio_asset=11111111/);
const server = await readFile(new URL("../server.js", import.meta.url), "utf8");
assert.match(server, /modules\/audio_studio\/state/);
assert.match(server, /universal-builder\/bundles/);
assert.match(server, /deleteProject\(req, decodeURIComponent\(projectMatch\[1\]\), await readJson\(req\)\)/);

console.log("Creator studio contracts: canonical audio upsert/version conflicts and atomic Universal Builder bundle revisions passed.");
