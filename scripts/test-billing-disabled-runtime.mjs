import assert from "node:assert/strict";
import { createServer } from "node:net";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import pg from "pg";

const databaseUrl = String(process.env.DATABASE_URL || "");
const parsed = (() => { try { return new URL(databaseUrl); } catch { return null; } })();
if (process.env.CFS_CI_DATABASE_ACCEPTANCE !== "yes" || !parsed || !["127.0.0.1", "localhost", "::1"].includes(parsed.hostname)) {
  throw new Error("Billing runtime safety test requires an explicitly opted-in local PostgreSQL database.");
}
if (process.env.DATABASE_SSL !== "false" || process.env.NODE_ENV === "production") {
  throw new Error("Billing runtime safety test requires local non-production TLS configuration.");
}

const root = fileURLToPath(new URL("../", import.meta.url));
const port = await new Promise((resolve, reject) => {
  const listener = createServer();
  listener.once("error", reject);
  listener.listen(0, "127.0.0.1", () => {
    const selected = listener.address().port;
    listener.close(() => resolve(selected));
  });
});
const base = `http://127.0.0.1:${port}`;
const password = `BillingRuntime_${randomUUID()}`;
const email = `billing-runtime-${randomUUID()}@example.test`;
const server = spawn(process.execPath, ["scripts/start.js"], {
  cwd: root,
  env: {
    ...process.env,
    HOST: "127.0.0.1",
    PORT: String(port),
    APP_BASE_URL: base,
    MIGRATION_BASELINE_ON_START: "no",
    CFS_LOGIN_THROTTLE_SOCKET_MODE: "enabled"
  },
  stdio: ["ignore", "pipe", "pipe"]
});
let serverOutput = "";
for (const stream of [server.stdout, server.stderr]) stream.on("data", chunk => { serverOutput = (serverOutput + chunk.toString()).slice(-4000); });

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
async function request(method, path, { body, cookie } = {}) {
  const headers = { origin: base, accept: "application/json" };
  if (cookie) headers.cookie = cookie;
  if (body !== undefined) headers["content-type"] = "application/json";
  const response = await fetch(base + path, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(8000)
  });
  const text = await response.text();
  return {
    status: response.status,
    data: text ? JSON.parse(text) : {},
    cookie: response.headers.get("set-cookie")?.split(";")[0] || ""
  };
}

const pool = new pg.Pool({ connectionString: databaseUrl, ssl: false, max: 1 });
let accountId = null;
try {
  let ready = false;
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (server.exitCode !== null) throw new Error(`Server exited during startup: ${serverOutput}`);
    try {
      const response = await request("GET", "/api/ready");
      if (response.status === 200 && response.data.ok === true && response.data.checks?.database?.connected === true) { ready = true; break; }
    } catch {}
    await delay(125);
  }
  assert(ready, `Local server did not become ready: ${serverOutput}`);

  const created = await request("POST", "/api/account/register", { body: {
    email,
    password,
    display_name: "Synthetic Billing Runtime",
    terms_accepted: true,
    privacy_acknowledged: true,
    beta_acknowledged: true,
    age_18_confirmed: true
  } });
  assert.equal(created.status, 201, `Synthetic billing account failed: ${JSON.stringify(created.data)}`);
  accountId = created.data.account?.id || null;
  assert(accountId, "Synthetic billing account must return an ID");
  assert(created.cookie.startsWith("cfs_session="), "Synthetic billing account must return a session");

  const catalog = await request("GET", "/api/plans/catalog");
  assert.equal(catalog.status, 200);
  assert.equal(catalog.data.configured, false);
  assert.deepEqual(catalog.data.plans, []);

  const billing = await request("GET", "/api/creator/billing/status", { cookie: created.cookie });
  assert.equal(billing.status, 200);
  assert.equal(billing.data.configured, false);
  assert.equal(billing.data.subscription?.plan, "free");
  assert.equal(billing.data.subscription?.configured, false);
  assert.equal(billing.data.subscription?.status, "not_configured");
  assert.equal(billing.data.subscription?.access_active, false);

  const checkout = await request("POST", "/api/creator/billing/checkout", { cookie: created.cookie, body: { plan: "creator" } });
  assert.equal(checkout.status, 503);
  assert.equal(checkout.data.error, "BILLING_NOT_CONFIGURED");
  console.log("Billing runtime safety: PASS (catalog disabled, status fail-closed, checkout refused; synthetic account local-only).");
} finally {
  if (accountId) {
    try { await pool.query("delete from accounts where id=$1", [accountId]); } catch {}
  }
  await pool.end().catch(() => {});
  if (server.exitCode === null) server.kill();
}
