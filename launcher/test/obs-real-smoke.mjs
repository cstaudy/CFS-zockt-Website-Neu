import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { ObsReadOnlyController, READ_REQUESTS } = require("../src/obs-readonly-controller.js");
const url = process.env.CFS_OBS_TEST_URL || "ws://127.0.0.1:4455";
const password = process.env.CFS_OBS_TEST_PASSWORD;

if (typeof password !== "string" || password.length === 0) {
  console.error("CFS_OBS_TEST_PASSWORD is required in the local process environment; it is never printed.");
  process.exit(2);
}
if (typeof globalThis.WebSocket !== "function") {
  console.error("Node WebSocket is unavailable; use the project-supported Node runtime.");
  process.exit(2);
}

const requestTypes = [];
class RecordingWebSocket {
  constructor(target) {
    this.socket = new globalThis.WebSocket(target);
  }

  addEventListener(type, listener) { this.socket.addEventListener(type, listener); }
  removeEventListener(type, listener) { this.socket.removeEventListener(type, listener); }
  send(value) {
    const message = JSON.parse(value);
    if (message.op === 6) requestTypes.push(message.d.requestType);
    this.socket.send(value);
  }
  close(code, reason) { return this.socket.close(code, reason); }
}

let controller;
let wrongPasswordController;
try {
  controller = new ObsReadOnlyController({ url, password, WebSocketImpl: RecordingWebSocket });
  const first = await controller.connect();
  assert.equal(first.connected, true);

  let wrongPasswordRejected = false;
  wrongPasswordController = new ObsReadOnlyController({ url, password: `${password}-wrong`, WebSocketImpl: RecordingWebSocket });
  try {
    await wrongPasswordController.connect();
  } catch {
    wrongPasswordRejected = true;
  } finally {
    await wrongPasswordController.disconnect();
  }
  assert.equal(wrongPasswordRejected, true, "OBS password authentication must reject the wrong password");

  let inputSettingsChecked = false;
  if (first.sources.length > 0) {
    await controller.request("GetInputSettings", { inputName: first.sources[0].inputName });
    inputSettingsChecked = true;
  }
  await controller.disconnect();
  assert.equal(controller.getSnapshot().connected, false);
  const reconnected = await controller.connect();
  assert.equal(reconnected.connected, true);
  await controller.disconnect();

  assert.equal(requestTypes.every(requestType => READ_REQUESTS.has(requestType)), true);
  console.log(`OBS_REAL_SMOKE_PASS ${JSON.stringify({
    obsVersion: first.obsVersion,
    obsWebSocketVersion: first.obsWebSocketVersion,
    sceneCount: first.scenes.length,
    sourceCount: first.sources.length,
    inputSettingsChecked,
    requestTypes: [...new Set(requestTypes)].sort(),
    wrongPasswordRejected,
    disconnected: controller.getSnapshot().connected === false,
    reconnected: reconnected.connected === true
  })}`);
} catch (error) {
  const message = typeof error?.message === "string"
    ? error.message.replaceAll(password, "[REDACTED]").replace(/[\r\n\t]+/g, " ").slice(0, 240)
    : "OBS real smoke failed";
  console.error(`OBS_REAL_SMOKE_FAIL ${message}`);
  process.exitCode = 1;
} finally {
  await wrongPasswordController?.disconnect();
  await controller?.disconnect();
}
