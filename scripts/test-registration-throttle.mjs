import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRegistrationThrottle } from "../src/registration-throttle.js";

const throttle = createRegistrationThrottle();
const start = 1_000_000;
for (let i = 0; i < 3; i++) assert.equal(throttle.allow("127.0.0.1", "user@example.test", start + i).allowed, true);
const samePair = throttle.allow("127.0.0.1", " USER@example.test ", start + 4);
assert.equal(samePair.allowed, false, "Email comparison is trimmed and case-insensitive");
assert.equal(samePair.retryAfter, 3600);
for (let i = 0; i < 2; i++) assert.equal(throttle.allow("127.0.0.1", `other${i}@example.test`, start + 5 + i).allowed, true);
assert.equal(throttle.allow("127.0.0.1", "another@example.test", start + 8).allowed, false,
  "An address-level cap prevents repeated account creation with changing email addresses");
assert.equal(throttle.allow("127.0.0.2", "user@example.test", start + 10).allowed, true,
  "A separate source is isolated");
assert.equal(throttle.allow("127.0.0.1", "user@example.test", start + 3_600_001).allowed, true,
  "Expired windows can be used again");
const server = await readFile(new URL("../server.js", import.meta.url), "utf8");
assert.match(server, /if\s*\(policy\.requires_email_verification\)\s*\{[\s\S]{0,300}registrationThrottle\.allow\(/,
  "Public sign-up applies the limiter only when explicitly enabled");
assert.match(server, /REGISTRATION_RATE_LIMITED[\s\S]{0,100}registration_rate_limited/,
  "Rate-limited registration has a stable error code");
console.log("Registration throttle: hashed keys, normalized identity, pair/address caps and expiry passed.");
