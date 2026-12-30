import assert from "node:assert/strict";
import { musicFeedbackLocalEnabled } from "../src/music-feedback-projects.js";

const request = host => ({ headers: { host }, socket: { remoteAddress: "127.0.0.1" } });
const local = { CFS_ECOSYSTEM_MUSIC_FEEDBACK_ENABLED: "local", NODE_ENV: "development" };

assert.equal(musicFeedbackLocalEnabled(request("127.0.0.1:3000"), local), true);
assert.equal(musicFeedbackLocalEnabled(request("localhost:3000"), local), true);
assert.equal(musicFeedbackLocalEnabled(request("example.com"), local), false);
assert.equal(musicFeedbackLocalEnabled({ ...request("127.0.0.1:3000"), socket: { remoteAddress: "203.0.113.8" } }, local), false);
assert.equal(musicFeedbackLocalEnabled(request("127.0.0.1:3000"), { ...local, NODE_ENV: "production" }), false);
assert.equal(musicFeedbackLocalEnabled(request("127.0.0.1:3000"), { ...local, RENDER: "true" }), false);
assert.equal(musicFeedbackLocalEnabled(request("127.0.0.1:3000"), {}), false);
console.log("Music Feedback local feature gate: loopback-only and disabled in Production/Render PASS.");
