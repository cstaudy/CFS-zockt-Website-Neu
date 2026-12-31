import { createHash, createHmac, randomBytes } from "node:crypto";

const PATH = "/v1/music-feedback/analyze";
function endpoint(env) {
  if (env.CFS_AI_MUSIC_FEEDBACK_ENABLED !== "local" || env.NODE_ENV === "production" || env.RENDER) throw new Error("CFS_MUSIC_ANALYSIS_UNAVAILABLE");
  let url;
  try { url = new URL(String(env.CFS_AI_KNOWLEDGE_URL || "")); } catch { throw new Error("CFS_MUSIC_ANALYSIS_UNAVAILABLE"); }
  if (url.protocol !== "http:" || !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) || url.username || url.password || url.search || url.hash || !["", "/"].includes(url.pathname)) throw new Error("CFS_MUSIC_ANALYSIS_UNAVAILABLE");
  return new URL(PATH, url.origin).toString();
}
export async function analyzeCfsMusicFeedback(reviews, { env = process.env, fetchImpl = fetch, now = Date.now, nonce = () => randomBytes(18).toString("base64url") } = {}) {
  if (!Array.isArray(reviews) || reviews.length > 500) throw new Error("CFS_MUSIC_ANALYSIS_INVALID");
  const target = endpoint(env), keyText = String(env.CFS_AI_KEY_WEBSITE || "");
  if (!/^[a-f0-9]{64}$/i.test(keyText)) throw new Error("CFS_MUSIC_ANALYSIS_UNAVAILABLE");
  const body = Buffer.from(JSON.stringify({ reviews }), "utf8");
  const timestamp = String(Math.floor(now() / 1000)), requestNonce = nonce();
  if (!/^[A-Za-z0-9_-]{22,64}$/.test(requestNonce) || body.length > 1024 * 1024) throw new Error("CFS_MUSIC_ANALYSIS_INVALID");
  const digest = createHash("sha256").update(body).digest("hex");
  const canonical = ["cfs-knowledge-v1", "website", timestamp, requestNonce, "POST", PATH, digest].join("\n");
  const signature = createHmac("sha256", Buffer.from(keyText, "hex")).update(canonical, "utf8").digest("hex");
  try {
    const response = await fetchImpl(target, { method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(2500), body,
      headers: { "content-type": "application/json", "x-cfs-product": "website", "x-cfs-timestamp": timestamp, "x-cfs-nonce": requestNonce, "x-cfs-signature": signature } });
    const text = await response.text();
    if (!response.ok || Buffer.byteLength(text, "utf8") > 1024 * 1024) throw new Error("CFS_MUSIC_ANALYSIS_UNAVAILABLE");
    const payload = JSON.parse(text), analysis = payload?.analysis;
    if (payload?.api_version !== "v1" || payload?.product !== "website" || analysis?.method !== "deterministic_rule_based" || analysis?.algorithm !== "cfs-music-feedback-deterministic-v2" || !analysis?.basis || typeof analysis.basis.valid_visible_review_count !== "number") throw new Error("CFS_MUSIC_ANALYSIS_UNAVAILABLE");
    return analysis;
  } catch { throw new Error("CFS_MUSIC_ANALYSIS_UNAVAILABLE"); }
}
