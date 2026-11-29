import assert from "node:assert/strict";
import { verificationUrl } from "../src/launcher.js";

const originalBaseUrl = process.env.APP_BASE_URL;
try {
  process.env.APP_BASE_URL = "http://remote.example";
  assert.equal(verificationUrl("A1B2C3D4E5"), null, "Remote HTTP verification links must fail closed");

  process.env.APP_BASE_URL = "http://127.0.0.1:10000";
  assert.equal(
    verificationUrl("A1B2C3D4E5"),
    "http://127.0.0.1:10000/pages/launcher-connect.html?code=A1B2C3D4E5"
  );

  process.env.APP_BASE_URL = "https://cfs-zockt.example";
  assert.equal(
    verificationUrl("A1B2C3D4E5"),
    "https://cfs-zockt.example/pages/launcher-connect.html?code=A1B2C3D4E5"
  );
} finally {
  if (originalBaseUrl === undefined) delete process.env.APP_BASE_URL;
  else process.env.APP_BASE_URL = originalBaseUrl;
}

console.log("Launcher security contract: HTTPS verification URL policy passed.");
