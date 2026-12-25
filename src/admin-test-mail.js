import { getPool } from "./db.js";
import { requireAdminMutation } from "./admin-elevation.js";
import { mailStatus } from "./mail.js";

const OWNER_RECIPIENT = "cstaudy@googlemail.com";
const AUDIT_EVENT = "admin_resend_operator_test";
const SUBJECT = "CFS Zockt – E-Mail-Zustellungstest";

export async function sendOwnerResendTest(req, deps = {}) {
  const authorize = deps.requireAdminMutation || requireAdminMutation;
  const admin = await authorize(req);
  if (admin?.error) return admin;
  if (!admin?.id) return { error: "ADMIN_REQUIRED", status: 403 };
  if (!mailStatus().email_verification_available) {
    return { error: "MAIL_NOT_CONFIGURED", status: 503 };
  }

  const pool = admin.pool || deps.pool || getPool();
  if (!pool) return { error: "DATABASE_UNAVAILABLE", status: 503 };
  let client;
  let auditId;
  try {
    client = await pool.connect();
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock($1,$2)", [1464020070, 1]);
    const prior = await client.query(
      "select id from audit_events where event_name=$1 limit 1",
      [AUDIT_EVENT]
    );
    if (prior.rows?.length) {
      await client.query("rollback");
      return { error: "OWNER_TEST_MAIL_ALREADY_ATTEMPTED", status: 409 };
    }
    const result = await client.query(
      "insert into audit_events(account_id,event_name,metadata) values($1,$2,$3::jsonb) returning id",
      [admin.id, AUDIT_EVENT, JSON.stringify({ status: "sending", recipient_type: "owner", provider: "resend" })]
    );
    auditId = result.rows?.[0]?.id;
    if (!auditId) throw new Error("AUDIT_RECORD_REQUIRED");
    await client.query("commit");
  } catch {
    await client?.query("rollback").catch(() => {});
    return { error: "OWNER_TEST_MAIL_AUDIT_FAILED", status: 503 };
  } finally {
    client?.release();
  }

  let delivery = { status: "unknown" };
  try {
    const response = await (deps.fetch || fetch)("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "content-type": "application/json"
      },
      body: JSON.stringify({
        from: process.env.MAIL_FROM,
        to: [OWNER_RECIPIENT],
        subject: SUBJECT,
        text: "Dies ist der einmalige, vom Betreiber angeforderte Zustellungstest der CFS Zockt Creator Suite. Es werden keine Links oder Zugangsdaten versendet."
      }),
      signal: AbortSignal.timeout(8000)
    });
    const body = await response.json().catch(() => ({}));
    delivery = response.ok
      ? { status: "accepted", provider_message_id: /^[A-Za-z0-9_-]{1,128}$/.test(String(body?.id || "")) ? String(body.id) : null }
      : { status: response.status >= 500 ? "unknown" : "rejected" };
  } catch {
    delivery = { status: "unknown" };
  }

  try {
    const updated = await pool.query(
      "update audit_events set metadata=coalesce(metadata,'{}'::jsonb)||$2::jsonb where id=$1 and account_id=$3 and event_name=$4",
      [auditId, JSON.stringify(delivery), admin.id, AUDIT_EVENT]
    );
    if (updated.rowCount !== 1) return { error: "OWNER_TEST_MAIL_AUDIT_UPDATE_FAILED", status: 503 };
  } catch {
    return { error: "OWNER_TEST_MAIL_AUDIT_UPDATE_FAILED", status: 503 };
  }
  return delivery.status === "accepted"
    ? { ok: true, delivery_status: "accepted" }
    : { error: delivery.status === "unknown" ? "MAIL_DELIVERY_STATUS_UNKNOWN" : "MAIL_DELIVERY_REJECTED", status: 502 };
}
