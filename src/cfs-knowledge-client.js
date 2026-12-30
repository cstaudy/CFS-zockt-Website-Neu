import { createHash, createHmac, randomBytes } from "node:crypto";

const PATH = "/v1/knowledge/answer";
const PRODUCTS = new Set(["website", "cfscord", "compute"]);

function localEndpoint(env) {
  if (env.CFS_AI_KNOWLEDGE_ENABLED !== "yes" || env.NODE_ENV === "production" || env.RENDER) throw new Error("knowledge_unavailable");
  let url;
  try { url = new URL(String(env.CFS_AI_KNOWLEDGE_URL || "")); } catch { throw new Error("knowledge_unavailable"); }
  if (url.protocol !== "http:" || !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) || url.username || url.password || url.search || url.hash || !["", "/"].includes(url.pathname)) throw new Error("knowledge_unavailable");
  return new URL(PATH, url.origin).toString();
}

function shapeAnswer(payload, product) {
  if (!payload || payload.api_version !== "v1" || payload.product !== product || !payload.answer || typeof payload.answer !== "object") throw new Error("knowledge_unavailable");
  const { status, message, claims, conflicts } = payload.answer;
  if (!["supported", "unknown", "clarify", "ambiguous", "conflict"].includes(status) || typeof message !== "string" || message.length > 2000 || !Array.isArray(claims) || claims.length > 20) throw new Error("knowledge_unavailable");
  return { status, message, claims, ...(Array.isArray(conflicts) ? { conflicts } : {}) };
}

export async function askSharedCfsKnowledge(query, {
  product = "website", env = process.env, fetchImpl = fetch, now = Date.now, nonce = () => randomBytes(18).toString("base64url"),
} = {}) {
  if (!PRODUCTS.has(product) || typeof query !== "string" || query.trim().length < 1 || query.trim().length > 500) throw new Error("knowledge_request_invalid");
  const endpoint = localEndpoint(env);
  const keyName = `CFS_AI_KEY_${product.toUpperCase()}`;
  const keyText = String(env[keyName] || "");
  if (!/^[a-f0-9]{64}$/i.test(keyText)) throw new Error("knowledge_unavailable");
  const key = Buffer.from(keyText, "hex");
  const body = Buffer.from(JSON.stringify({ query: query.trim(), limit: 8 }), "utf8");
  const timestamp = String(Math.floor(now() / 1000));
  const requestNonce = nonce();
  if (!/^[A-Za-z0-9_-]{22,64}$/.test(requestNonce)) throw new Error("knowledge_request_invalid");
  const digest = createHash("sha256").update(body).digest("hex");
  const canonical = ["cfs-knowledge-v1", product, timestamp, requestNonce, "POST", PATH, digest].join("\n");
  const signature = createHmac("sha256", key).update(canonical, "utf8").digest("hex");
  try {
    const response = await fetchImpl(endpoint, {
      method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(2500), body,
      headers: { "content-type": "application/json", "x-cfs-product": product, "x-cfs-timestamp": timestamp, "x-cfs-nonce": requestNonce, "x-cfs-signature": signature },
    });
    const declaredLength = Number(response.headers.get("content-length") || 0);
    if (!response.ok || declaredLength > 32768) throw new Error("knowledge_unavailable");
    const text = await response.text();
    if (Buffer.byteLength(text, "utf8") > 32768) throw new Error("knowledge_unavailable");
    return shapeAnswer(JSON.parse(text), product);
  } catch {
    throw new Error("knowledge_unavailable");
  }
}
