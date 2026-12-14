import assert from "node:assert/strict";
import { cp, mkdtemp, mkdir, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { stageLauncherBrandAsset, verifyRendererAssets } = require("../src/package-assets.js");
const launcherRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = path.resolve(launcherRoot, "..");
const tempRoot = await mkdtemp(path.join(os.tmpdir(), "cfs-launcher-package-assets-"));

try {
  const appDirectory = path.join(tempRoot, "resources", "app");
  const packageResourcesDirectory = path.dirname(appDirectory);
  const rendererDirectory = path.join(appDirectory, "renderer");
  await mkdir(rendererDirectory, { recursive: true });
  await cp(path.join(launcherRoot, "renderer"), rendererDirectory, { recursive: true });

  const brandPath = await stageLauncherBrandAsset(repoRoot, packageResourcesDirectory);
  const sourceHash = createHash("sha256").update(await readFile(path.join(repoRoot, brandPath))).digest("hex");
  const packagedHash = createHash("sha256").update(await readFile(path.join(packageResourcesDirectory, brandPath))).digest("hex");
  assert.equal(packagedHash, sourceHash, "Packaged mark must be byte-identical to the approved brand asset");

  const references = await verifyRendererAssets(appDirectory, packageResourcesDirectory);
  assert(references.some(item => item.target === "codex_handover/brand/cfs-zockt-mark-clean.png"), "The actual launcher HTML logo reference must resolve inside the package");
  assert(references.some(item => item.target === "app/renderer/styles.css"), "The launcher stylesheet must be present in the package");

  await rm(path.join(packageResourcesDirectory, brandPath));
  await assert.rejects(verifyRendererAssets(appDirectory, packageResourcesDirectory), /Missing renderer asset:.*cfs-zockt-mark-clean\.png/);
  console.log("Launcher package assets: approved logo identity, actual renderer references and missing-file failure detection passed.");
} finally {
  await rm(tempRoot, { recursive: true, force: true });
}
