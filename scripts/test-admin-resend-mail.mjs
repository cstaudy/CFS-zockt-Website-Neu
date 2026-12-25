import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { sendOwnerResendTest } from "../src/admin-test-mail.js";

const envNames = ["APP_BASE_URL", "RESEND_API_KEY", "MAIL_FROM"];
const saved = new Map(envNames.map(name => [name, process.env[name]]));

function auditPool() {
  const events = [];
  const client = {
    async query(sql, values = []) {
      if (sql === "begin" || sql === "commit" || sql === "rollback") return { rows: [] };
      if (sql.startsWith("select pg_advisory_xact_lock")) return { rows: [] };
      if (sql.startsWith("select id from audit_events")) {
        return { rows: events.filter(event => event.accountId === values[0] && event.name === values[1]).map(event => ({ id: event.id })) };
      }
      if (sql.startsWith("insert into audit_events")) {
        const event = { id: String(events.length + 1), accountId: values[0], name: values[1], metadata: JSON.parse(values[2]) };
        events.push(event);
        return { rows: [{ id: event.id }] };
      }
      throw new Error("Unexpected client query");
    },
    release() {}
  };
  return {
    events,
    async connect() { return client; },
    async query(sql, values = []) {
      if (!sql.startsWith("update audit_events")) throw new Error("Unexpected pool query");
      const event = events.find(item => item.id === values[0] && item.accountId === values[2] && item.name === values[3]);
      if (event) event.metadata = { ...event.metadata, ...JSON.parse(values[1]) };
      return { rowCount: event ? 1 : 0 };
    }
  };
}

try {
  const [serverSource, adminPage, adminScript, operationsSource] = await Promise.all([
    readFile(new URL("../server.js", import.meta.url), "utf8"),
    readFile(new URL("../pages/admin.html", import.meta.url), "utf8"),
    readFile(new URL("../assets/js/cfs-r14-admin-overview.js", import.meta.url), "utf8"),
    readFile(new URL("../src/admin-operations.js", import.meta.url), "utf8")
  ]);
  assert.match(serverSource, /\/api\/admin\/mail\/test.*method === "POST"/);
  assert.match(serverSource, /CSRF_ORIGIN_REQUIRED[\s\S]*sendOwnerResendTest\(req\)/);
  assert.match(adminPage, /id="r14-mail-test-send"/);
  assert.match(adminScript, /fetch\('\/api\/admin\/mail\/test'/);
  assert.match(operationsSource, /LAUNCHER_DEVICE_SIGNING_SECRET/);
  assert.doesNotMatch(operationsSource, /\["LAUNCHER_SIGNING_SECRET"/);

  process.env.APP_BASE_URL = "https://cfs-zockt.de";
  process.env.RESEND_API_KEY = "synthetic-test-key";
  process.env.MAIL_FROM = "CFS Test <test@example.test>";

  let fetchCalls = 0;
  const pool = auditPool();
  const fetch = async (url, options) => {
    fetchCalls++;
    assert.equal(url, "https://api.resend.com/emails");
    assert.equal(options.method, "POST");
    const body = JSON.parse(options.body);
    assert.deepEqual(body.to, ["cstaudy@googlemail.com"]);
    assert.equal(body.html, undefined);
    assert.doesNotMatch(body.text, /https?:|token|password|secret/i);
    return { ok: true, json: async () => ({ id: "synthetic-provider-id" }) };
  };

  const denied = await sendOwnerResendTest({}, {
    requireAdminMutation: async () => ({ error: "ADMIN_REAUTH_REQUIRED", status: 428 }),
    pool, fetch
  });
  assert.equal(denied.status, 428);
  assert.equal(fetchCalls, 0, "Admin elevation must precede any provider request");

  const deniedAdmin = await sendOwnerResendTest({}, {
    requireAdminMutation: async () => ({ error: "ADMIN_REAUTH_REQUIRED", status: 428 }),
    pool, fetch
  });
  assert.equal(deniedAdmin.status, 428);
  assert.equal(fetchCalls, 0, "Admin elevation must precede any provider request");

  const admin = { id: "owner-admin", email: "cstaudygaming@googlemail.com" };
  const sent = await sendOwnerResendTest({}, { requireAdminMutation: async () => admin, pool, fetch });
  assert.deepEqual(sent, { ok: true, delivery_status: "accepted" });
  assert.equal(fetchCalls, 1);
  assert.equal(pool.events[0].metadata.status, "accepted");
  assert.equal(pool.events[0].metadata.provider_message_id, "synthetic-provider-id");

  const duplicate = await sendOwnerResendTest({}, { requireAdminMutation: async () => admin, pool, fetch });
  assert.equal(duplicate.status, 409);
  assert.equal(fetchCalls, 1, "A second call must not send another email");

  const failedPool = auditPool();
  const failed = await sendOwnerResendTest({}, {
    requireAdminMutation: async () => ({ ...admin, id: "owner-failure" }),
    pool: failedPool,
    fetch: async () => ({ ok: false, json: async () => ({}) })
  });
  assert.equal(failed.status, 502);
  assert.equal(failedPool.events[0].metadata.status, "failed");

  console.log("Admin Resend one-shot safety: owner binding, elevation, audit, provider acceptance and duplicate suppression passed.");
} finally {
  for (const [name, value] of saved) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
}
