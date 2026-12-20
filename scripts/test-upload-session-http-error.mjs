import assert from "node:assert/strict";
import { uploadSessionHttpError } from "../src/upload-session-http-error.js";

assert.deepEqual(uploadSessionHttpError({ code: "42P01", message: "relation creator_upload_sessions does not exist" }, "UPLOAD_SESSION_UNAVAILABLE"), {
  status: 503, error: "UPLOAD_SESSION_SCHEMA_REQUIRED"
}, "missing draft schema becomes a stable service-unavailable response without leaking SQL details");
assert.deepEqual(uploadSessionHttpError({ code: "UPLOAD_SESSION_EXPIRED", status: 410 }, "UPLOAD_SESSION_UNAVAILABLE"), {
  status: 410, error: "UPLOAD_SESSION_EXPIRED"
});
assert.deepEqual(uploadSessionHttpError({ code: "08006", message: "secret connection detail" }, "UPLOAD_SESSION_UNAVAILABLE"), {
  status: 503, error: "UPLOAD_SESSION_UNAVAILABLE"
}, "database/network details are never returned to the caller");
assert.deepEqual(uploadSessionHttpError(new Error("internal failure"), "UPLOAD_FINALIZE_FAILED", 500), {
  status: 500, error: "UPLOAD_FINALIZE_FAILED"
}, "unexpected finalize failures remain server errors");
console.log("Upload-session HTTP error contract: missing draft relation returns sanitized 503; expected errors and unexpected failures retain safe status codes.");
