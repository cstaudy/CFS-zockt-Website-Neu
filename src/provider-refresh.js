import { isRetryableProviderError } from "./provider-http.js";

const REFRESH_SKEW_MS = 60_000;

function expiryTime(value) {
  if (value == null) return NaN;
  const time = value instanceof Date ? value.getTime() : Date.parse(value);
  return Number.isFinite(time) ? time : NaN;
}

function refreshError(error) {
  if (error?.code === "PROVIDER_RATE_LIMITED") return { state: "rate_limited", error_code: error.code };
  if (isRetryableProviderError(error)) return { state: "temporarily_unavailable", error_code: error.code };
  if (error?.code === "PROVIDER_IDENTITY_MISMATCH") return { state: "authorization_required", error_code: error.code };
  if (error?.providerReason && ["invalid_grant", "invalid_token", "invalid_refresh_token", "invalid_request", "access_token_invalid", "scope_not_authorized", "unauthorized"].includes(error.providerReason)) {
    return { state: "authorization_required", error_code: "REFRESH_TOKEN_REJECTED" };
  }
  if (["PROVIDER_UNAUTHORIZED", "PROVIDER_HTTP_ERROR"].includes(error?.code) && Number(error.status) === 401) {
    return { state: "authorization_required", error_code: "REFRESH_TOKEN_REJECTED" };
  }
  return { state: "sync_error", error_code: "TOKEN_REFRESH_FAILED" };
}

export async function withProviderAccess({
  pool,
  accountId,
  provider,
  selectSql,
  refresh,
  persist,
  shouldReencryptTokens,
  persistReencryptedTokens,
  decrypt,
  encrypt,
  now = Date.now(),
  skewMs = REFRESH_SKEW_MS
} = {}) {
  if (!pool || typeof pool.connect !== "function") return { state: "temporarily_unavailable", error_code: "DATABASE_UNAVAILABLE" };
  if (!accountId || !provider || typeof selectSql !== "string" || !/\bfor\s+update\b/i.test(selectSql) || typeof refresh !== "function" || typeof persist !== "function" || typeof decrypt !== "function" || typeof encrypt !== "function") {
    throw new Error("PROVIDER_REFRESH_CONTRACT_INVALID");
  }
  const client = await pool.connect();
  let transaction = false;
  try {
    await client.query("begin");
    transaction = true;
    await client.query("select pg_advisory_xact_lock(hashtext($1))", [`provider-refresh:${provider}:${accountId}`]);
    const result = await client.query(selectSql, [accountId]);
    let row = result.rows?.[0];
    if (!row) {
      await client.query("commit");
      transaction = false;
      return { state: "not_connected", error_code: null };
    }
    const accessToken = decrypt(row.access_token);
    if (!accessToken) {
      await client.query("commit");
      transaction = false;
      return { state: "authorization_required", error_code: "ACCESS_TOKEN_UNREADABLE" };
    }
    const expires = expiryTime(row.expires_at);
    const reencryptLegacy = typeof shouldReencryptTokens === "function" && shouldReencryptTokens(row);
    if (Number.isFinite(expires) && expires > now + Math.max(0, Number(skewMs) || REFRESH_SKEW_MS)) {
      if (reencryptLegacy && typeof persistReencryptedTokens === "function") {
        const refreshToken = decrypt(row.refresh_token);
        if (refreshToken) {
          const encryptedAccess = encrypt(accessToken);
          const encryptedRefresh = encrypt(refreshToken);
          await persistReencryptedTokens(client, { accountId, row, encryptedAccess, encryptedRefresh });
          row = { ...row, access_token: encryptedAccess, refresh_token: encryptedRefresh };
        }
      }
      await client.query("commit");
      transaction = false;
      return { state: "ready", accessToken, row, refreshed: false };
    }
    const refreshToken = decrypt(row.refresh_token);
    if (!refreshToken) {
      await client.query("commit");
      transaction = false;
      return { state: "authorization_required", error_code: "REFRESH_TOKEN_UNAVAILABLE" };
    }
    const refreshExpires = expiryTime(row.refresh_expires_at);
    if (Number.isFinite(refreshExpires) && refreshExpires <= now) {
      await client.query("commit");
      transaction = false;
      return { state: "authorization_required", error_code: "REFRESH_TOKEN_EXPIRED" };
    }
    let token;
    try {
      token = await refresh(refreshToken, row);
    } catch (error) {
      const resultState = refreshError(error);
      await client.query("rollback");
      transaction = false;
      return resultState;
    }
    if (!token || typeof token.access_token !== "string" || !token.access_token || !Number.isFinite(Number(token.expires_in)) || Number(token.expires_in) <= 0) {
      await client.query("rollback");
      transaction = false;
      return { state: "sync_error", error_code: "TOKEN_RESPONSE_INVALID" };
    }
    const encryptedAccess = encrypt(token.access_token);
    const encryptedRefresh = typeof token.refresh_token === "string" && token.refresh_token
      ? encrypt(token.refresh_token)
      : reencryptLegacy ? encrypt(refreshToken) : row.refresh_token;
    await persist(client, { accountId, row, token, encryptedAccess, encryptedRefresh });
    await client.query("commit");
    transaction = false;
    return {
      state: "ready",
      accessToken: token.access_token,
      row: {
        ...row,
        open_id: token.open_id || row.open_id,
        expires_at: new Date(now + Number(token.expires_in) * 1000).toISOString(),
        refresh_expires_at: Number.isFinite(Number(token.refresh_expires_in)) && Number(token.refresh_expires_in) > 0
          ? new Date(now + Number(token.refresh_expires_in) * 1000).toISOString()
          : row.refresh_expires_at,
        scope: Array.isArray(token.scope) ? token.scope.join(" ") : typeof token.scope === "string" && token.scope ? token.scope : row.scope,
        refresh_token: encryptedRefresh
      },
      refreshed: true
    };
  } catch (error) {
    if (transaction) {
      try { await client.query("rollback"); } catch {}
    }
    throw error;
  } finally {
    client.release();
  }
}

export { REFRESH_SKEW_MS };
