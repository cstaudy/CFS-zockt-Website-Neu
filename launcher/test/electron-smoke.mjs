import assert from "node:assert/strict";
import { createServer } from "node:http";
import { access, cp, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const require = createRequire(import.meta.url);
const launcherRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const mainPath = path.join(launcherRoot, "main.js");
const electronPackageRoot = path.dirname(require.resolve("electron/package.json"));
const packagedBuildInput = process.env.CFS_LAUNCHER_TEST_BUILD_DIR || "";
const packagedBuild = packagedBuildInput ? path.resolve(packagedBuildInput) : null;
const deviceId = "123e4567-e89b-42d3-a456-426614174000";
const deviceToken = "cfsd_synthetic-device-token.synthetic-signature";

function json(res, status, body) {
  const raw = JSON.stringify(body);
  res.writeHead(status, { "content-type": "application/json", "content-length": Buffer.byteLength(raw) });
  res.end(raw);
}

function cleanDiagnostic(value) {
  return String(value)
    .replace(/C:[\\/]Users[\\/][^\\/\s]+[\\/]AppData[\\/]Local[\\/]Temp[\\/]cfs-zockt-[^\\/\s]+/gi, "[TEMP_ARTIFACT]")
    .replace(/C:[\\/]Users[\\/][^\\/\s]+/gi, "[USER_PATH]")
    .replace(/[\r\n\t]+/g, " ")
    .slice(0, 12000);
}

async function verifyBuildManifest(buildDirectory) {
  const manifestPath = path.join(buildDirectory, "SHA256_MANIFEST.txt");
  const entries = (await readFile(manifestPath, "utf8")).split(/\r?\n/).filter(Boolean);
  assert.ok(entries.length > 0, "Packaged test build manifest must not be empty");
  const verified = new Set();
  for (const entry of entries) {
    const match = entry.match(/^([a-f0-9]{64})  (.+)$/i);
    assert.ok(match, "Manifest entry must have SHA-256 and a relative file path");
    const file = path.resolve(buildDirectory, ...match[2].split(/[\\/]/));
    const relative = path.relative(buildDirectory, file);
    assert.ok(relative && relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative), "Manifest path must stay inside the test build");
    const actual = createHash("sha256").update(await readFile(file)).digest("hex");
    assert.equal(actual, match[1].toLowerCase(), `Manifest hash mismatch: ${match[2]}`);
    verified.add(match[2].replaceAll("\\", "/"));
  }
  assert(verified.has("electron.exe"), "Manifest must cover the executable");
  assert(verified.has("resources/codex_handover/brand/cfs-zockt-mark-clean.png"), "Manifest must cover the approved launcher logo");
  return entries.length;
}

const server = createServer((req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host}`);
  if (url.pathname === "/api/launcher/devices/register" && req.method === "POST") {
    json(res, 201, {
      ok: true,
      device: { id: deviceId, user_code: "SMOKE-CODE", expires_at: new Date(Date.now() + 60_000).toISOString() },
      device_token: deviceToken,
      verification_url: `http://${req.headers.host}/pages/launcher-connect.html?code=SMOKE-CODE`,
      poll_after_seconds: 1
    });
    return;
  }
  if (url.pathname === "/api/launcher/heartbeat" && req.method === "POST") {
    json(res, 200, { ok: true, device: { id: deviceId, status: "active" } });
    return;
  }
  if (url.pathname === "/api/launcher/jobs" && req.method === "GET") {
    json(res, 200, { ok: true, jobs: [] });
    return;
  }
  json(res, 404, { error: "NOT_FOUND" });
});

const profile = await mkdtemp(path.join(tmpdir(), "cfs-zockt-electron-profile-"));
const stagedRoot = packagedBuild ? null : await mkdtemp(path.join(tmpdir(), "cfs-zockt-electron-dist-"));
const stagedDist = stagedRoot ? path.join(stagedRoot, "dist") : null;
let child;
try {
  if (packagedBuild) {
    assert.ok(path.isAbsolute(packagedBuild), "Packaged test build path must be absolute");
    const manifestFiles = await verifyBuildManifest(packagedBuild);
    await access(path.join(packagedBuild, "resources", "app", "renderer", "index.html"));
    await access(path.join(packagedBuild, "resources", "codex_handover", "brand", "cfs-zockt-mark-clean.png"));
    console.log(`Packaged launcher manifest PASS: ${manifestFiles} files verified.`);
  } else {
    await cp(path.join(electronPackageRoot, "dist"), stagedDist, { recursive: true });
  }
  const electronPath = path.join(packagedBuild || stagedDist, "electron.exe");
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const backendUrl = `http://127.0.0.1:${address.port}`;
  const environment = { ...process.env,
    CFS_LAUNCHER_SMOKE_TEST: "1",
    CFS_LAUNCHER_TEST_BACKEND_URL: backendUrl,
    CFS_LAUNCHER_TEST_USER_DATA: profile
  };
  delete environment.ELECTRON_RUN_AS_NODE;
  child = spawn(electronPath, packagedBuild ? [] : [mainPath, "--cfs-smoke-test"], {
    cwd: packagedBuild || launcherRoot,
    env: environment,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true
  });
  const stdout = [];
  const stderr = [];
  child.stdout.on("data", chunk => stdout.push(String(chunk)));
  child.stderr.on("data", chunk => stderr.push(String(chunk)));
  const exit = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("Electron smoke test timed out"));
    }, 45_000);
    child.once("error", error => { clearTimeout(timer); reject(error); });
    child.once("exit", (code, signal) => { clearTimeout(timer); resolve({ code, signal }); });
  });
  const passLine = stdout.join("").split(/\r?\n/).find(line => line.startsWith("ELECTRON_SMOKE_PASS "));
  if (exit.code !== 0 || !passLine) {
    const diagnostic = cleanDiagnostic(stderr.join(""));
    throw new Error(`Electron smoke failed (${exit.code ?? exit.signal}): ${diagnostic || "no PASS marker"}`);
  }
  const result = JSON.parse(passLine.slice("ELECTRON_SMOKE_PASS ".length));
  assert.equal(result.electron, "45.5.0");
  assert.equal(result.contextIsolation, true);
  assert.equal(result.nodeIntegration, false);
  assert.equal(result.sandbox, true);
  assert.equal(result.webSecurity, true);
  assert.equal(result.safeStorageAvailable, true);
  assert.equal(result.persistedPlaintextFree, true);
  assert.equal(result.rendererBridge, true);
  assert.equal(result.rendererNoRequire, true);
  assert.equal(result.localFile, true);
  assert.equal(result.ipcState, true);
  assert.equal(result.credentialCleared, true);
  console.log(`Electron smoke PASS: Electron ${result.electron}, Chromium ${result.chromium}, safeStorage/IPC/renderer checks passed.`);
} finally {
  if (child && child.exitCode === null) child.kill();
  await new Promise(resolve => server.close(() => resolve()));
  await rm(profile, { recursive: true, force: true });
  if (stagedRoot) await rm(stagedRoot, { recursive: true, force: true });
}
