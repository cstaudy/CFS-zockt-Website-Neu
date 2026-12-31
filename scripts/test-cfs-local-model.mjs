import assert from "node:assert/strict";
import test from "node:test";
import { askLocalCfsModel, localCfsModelConfig } from "./experiments/cfs-local-model-adapter.mjs";

const good = { NODE_ENV: "development", CFS_LOCAL_AI_ENABLED: "yes", CFS_LOCAL_AI_URL: "http://127.0.0.1:9931/v1/chat/completions", CFS_LOCAL_AI_API_KEY: "x".repeat(40) };

test("local model config is opt-in, loopback-only, and unavailable in production", () => {
  assert.ok(localCfsModelConfig(good));
  assert.equal(localCfsModelConfig({ ...good, NODE_ENV: "production" }), null);
  assert.equal(localCfsModelConfig({ ...good, CFS_LOCAL_AI_ENABLED: "no" }), null);
  assert.equal(localCfsModelConfig({ ...good, CFS_LOCAL_AI_URL: "http://192.168.1.4:9931/v1/chat/completions" }), null);
  assert.equal(localCfsModelConfig({ ...good, CFS_LOCAL_AI_URL: "https://127.0.0.1:9931/v1/chat/completions" }), null);
  assert.equal(localCfsModelConfig({ ...good, CFS_LOCAL_AI_API_KEY: "short" }), null);
});

test("bounded prompts reach only the local OpenAI-compatible endpoint and identify model output", async () => {
  let captured;
  const result = await askLocalCfsModel("Summarize timestamped creator feedback.", { env: good, fetchImpl: async (url, options) => {
    captured = { url: String(url), options };
    return new Response(JSON.stringify({ choices: [{ message: { content: "Group repeated feedback by timestamp." } }] }), { status: 200 });
  } });
  assert.deepEqual(result, { ok: true, source: "local_model", answer: "Group repeated feedback by timestamp." });
  assert.equal(captured.url, good.CFS_LOCAL_AI_URL);
  assert.equal(captured.options.headers.authorization, `Bearer ${good.CFS_LOCAL_AI_API_KEY}`);
  assert.equal(JSON.parse(captured.options.body).stream, false);
  assert.equal(JSON.parse(captured.options.body).chat_template_kwargs.enable_thinking, false);
  assert.equal((await askLocalCfsModel(" ", { env: good })).error, "PROMPT_INVALID");
  assert.equal((await askLocalCfsModel("x".repeat(2001), { env: good })).error, "PROMPT_INVALID");
});

test("model upstream errors are reduced to a generic response and do not echo provider data", async () => {
  const result = await askLocalCfsModel("question", { env: good, fetchImpl: async () => new Response("secret-bearing upstream body", { status: 500 }) });
  assert.deepEqual(result, { error: "LOCAL_MODEL_UNAVAILABLE", status: 503 });
});
