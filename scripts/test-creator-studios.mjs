import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import vm from "node:vm";
import { normalizeAudioPreset } from "../src/modules.js";
import { validateUniversalBundleConfig } from "../src/universal-builder.js";
import { validatePanelSet } from "../src/panel-sets.js";
import { registry as widgetRegistry } from "../src/widget-adapter.js";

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
const emptyCanvas={design_key:"blitze",platforms:["obs"],elements:[],settings:{format:"landscape",canvas_mode:"freeform"}};
assert.equal(validateUniversalBundleConfig(emptyCanvas),emptyCanvas,"A saved freeform canvas may start with no layers.");
const styledCanvas={design_key:"blitze",platforms:["obs"],elements:[{id:"ub2_text_1",type:"text_layer",platform:"obs",text:"Hello",position:{x:80,y:120},size:{width:720,height:140},rotation:12,opacity:.8,fill:"#f4f8ff",border_color:"#20c7ff",border_width:2}],settings:{format:"landscape",canvas_mode:"freeform",background_source:"/assets/uploads/test-image.webp"}};
assert.equal(validateUniversalBundleConfig(styledCanvas),styledCanvas,"Freeform layer styling and an account media path should persist.");
assert.equal(validateUniversalBundleConfig({...styledCanvas,elements:[{...styledCanvas.elements[0],rotation:181}]}),null,"Layer rotation must stay bounded.");
assert.equal(validateUniversalBundleConfig({...styledCanvas,settings:{...styledCanvas.settings,background_source:"https://example.test/image.png"}}),null,"Background media must remain same-origin and local.");
const builderPage=await readFile(new URL("../pages/universal-builder.html",import.meta.url),"utf8");
assert.match(builderPage,/id="ub2AddText"[\s\S]*id="ub2AddRect"[\s\S]*id="ub2AddCircle"/,"The blank canvas exposes text and shape tools.");
const ub2Source=await readFile(new URL("../assets/js/universal-builder.js",import.meta.url),"utf8");
assert.match(ub2Source,/function addFreeformLayer/);
assert.match(ub2Source,/settings\.background_source/);
assert.match(ub2Source,/rotation/);
assert.match(ub2Source,/t.elements.length>64/,"Existing templates can use the expanded 64-layer capacity.");
assert.match(ub2Source,/ub2-shape-layer[\s\S]*ub2-image-layer/);
const designCatalog = JSON.parse(await readFile(new URL("../assets/data/cfs-design-library.json", import.meta.url), "utf8"));
assert.equal(designCatalog.kind, "cfs-design-library");
assert.equal(designCatalog.designs_list.length, 31);
assert.equal(designCatalog.designs_list.reduce((sum, design) => sum + design.variants.length, 0), 496);
assert.deepEqual(designCatalog.designs_list.map(design => design.id), [...new Set(designCatalog.designs_list.map(design => design.id))]);
for (const design of designCatalog.designs_list) {
  assert.match(design.id, /^[a-z0-9]+$/);
  await access(new URL(`../${design.background.slice(1)}`, import.meta.url));
  assert.equal(design.variants.length, 16, `${design.id} must retain all provided color variants`);
  for (const variant of design.variants) await access(new URL(`../${variant.preview.slice(1)}`, import.meta.url));
}
const libraryUi = await readFile(new URL("../assets/js/cfs-design-library.js", import.meta.url), "utf8");
const libraryCss = await readFile(new URL("../assets/css/cfs-design-library.css", import.meta.url), "utf8");
const streamMaker = await readFile(new URL("../assets/js/stream-maker.js", import.meta.url), "utf8");
const streamMakerCore = await readFile(new URL("../assets/js/stream-maker-core.js", import.meta.url), "utf8");
const streamMakerPage = await readFile(new URL("../pages/stream-maker.html", import.meta.url), "utf8");
const libraryBuilderBrowser = await readFile(new URL("../assets/js/universal-builder.js", import.meta.url), "utf8");
const libraryIntegration = await readFile(new URL("../assets/js/cfs-design-studio-integration.js", import.meta.url), "utf8");
assert.match(libraryUi, /data-design/);
assert.match(libraryUi, /data-color/);
assert.match(libraryUi, /data-design-grid/);
assert.match(libraryUi, /data-variant-grid/);
assert.match(libraryUi, /data-preview/);
assert.match(libraryUi, /data-apply/);
assert.match(libraryUi, /data-default/);
assert.match(libraryUi, /data-reset/);
assert.match(libraryUi, /cfs\.designLibrary\.default\.v1/);
assert.match(libraryCss, /@media\s*\(max-width:\s*640px\)/);
assert.match(streamMakerPage, /id="cfsDesignLibrary"/);
assert.match(streamMaker, /applyLibraryChoice/);
assert.match(streamMaker, /library_design/);
assert.match(streamMakerCore, /b\.library_design/);
assert.match(streamMakerCore, /cfsColorIds\.has\(raw\.library_color\)/);
assert.match(streamMakerCore, /backgrounds\/\$\{b\.library_design\}\/\$\{b\.library_color\}\.webp/);
assert.match(streamMakerCore, /libraryScale/);
assert.match(streamMakerCore, /libraryLocked/);
assert.match(libraryBuilderBrowser, /cfs_design_id/);
assert.match(libraryBuilderBrowser, /backgrounds\/\$\{v\.libraryId\}\/\$\{v\.libraryColor\}\.webp/);
assert.match(libraryBuilderBrowser, /cfs_background_scale/);
assert.match(libraryBuilderBrowser, /backgroundSize/);
assert.match(libraryIntegration, /data-cfs-design-library/);
const librarySettings = { ...bundle, settings: { ...bundle.settings, cfs_design_id: "blitze", cfs_design_color: "blau" } };
assert.equal(validateUniversalBundleConfig(librarySettings), librarySettings, "an allowlisted CFS design and color are valid settings");
assert.equal(validateUniversalBundleConfig({ ...bundle, settings: { ...bundle.settings, cfs_design_id: "../../secret", cfs_design_color: "blau" } }), null,
  "unknown or unsafe design IDs must fail server validation");
