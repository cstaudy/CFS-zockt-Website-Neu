import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { validateUniversalBundleConfig } from "../src/universal-builder.js";

const source = await readFile(new URL("../assets/js/cfs-r69-templates.js", import.meta.url), "utf8");
const context = { window: {} };
vm.runInNewContext(source, context, { filename: "cfs-r69-templates.js" });
const templates = context.window.CFSR69Templates;
const catalog = JSON.parse(await readFile(new URL("../assets/data/cfs-design-library.json", import.meta.url), "utf8"));
const families = new Map(catalog.designs_list.map(design => [design.id, new Set(design.variants.map(variant => variant.id))]));
const styles = new Set(["Neon", "Minimal", "Warm", "Taktisch"]);
const dimensions = { landscape: [1920, 1080], vertical: [1080, 1920], square: [1080, 1080] };

const requiredNewIds = ["gaming-esports", "minimal-overlay", "cozy-lifestyle", "retro-pixel", "elegant-premium", "futuristic-command", "podcast-multicam", "just-chatting", "youtube-channel-banner", "twitch-channel-banner", "video-thumbnail", "social-announcement"];
assert.equal(templates.length, 26, "The 14 existing templates and 12 Builder 2.0 additions must remain available.");
assert.equal(new Set(templates.map(template => template.id)).size, 26, "Template IDs must remain unique.");
assert.equal(new Set(templates.map(template => template.layout)).size, 26, "Each template keeps its own composition.");
for (const id of requiredNewIds) assert(templates.some(template => template.id === id), `Missing requested Builder 2.0 template: ${id}`);
for (const template of templates) {
  assert(styles.has(template.style), `${template.id}: style filter category is missing.`);
  assert(families.get(template.design_family)?.has(template.color_variant), `${template.id}: unknown CFS family/color variant.`);
  assert.equal(template.version, 2, `${template.id}: versioned static template contract changed.`);
  assert(template.elements.length > 0 && template.elements.length <= 24, `${template.id}: invalid element count.`);
  assert.equal(template.transparency === 1, template.background === "transparent", `${template.id}: transparency/background mismatch.`);
  const [canvasWidth, canvasHeight] = dimensions[template.format];
  const rectangles = template.elements.map(element => {
    assert(element.position.x >= 0 && element.position.x <= 1000, `${template.id}/${element.role}: X position is outside the builder canvas.`);
    assert(element.position.y >= 0 && element.position.y <= 1000, `${template.id}/${element.role}: Y position is outside the builder canvas.`);
    const rect = { left: element.position.x / 10, top: element.position.y / 10, width: element.size.width / canvasWidth * 100, height: element.size.height / canvasHeight * 100 };
    assert(rect.left + rect.width <= 100.01, `${template.id}/${element.role}: element exceeds right canvas edge.`);
    assert(rect.top + rect.height <= 100.01, `${template.id}/${element.role}: element exceeds bottom canvas edge.`);
    for (const value of [element.text, element.subtitle]) assert(!/cfs[\s_-]*zockt/i.test(value || ""), `${template.id}: brand is embedded in editable sample copy.`);
    return { ...rect, role: element.role };
  });
  for (let i = 0; i < rectangles.length; i++) for (let j = i + 1; j < rectangles.length; j++) {
    const a = rectangles[i], b = rectangles[j];
    const overlapWidth = Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left);
    const overlapHeight = Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top);
    assert(!(overlapWidth > 0.4 && overlapHeight > 0.4), `${template.id}: ${a.role} overlaps ${b.role}.`);
  }
  const candidate = {
    design_key: "blitze", platforms: ["obs"],
    elements: template.elements.map((element, index) => ({
      id: `r69_${template.id}_test_${index}`, type: String(element.key || "text").slice(0, 80), platform: "obs",
      position: element.position, size: element.size, text: element.text || element.label || "",
      subtitle: element.subtitle || "", r69_role: element.role || "content", enabled: true
    })),
    settings: { format: template.format, transparency: template.transparency, cfs_design_id: template.design_family, cfs_design_color: template.color_variant }
  };
  assert.equal(validateUniversalBundleConfig(candidate), candidate, `${template.id}: version 2 output must pass the existing persistence validator.`);
}
const legacyProject = {
  design_key: "blitze", platforms: ["obs"],
  elements: [{ id: "legacy_title", type: "text", platform: "obs", position: { x: 10, y: 20 }, size: { width: 640, height: 120 }, text: "Existing project" }],
  settings: { format: "landscape", accent: "#20c7ff" }
};
assert.equal(validateUniversalBundleConfig(legacyProject), legacyProject, "Existing projects without version 2 CFS fields remain valid.");
console.log(`R69 professional template contract passed: ${templates.length} unique layouts (14 retained + 12 additions), CFS family/color mapping, transparent overlays, in-canvas elements, no text branding, version 2 validator compatibility, and legacy project compatibility.`);
