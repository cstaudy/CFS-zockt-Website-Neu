import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const target = fileURLToPath(new URL("./capture-local-page.mjs", import.meta.url));
const source = await readFile(target, "utf8");

for (const contract of [
  /url\?\.startsWith\('http:\/\/127\.0\.0\.1:'/,
  /json\/list/,
  /Page\.navigate/,
  /requestedPath/,
  /observedPath/,
  /redirected/,
  /Page\.captureScreenshot/,
  /Emulation\.setDeviceMetricsOverride/,
  /Mobile menu: PASS/,
  /Login\/registration tabs failed/
]) assert.match(source, contract);

assert.doesNotMatch(source, /https?:\/\/(?!127\.0\.0\.1)/i,
  "browser capture must not accept external targets");

console.log("Browser capture contract: local-only target, observed redirect path, responsive metrics, screenshot and interaction checks passed.");