assert.equal(validateUniversalBundleConfig({ ...bundle, settings: { ...bundle.settings, cfs_design_id: "blitze", cfs_design_color: "rainbow" } }), null,
  "unknown color IDs must fail server validation");
assert.equal(validateUniversalBundleConfig({ ...bundle, settings: { ...bundle.settings, cfs_design_id: "blitze" } }), null,
  "a design selection must include a valid color variant");
assert.equal(validateUniversalBundleConfig({ ...bundle, platforms: ["obs", "obs"] }), null);
assert.equal(validateUniversalBundleConfig({ ...bundle, elements: [{ ...bundle.elements[0], source_url: "https://external.example/image.png" }] }), null);
assert.equal(validateUniversalBundleConfig({ ...bundle, elements: Array.from({ length: 64 }, (_, index) => ({ ...bundle.elements[0], id: `item_${index}` })) })?.elements.length, 64, "64 layers are accepted.");
assert.equal(validateUniversalBundleConfig({ ...bundle, elements: Array.from({ length: 65 }, (_, index) => ({ ...bundle.elements[0], id: `item_${index}` })) }), null);
const widgetId = "11111111-1111-4111-8111-111111111111";
assert.equal(validateUniversalBundleConfig({ ...bundle, widget_refs: [widgetId] }).widget_refs[0], widgetId,
  "bundle may retain an owner-validated Widget Studio reference");
assert.equal(validateUniversalBundleConfig({ ...bundle, widget_refs: ["not-a-widget-id"] }), null);
assert.equal(validateUniversalBundleConfig({ ...bundle, widget_refs: Array.from({ length: 13 }, (_, index) => `11111111-1111-4111-8111-${String(index + 1).padStart(12, "0")}`) }), null);
const builderSource = await readFile(new URL("../src/universal-builder.js", import.meta.url), "utf8");
const bridge = await readFile(new URL("../assets/js/universal-builder.js", import.meta.url), "utf8");
const integration = await readFile(new URL("../assets/js/cfs-design-studio-integration.js", import.meta.url), "utf8");
assert.match(builderSource, /where account_id=\$1 and kind='widget'.*id=any\(\$2::uuid\[\]\)/,
  "bundle widget references must be resolved only against the authenticated account");
assert.match(bridge, /createWidget\(name\).*widget_type:'obs_overlay'.*template_key:'blank'/,
  "Design Studio must create a blank project through the existing Widget Studio API");
assert.match(integration, /widget-studio\.html\?widget=.*from=design-studio&embed=design-studio/,
  "bundle references must mount the existing Widget Studio editor in the shared workspace");
