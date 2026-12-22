import assert from "node:assert/strict";

const names = [
  "PAYPAL_ENV",
  "PAYPAL_CLIENT_ID",
  "PAYPAL_CLIENT_SECRET",
  "PAYPAL_CATALOG_JSON",
  "CFS_PAYPAL_SANDBOX_ACCEPTANCE",
  "CFS_PAYPAL_LIVE_ACCEPTANCE",
];
const saved = new Map(names.map((name) => [name, process.env[name]]));

try {
  process.env.PAYPAL_ENV = "sandbox";
  process.env.PAYPAL_CLIENT_ID = "test-client";
  process.env.PAYPAL_CLIENT_SECRET = "test-secret";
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

  process.env.PAYPAL_ENV = "live";
  status = paypalStatus();
  assert.equal(status.configured, false);
  assert.equal(status.live_blocked, true);

  process.env.CFS_PAYPAL_LIVE_ACCEPTANCE = "yes";
  status = paypalStatus();
  assert.equal(status.configured, true);
  assert.equal(status.live_blocked, false);
  console.log("PayPal safety contract passed");
} finally {
  for (const [name, value] of saved) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
}
