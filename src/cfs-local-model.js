const MAX_PROMPT_CHARS = 2000;
const MAX_RESPONSE_CHARS = 6000;
const LOOPBACK_HOSTS = new Set(["127.0.0.1", "::1", "localhost"]);

export function localCfsModelConfig(env = process.env) {
  if (env.NODE_ENV === "production" || env.CFS_LOCAL_AI_ENABLED !== "yes") return null;
  const apiKey = String(env.CFS_LOCAL_AI_API_KEY || "");
  let endpoint;
  try { endpoint = new URL(env.CFS_LOCAL_AI_URL || "http://127.0.0.1:9931/v1/chat/completions"); }
  catch { return null; }
  if (endpoint.protocol !== "http:" || !LOOPBACK_HOSTS.has(endpoint.hostname) || !endpoint.port || endpoint.username || endpoint.password || endpoint.search || endpoint.hash || endpoint.pathname !== "/v1/chat/completions" || apiKey.length < 32) return null;
  return Object.freeze({ endpoint: endpoint.toString(), apiKey, model: "local-cfs-ai" });
}

export async function askLocalCfsModel(prompt, { env = process.env, fetchImpl = fetch } = {}) {
  const config = localCfsModelConfig(env);
  if (!config) return { error: "LOCAL_MODEL_UNAVAILABLE", status: 503 };
  if (typeof prompt !== "string" || !prompt.trim() || prompt.length > MAX_PROMPT_CHARS) return { error: "PROMPT_INVALID", status: 400 };
  let response;
  try {
    response = await fetchImpl(config.endpoint, {
      method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(20_000),
      headers: { "content-type": "application/json", authorization: `Bearer ${config.apiKey}` },
      body: JSON.stringify({ model: config.model, messages: [
        { role: "system", content: "You are the local cfs_zockt creator assistant. Give concise, practical suggestions. Do not claim to access accounts, files, platforms, or live data unless the user included that information in this request." },
        { role: "user", content: prompt.trim() }
      ], chat_template_kwargs: { enable_thinking: false }, temperature: 0.3, max_tokens: 192, stream: false })
    });
    if (!response.ok) return { error: "LOCAL_MODEL_UNAVAILABLE", status: 503 };
    const text = await response.text();
    if (text.length > 16_384) return { error: "LOCAL_MODEL_RESPONSE_INVALID", status: 502 };
    const data = JSON.parse(text);
    const answer = data?.choices?.[0]?.message?.content;
    if (typeof answer !== "string" || !answer.trim() || answer.length > MAX_RESPONSE_CHARS) return { error: "LOCAL_MODEL_RESPONSE_INVALID", status: 502 };
    return { ok: true, source: "local_model", answer: answer.trim() };
  } catch {
    return { error: "LOCAL_MODEL_UNAVAILABLE", status: 503 };
  }
}