assert.match(integration, /event\.origin !== location\.origin \|\| event\.source !== editorFrame\.contentWindow/,
  "embedded editor messages must be limited to the expected same-origin frame");
assert.doesNotMatch(integration, /target=["']_blank["']/,
  "bundle widget editing must stay in the shared workspace");
const panelSet={platform:"twitch",name:"Mein Panels",description:"Eigene Panels",style:"platform",accent:"#9146ff",logo_asset_id:null,logo_position:"left",design_variant:"classic",items:[{panel_type:"about",title:"ÜBER MICH",body:"Gaming und Community",order:0,overrides:{},generated_media_id:null}]};
assert.equal(validatePanelSet(panelSet).items[0].panel_type,"about");
assert.equal(validatePanelSet({...panelSet,items:[{...panelSet.items[0],panel_type:"unsupported"}]}),null);
assert.equal(validatePanelSet({...panelSet,items:[{...panelSet.items[0],generated_media_id:"bad-id"}]}),null);
assert.equal(validatePanelSet({...panelSet,items:[{...panelSet.items[0],overrides:{script:"unsafe"}}]}),null);
assert.match(builderSource, /id=any\(\$2::uuid\[\]\)/, "widget refs must be owner-scoped in SQL");
const panelBackend=await readFile(new URL("../src/panel-sets.js",import.meta.url),"utf8");
const panelServer=await readFile(new URL("../server.js",import.meta.url),"utf8");
assert.match(panelBackend,/creator_projects\(account_id,kind,name,data\)/);
assert.match(panelBackend,/account_id=\$1 and id=any\(\$2::uuid\[\]\) for key share/);
assert.match(panelBackend,/version=\$5 returning/);
assert.match(panelServer,/api\/creator\/widget-studio\/panel-sets/);
assert.equal(widgetRegistry.find(item=>item.key==="twitch_chat")?.available,false,
  "chat is explicitly disabled until a real authorized data pipeline is enabled");
const widgetUi=await readFile(new URL("../assets/js/widget-studio.js",import.meta.url),"utf8");
assert.match(widgetUi,/const unavailable=state\.registryMap\[b\.dataset\.widgetType\]\?\.available===false;if\(unavailable\)\{b\.disabled=true;b\.setAttribute\('aria-disabled','true'\).*Datenquelle nicht aktiviert/s,
  "unavailable provider widgets are visibly disabled in the creator UI");
assert.match(widgetUi,/registry\.find\(d=>d\.available!==false\)\|\|registry\[0\]/,
  "platform changes default to an enabled widget when one exists");
const assetsSource=await readFile(new URL("../src/assets.js",import.meta.url),"utf8");
const builderBrowser=await readFile(new URL("../assets/js/universal-builder.js",import.meta.url),"utf8");
assert.match(assetsSource,/return \{ ok: true, asset: asset\(result\.rows\[0\]\) \}/,
  "successful asset uploads must match the Builder's strict ok:true response contract");
assert.match(builderBrowser,/validSuccess\(response,data\)/);
const responseContractSource=await readFile(new URL("../assets/js/cfs-api-response-contract.js",import.meta.url),"utf8");
const responseContext={};responseContext.globalThis=responseContext;vm.runInNewContext(responseContractSource,responseContext);
assert.equal(responseContext.CFSApiResponseContract.validSuccess({ok:true,status:201},{ok:true,asset:{id:"synthetic"}}),true);
for(const status of [401,403,413,500])assert.equal(responseContext.CFSApiResponseContract.validSuccess({ok:false,status},{error:"SYNTHETIC"}),false,`HTTP ${status} must not be treated as a successful upload`);
for(const body of [null,[],"<html>",{ok:false},{asset:{id:"synthetic"}}])assert.equal(responseContext.CFSApiResponseContract.validSuccess({ok:true,status:200},body),false,"malformed or incomplete success response must fail closed");
assert.match(builderBrowser,/if\(response\.status===401\)expireBuilderSession\(\)/);
assert.match(builderBrowser,/if\(status===403\)/);assert.match(builderBrowser,/status===413/);assert.match(builderBrowser,/status>=500/);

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
assert.match(widgetPage, /designStudioEmbed&&window\.parent!==window\)window\.parent\.postMessage\(\{type:"cfs:widget-saved",widgetId\},location\.origin\)/,
  "successful embedded saves must notify the parent using the exact same origin");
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
