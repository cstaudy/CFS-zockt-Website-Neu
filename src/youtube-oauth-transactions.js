import { createHash } from "node:crypto";
import { createOAuthState, hashOAuthState, OAUTH_STATE_TTL_SECONDS } from "./provider-oauth.js";
import { openProviderToken, sealProviderToken } from "./provider-token-crypto.js";

// The session credential itself never leaves the cookie or enters this table.
export function youtubeSessionBinding(sessionToken) {
  if (typeof sessionToken !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(sessionToken)) return null;
  return createHash("sha256").update("youtube-oauth-session-v1\0").update(sessionToken).digest("base64url");
}

export async function createYouTubeTransaction(pool, { accountId, sessionToken, env = process.env }) {
  const sessionHash = youtubeSessionBinding(sessionToken);
  if (!accountId || !sessionHash || !env.PROVIDER_TOKEN_KEY) throw new Error("YOUTUBE_OAUTH_TRANSACTION_UNAVAILABLE");
  await cleanupYouTubeTransactions(pool, 100);
  const state = createOAuthState({ pkce: true });
  const verifier = sealProviderToken(state.verifier, { env });
  await pool.query(
    `insert into youtube_oauth_transactions
       (state_hash,account_id,session_hash,verifier_ciphertext,expires_at)
     values ($1,$2,$3,$4,now()+($5 || ' seconds')::interval)`,
    [state.hash, accountId, sessionHash, verifier, String(OAUTH_STATE_TTL_SECONDS)]
  );
  return { raw: state.raw, challenge: state.challenge };
}

export async function consumeYouTubeTransaction(pool, { accountId, sessionToken, state, env = process.env }) {
  const sessionHash = youtubeSessionBinding(sessionToken);
  if (!accountId || !sessionHash || typeof state !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(state) || !env.PROVIDER_TOKEN_KEY) return null;
  // Atomic deletion makes simultaneous callbacks and replay fail closed.
  const result = await pool.query(
    `delete from youtube_oauth_transactions
     where state_hash=$1 and account_id=$2 and session_hash=$3 and expires_at > now()
     returning verifier_ciphertext`,
    [hashOAuthState(state), accountId, sessionHash]
  );
  const verifier = openProviderToken(result.rows?.[0]?.verifier_ciphertext, { env });
  return typeof verifier === "string" && /^[A-Za-z0-9_-]{43,128}$/.test(verifier) ? verifier : null;
}

export async function cleanupYouTubeTransactions(pool, limit = 500) {
  const batch = Math.max(1, Math.min(500, Math.floor(Number(limit) || 500)));
  const result = await pool.query(
    `with expired as (
       select state_hash from youtube_oauth_transactions
       where expires_at <= now() order by expires_at limit $1 for update skip locked
     ) delete from youtube_oauth_transactions as tx using expired
       where tx.state_hash=expired.state_hash`, [batch]
  );
  return Number(result.rowCount) || 0;
}
