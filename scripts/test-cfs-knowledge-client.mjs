import test from "node:test";
import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { askSharedCfsKnowledge } from "../src/cfs-knowledge-client.js";

const key = Buffer.alloc(32, 7).toString("hex");
const env = { CFS_AI_KNOWLEDGE_ENABLED: "yes", CFS_AI_KNOWLEDGE_URL: "http://127.0.0.1:8765", CFS_AI_KEY_WEBSITE: key, NODE_ENV: "test" };

test("signed shared-knowledge request matches CFS Knowledge v1 and returns reviewed claims", async () => {
  let captured;
  const result = await askSharedCfsKnowledge("  CFS Zockt  ", {
    env, now: () => 1_798_000_000_000, nonce: () => "a".repeat(24),
    fetchImpl: async (url, init) => {
      captured = { url, init };
      return new Response(JSON.stringify({ api_version: "v1", product: "website", answer: { status: "supported", message: "Freigegebene Wissensbasis.", claims: [{ entry_id: "website-doc-1", value: "source-pinned", source_ref: "import:test" }] } }), { status: 200 });
    },
  });
  assert.equal(captured.url, "http://127.0.0.1:8765/v1/knowledge/answer");
  const body = Buffer.from(captured.init.body);
  const timestamp = captured.init.headers["x-cfs-timestamp"];
  const nonce = captured.init.headers["x-cfs-nonce"];
  const digest = createHash("sha256").update(body).digest("hex");
  const canonical = ["cfs-knowledge-v1", "website", timestamp, nonce, "POST", "/v1/knowledge/answer", digest].join("\n");
  const expected = createHmac("sha256", Buffer.from(key, "hex")).update(canonical).digest("hex");
  assert.equal(captured.init.headers["x-cfs-signature"], expected);
  assert.deepEqual(JSON.parse(body), { query: "CFS Zockt", limit: 8 });
  assert.equal(result.status, "supported");
  assert.equal(result.claims[0].entry_id, "website-doc-1");
});

test("knowledge adapter refuses Production, public endpoints, missing keys and malformed responses", async () => {
  const neverFetch = async () => { throw new Error("must not fetch"); };
  await assert.rejects(askSharedCfsKnowledge("test", { env: { ...env, RENDER: "true" }, fetchImpl: neverFetch }), /knowledge_unavailable/);
  await assert.rejects(askSharedCfsKnowledge("test", { env: { ...env, CFS_AI_KNOWLEDGE_URL: "https://example.com" }, fetchImpl: neverFetch }), /knowledge_unavailable/);
  await assert.rejects(askSharedCfsKnowledge("test", { env: { ...env, CFS_AI_KEY_WEBSITE: "" }, fetchImpl: neverFetch }), /knowledge_unavailable/);
  await assert.rejects(askSharedCfsKnowledge("test", { env, fetchImpl: async () => new Response("{}", { status: 200 }) }), /knowledge_unavailable/);
  await assert.rejects(askSharedCfsKnowledge("   ", { env, fetchImpl: neverFetch }), /knowledge_request_invalid/);
});
