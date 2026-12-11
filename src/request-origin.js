function configuredOrigin(value) {
  try {
    const url = new URL(String(value || ""));
    if (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function requestOriginFor(req) {
  const forwardedProto = String(req?.headers?.["x-forwarded-proto"] || "").split(",")[0].trim();
  const protocol = forwardedProto || (req?.socket?.encrypted ? "https" : "http");
  const host = String(req?.headers?.host || "").trim();
  if (!host) return "";
  try { return new URL(`${protocol}://${host}`).origin; } catch { return ""; }
}

export function requestOriginAllowed(req, env = process.env) {
  const origin = String(req?.headers?.origin || "").trim();
  if (!origin) return true;

  const configured = [
    String(env?.APP_BASE_URL || "").trim(),
    ...String(env?.APP_ALLOWED_ORIGINS || "").split(",").map(value => value.trim())
  ].filter(Boolean);
  if (configured.length) {
    const allowed = configured.map(configuredOrigin).filter(Boolean);
    return allowed.includes(origin);
  }

  return origin === requestOriginFor(req);
}
