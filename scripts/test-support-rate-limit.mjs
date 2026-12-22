import assert from "node:assert/strict";
import { test } from "node:test";
import { createSupportThrottle, enforceSupportLimit } from "../src/support-throttle.js";

const req = (address = "192.0.2.1", forwarded = "") => ({ socket: { remoteAddress: address }, headers: { "x-forwarded-for": forwarded } });
const env = { NODE_ENV: "production" };

function fixture(options = {}) {
  let now = 0;
  const throttle = createSupportThrottle({ clock: () => now, ...options });
  return { allow: (request, config = env) => throttle.allow(request, config), advance: ms => { now += ms; } };
}

test("ten attempts per address, blocked attempts do not extend the window", () => {
  const f = fixture();
  for (let n = 0; n < 10; n++) assert.equal(f.allow(req()).allowed, true);
  assert.deepEqual(f.allow(req()), { allowed: false, retryAfter: 900 });
  f.advance(899001);
  assert.deepEqual(f.allow(req()), { allowed: false, retryAfter: 1 });
  f.advance(999);
  assert.deepEqual(f.allow(req()), { allowed: true, retryAfter: 0 });
});

test("unconfigured forwarding is ignored and independent sockets have separate budgets", () => {
  const f = fixture({ limit: 1 });
  assert.equal(f.allow(req("192.0.2.1", "198.51.100.10")).allowed, true);
  assert.equal(f.allow(req("192.0.2.1", "198.51.100.11")).allowed, false);
  assert.equal(f.allow(req("192.0.2.2")).allowed, true);
});

test("configured proxy policy selects the trusted hop, not the leading spoofable value", () => {
  const f = fixture({ limit: 1 });
  const config = { ...env, CFS_RATE_LIMIT_CLIENT_IP_SOURCE: "render-x-forwarded-for", CFS_TRUSTED_PROXY_HOPS: "1" };
  assert.equal(f.allow(req("192.0.2.1", "198.51.100.1, 203.0.113.8"), config).allowed, true);
  assert.equal(f.allow(req("192.0.2.1", "198.51.100.2, 203.0.113.8"), config).allowed, false);
  assert.equal(f.allow(req("192.0.2.1", "203.0.113.9"), config).allowed, true);
  assert.throws(() => f.allow(req(), config), /CLIENT_ADDRESS_FORWARDED_CHAIN_INVALID/);
});

test("equivalent IPv6 and mapped IPv4 addresses share a local bucket", () => {
  const f = fixture({ limit: 1 });
  assert.equal(f.allow(req("2001:0db8:0:0:0:0:0:1")).allowed, true);
  assert.equal(f.allow(req("2001:db8::1")).allowed, false);
  assert.equal(f.allow(req("192.0.2.1")).allowed, true);
  assert.equal(f.allow(req("::ffff:192.0.2.1")).allowed, false);
  assert.equal(f.allow(req("::ffff:c000:201")).allowed, false);
});

test("capacity denies new addresses without evicting live counters and reclaims expiry", () => {
  const f = fixture({ limit: 1, capacity: 2, windowSeconds: 2 });
  assert.equal(f.allow(req("192.0.2.1")).allowed, true);
  f.advance(1000);
  assert.equal(f.allow(req("192.0.2.2")).allowed, true);
  assert.deepEqual(f.allow(req("192.0.2.3")), { allowed: false, retryAfter: 60 });
  assert.equal(f.allow(req("192.0.2.1")).allowed, false);
  f.advance(1000);
  assert.equal(f.allow(req("192.0.2.3")).allowed, true);
  assert.equal(f.allow(req("192.0.2.2")).allowed, false);
});

function gate(overrides = {}) {
  const replies = [], headers = [], sharedCalls = [];
  const response = { setHeader: (...args) => headers.push(args) };
  const request = req();
  const options = { sharedEnabled: () => false,
    sharedLimit: async (...args) => { sharedCalls.push(args); return true; },
    json: (_res, status, body) => replies.push({ status, body }), ...overrides };
  return { run: () => enforceSupportLimit(request, response, options), replies, headers, sharedCalls, request, response };
}

test("local denied attempt returns 429 and Retry-After, allowed attempt continues", async () => {
  const localThrottle = createSupportThrottle({ limit: 1, clock: () => 0 });
  const f = gate({ localThrottle: { allow: request => localThrottle.allow(request, env) } });
  assert.equal(await f.run(), true);
  assert.equal(await f.run(), false);
  assert.deepEqual(f.headers, [["retry-after", "900"]]);
  assert.deepEqual(f.replies, [{ status: 429, body: { error: "RATE_LIMITED", code: "rate_limited" } }]);
  assert.equal(f.sharedCalls.length, 0);
});

test("shared-enabled mode uses dedicated scope and never calls local fallback", async () => {
  const f = gate({ sharedEnabled: () => true, localThrottle: { allow: () => assert.fail("fallback") } });
  assert.equal(await f.run(), true);
  assert.deepEqual(f.sharedCalls, [[f.request, f.response, "support-report", 10, 900]]);
  const denied = gate({ sharedEnabled: () => true, sharedLimit: async () => false,
    localThrottle: { allow: () => assert.fail("fallback") } });
  assert.equal(await denied.run(), false);
});

test("invalid shared configuration and unavailable local identity fail closed", async () => {
  const f = gate({ sharedEnabled: () => { throw new Error("private fixture"); },
    localThrottle: { allow: () => assert.fail("fallback") } });
  assert.equal(await f.run(), false);
  assert.deepEqual(f.replies, [{ status: 503, body: { error: "RATE_LIMIT_CONFIGURATION_INVALID" } }]);
  const bad = gate({ localThrottle: { allow: () => createSupportThrottle().allow(req("not-an-ip"), env) } });
  assert.equal(await bad.run(), false);
  assert.deepEqual(bad.replies, [{ status: 503, body: { error: "SUPPORT_RATE_LIMIT_UNAVAILABLE" } }]);
});
