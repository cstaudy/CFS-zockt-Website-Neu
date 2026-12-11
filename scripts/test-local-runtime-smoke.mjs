import assert from "node:assert/strict";
import { once } from "node:events";
import { spawn } from "node:child_process";
import net from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);

function freePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const port = probe.address().port;
      probe.close(error => error ? reject(error) : resolve(port));
    });
  });
}

async function get(base, path) {
  const response = await fetch(`${base}${path}`, { signal: AbortSignal.timeout(4000) });
  return { response, body: await response.text() };
}

const port = await freePort();
const base = `http://127.0.0.1:${port}`;
const child = spawn(process.execPath, ["server.js"], {
  cwd: fileURLToPath(root),
  env: { ...process.env, PORT: String(port), DATABASE_URL: "", SESSION_SECRET: "" },
  stdio: ["ignore", "pipe", "pipe"]
});
let stdout = "";
let stderr = "";
let spawnError;
child.stdout.on("data", chunk => { stdout += chunk.toString(); });
child.stderr.on("data", chunk => { stderr += chunk.toString(); });
child.on("error", error => { spawnError = error; });

try {
  let health;
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      health = await get(base, "/api/health");
      break;
    } catch {
      await delay(100);
    }
  }
  assert.ok(health, `Local server did not become ready. error=${spawnError?.message || "none"} stdout=${stdout} stderr=${stderr}`);
  assert.equal(health.response.status, 200);
  assert.equal(JSON.parse(health.body).ok, true);

  const tiktokVerification = await get(base, "/tiktokILFZkTytsqnXMDfhoe9ZXPaC1QNSYhgw.txt");
  assert.equal(tiktokVerification.response.status, 200, "TikTok URL-prefix verification file must be publicly served");
  const verificationSource = await import("node:fs/promises").then(module => module.readFile(new URL("../tiktokILFZkTytsqnXMDfhoe9ZXPaC1QNSYhgw.txt", import.meta.url), "utf8"));
  assert.equal(tiktokVerification.body, verificationSource, "served verification file must match TikTok's downloaded file");

  const pages = new Map();
  for (const path of ["/", "/pages/admin-creators.html", "/pages/shop.html"]) {
    const page = await get(base, path);
    assert.equal(page.response.status, 200, `${path} must be served by the running app`);
    assert.ok(page.body.includes("<html"), `${path} must contain HTML`);
    pages.set(path, page.body);
  }
  assert.match(pages.get("/pages/admin-creators.html"), /<title>Admin Control Center \| cfs_zockt<\/title>/,
    "admin creator route must serve its own document");
  assert.match(pages.get("/pages/shop.html"), /<title>Creator Shop \| cfs_zockt<\/title>/,
    "shop route must serve its own document");
  assert.match(pages.get("/pages/shop.html"), /cfs-technical-shop-catalog/,
    "shop route must include the technical catalog runtime");
  assert.doesNotMatch(pages.get("/pages/shop.html"), /class=["'][^"']*public-home/,
    "shop route must not silently serve the public homepage");

  const catalog = await get(base, "/api/public/shop/catalog");
  assert.equal(catalog.response.status, 503, "catalog must remain unavailable without a configured database");
  assert.equal(JSON.parse(catalog.body).error, "SHOP_CATALOG_READ_FAILED");
} finally {
  if (!child.killed) child.kill("SIGTERM");
  await Promise.race([once(child, "exit"), delay(1500)]);
  if (!child.killed && child.exitCode === null) child.kill();
}

console.log("Local runtime smoke: running server served home/admin/shop pages, health passed and DB-less catalog stayed honestly unavailable.");
