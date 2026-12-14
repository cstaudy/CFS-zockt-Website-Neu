"use strict";

const { cp, mkdir, readFile, readdir, writeFile } = require("node:fs/promises");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { createRequire } = require("node:module");
const { stageLauncherBrandAsset, verifyRendererAssets } = require("../src/package-assets.js");

const launcherRoot = path.resolve(__dirname, "..");
const repoRoot = path.resolve(launcherRoot, "..");
const localRequire = createRequire(path.join(launcherRoot, "package.json"));
const electronPackage = localRequire.resolve("electron/package.json");
const electronVersion = localRequire(electronPackage).version;
const electronDist = path.join(path.dirname(electronPackage), "dist");
const appFiles = ["main.js", "preload.js", "renderer", "src"];

function parseOutputDirectory(argv) {
  const flagIndex = argv.indexOf("--out");
  const output = flagIndex >= 0 ? argv[flagIndex + 1] : process.env.CFS_LAUNCHER_TEST_BUILD_DIR;
  if (!output || !path.isAbsolute(output)) {
    throw new Error("Gib mit --out einen neuen absoluten Ordner für den lokalen Testbuild an.");
  }
  const resolved = path.resolve(output);
  const relative = path.relative(repoRoot, resolved);
  if (!relative.startsWith("..") && !path.isAbsolute(relative)) {
    throw new Error("Der Testbuild muss außerhalb des Git-Repositories liegen.");
  }
  return resolved;
}

async function listFiles(directory, relative = "") {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const childRelative = path.join(relative, entry.name);
    const absolute = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`Unerwarteter Symlink im Testbuild: ${childRelative}`);
    if (entry.isDirectory()) files.push(...await listFiles(absolute, childRelative));
    else if (entry.isFile()) files.push(childRelative);
  }
  return files;
}

async function sha256(file) {
  return createHash("sha256").update(await readFile(file)).digest("hex");
}

async function build() {
  if (process.platform !== "win32") throw new Error("Der lokale Launcher-Testbuild ist nur für Windows vorgesehen.");
  const output = parseOutputDirectory(process.argv.slice(2));
  const { access } = localRequire("node:fs/promises");
  await access(path.join(electronDist, "electron.exe"));
  try { await access(output); throw new Error("Der Zielordner existiert bereits; vorhandene Dateien werden nicht überschrieben."); }
  catch (error) { if (error.code !== "ENOENT") throw error; }

  try {
    await cp(electronDist, output, { recursive: true, errorOnExist: true, force: false });
    const appDirectory = path.join(output, "resources", "app");
    await mkdir(appDirectory, { recursive: false });
    for (const file of appFiles) {
      await cp(path.join(launcherRoot, file), path.join(appDirectory, file), { recursive: true, errorOnExist: true, force: false });
    }
    const packageResourcesDirectory = path.dirname(appDirectory);
    await stageLauncherBrandAsset(repoRoot, packageResourcesDirectory);
    const verifiedRendererAssets = await verifyRendererAssets(appDirectory, packageResourcesDirectory);
    await writeFile(path.join(appDirectory, "package.json"), `${JSON.stringify({ name: "cfs-zockt-launcher-local-test", version: "0.1.0", private: true, main: "main.js" }, null, 2)}\n`, { flag: "wx" });
    await writeFile(path.join(output, "CFS-LOCAL-TEST.txt"), [
      "CFS_ZOCKT LAUNCHER · LOKALER TESTBUILD",
      `Electron ${electronVersion}`,
      "Nur lokale persönliche Prüfung. Kein öffentliches Release und keine Signatur.",
      "Start: electron.exe",
      "OBS: nur lokaler Read-only-Handshake. Keine Szenen-/Quellenschreibaktionen."
    ].join("\r\n") + "\r\n", { flag: "wx" });

    const files = await listFiles(output);
    const manifestLines = [];
    for (const relative of files) {
      const digest = await sha256(path.join(output, relative));
      manifestLines.push(`${digest}  ${relative.replaceAll(path.sep, "/")}`);
    }
    await writeFile(path.join(output, "SHA256_MANIFEST.txt"), manifestLines.join("\r\n") + "\r\n", { flag: "wx" });
    await access(path.join(output, "electron.exe"));
    await access(path.join(appDirectory, "main.js"));
    await access(path.join(appDirectory, "renderer", "index.html"));
    console.log(JSON.stringify({ ok: true, target: output, electron: electronVersion, packagedFiles: files.length, verifiedRendererAssets: verifiedRendererAssets.length, launch: path.join(output, "electron.exe"), manifest: path.join(output, "SHA256_MANIFEST.txt"), publicRelease: false }, null, 2));
  } catch (error) {
    // Keep partial output for inspection rather than deleting a directory that may
    // have been replaced or modified by the user after a failed build.
    throw error;
  }
}

build().catch(error => { console.error(`Local Launcher test build failed: ${error.message}`); process.exitCode = 1; });
