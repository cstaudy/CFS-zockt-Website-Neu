import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const merchDir = join(root, "assets", "img", "brand", "merch");
const merchAssets = [
  "cappys.webp", "jacke.webp", "jogginghose.webp", "shirt-blau-hinten.webp",
  "shirt-blau-vorne.webp", "shirt-schwarz-hinten.webp", "shirt-schwarz-vorne.webp",
  "tshirts.webp", "wollmuetze.webp"
];
const merchPage = readFileSync(join(root, "pages", "merch.html"), "utf8");
const shopCss = readFileSync(join(root, "assets", "css", "cfs-suite-v203.css"), "utf8");
const configurator = readFileSync(join(root, "scripts", "configure-local-platforms.ps1"), "utf8");
const pgAcceptance = readFileSync(join(root, "scripts", "test-pg18-windows.ps1"), "utf8");

for (const asset of merchAssets) {
  if (!existsSync(join(merchDir, asset))) throw new Error(`Missing merch concept asset: ${asset}`);
}
if (!/GEPLANT/.test(merchPage) || !/noch nicht bestellbar/i.test(merchPage)) {
  throw new Error("Merch page must keep all concepts unpublished and non-purchasable.");
}
if (/<button[^>]+(?:kaufen|bestellen|checkout)/i.test(merchPage) || /data-(?:checkout|purchase|cart)/i.test(merchPage)) {
  throw new Error("Merch page must not expose commerce actions.");
}
if (!/cfs-site-background-r110\.webp/.test(readFileSync(join(root, "assets", "css", "cfs-brand-v198.css"), "utf8"))) {
  throw new Error("Preferred CFS background is not wired in the active brand layer.");
}
if (!/cfs198-sidebar-w/.test(shopCss) || !/overflow-x:\s*clip/.test(shopCss)) {
  throw new Error("Desktop Creator Shop overflow guard is missing.");
}
if (!/ShowMobileLanPreparation/.test(configurator) || !/OBS_WRITE_ENABLED.*false/.test(configurator)) {
  throw new Error("Central configurator must retain LAN preparation and OBS read-only guard.");
}
if (!/CFS_PG18_WINDOWS_ACCEPTANCE/.test(pgAcceptance) || !/pg_dump\.exe/.test(pgAcceptance) || !/pg_restore\.exe/.test(pgAcceptance)) {
  throw new Error("Safe local PG18 dump/restore acceptance script is incomplete.");
}

console.log(`Auftrag 14.15 product acceptance: ${merchAssets.length} merch concepts present, commerce-off guard, brand background, shop overflow guard, PG18 restore script and read-only configurator checks passed.`);
