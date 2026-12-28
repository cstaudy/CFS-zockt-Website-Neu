import assert from "node:assert/strict";

const names = [
  "PAYPAL_ENV",
  "PAYPAL_MODE",
  "PAYPAL_CLIENT_ID",
  "PAYPAL_CLIENT_SECRET",
  "PAYPAL_CATALOG_JSON",
  "PAYPAL_SANDBOX_WEBHOOK_ID",
  "PAYPAL_LIVE_WEBHOOK_ID",
  "CFS_PAYPAL_SANDBOX_ACCEPTANCE",
  "CFS_PAYPAL_LIVE_ACCEPTANCE",
];
const saved = new Map(names.map((name) => [name, process.env[name]]));

try {
  process.env.PAYPAL_ENV = "sandbox";
  process.env.PAYPAL_MODE = "sandbox";
  process.env.PAYPAL_CLIENT_ID = "test-client";
  process.env.PAYPAL_CLIENT_SECRET = "test-secret";
  process.env.PAYPAL_SANDBOX_WEBHOOK_ID = "synthetic-sandbox-webhook";
  process.env.PAYPAL_LIVE_WEBHOOK_ID = "synthetic-live-webhook";
  process.env.PAYPAL_CATALOG_JSON = JSON.stringify({
    creator_test: { name: "Test", amount_cents: 199, currency: "EUR" },
  });
  delete process.env.CFS_PAYPAL_SANDBOX_ACCEPTANCE;
  delete process.env.CFS_PAYPAL_LIVE_ACCEPTANCE;

  const moduleUrl = new URL(`../src/paypal.js?paypal-safety=${Date.now()}`, import.meta.url);
  const { paypalStatus } = await import(moduleUrl);
  let status = paypalStatus();
  assert.equal(status.configured, false);
  assert.equal(status.sandbox_blocked, true);
  process.env.CFS_PAYPAL_SANDBOX_ACCEPTANCE = "yes";
  status = paypalStatus();
  assert.equal(status.configured, true);
  assert.equal(status.sandbox_blocked, false);
  assert.equal(status.live_blocked, false);
  assert.equal(status.catalog_products, 1);

  delete process.env.PAYPAL_ENV;
  status = paypalStatus();
  assert.equal(status.configured, true, "PAYPAL_MODE alone must select the configured sandbox");
  assert.equal(status.environment, "sandbox");
  process.env.PAYPAL_ENV = "sandbox";

  process.env.PAYPAL_ENV = "live";
  process.env.PAYPAL_MODE = "live";
  status = paypalStatus();
  assert.equal(status.configured, false);
  assert.equal(status.live_blocked, true);

  process.env.CFS_PAYPAL_LIVE_ACCEPTANCE = "yes";
  status = paypalStatus();
  assert.equal(status.configured, true);
  assert.equal(status.live_blocked, false);

  process.env.PAYPAL_ENV = "sandbox";
  process.env.PAYPAL_MODE = "live";
  status = paypalStatus();
  assert.equal(status.configured, false);
  assert.equal(status.configuration_valid, false);
  assert.equal(status.configuration_error, "PAYPAL_ENVIRONMENT_CONFLICT");

  delete process.env.PAYPAL_ENV;
  process.env.PAYPAL_MODE = "disabled";
  status = paypalStatus();
  assert.equal(status.configured, false);
  assert.equal(status.environment, "disabled");
  assert.equal(status.configuration_valid, true);

  process.env.PAYPAL_MODE = "unexpected";
  status = paypalStatus();
  assert.equal(status.configured, false);
  assert.equal(status.configuration_valid, false);
  assert.equal(status.configuration_error, "PAYPAL_ENVIRONMENT_INVALID");
  console.log("PayPal safety contract passed");
} finally {
  for (const [name, value] of saved) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
}
