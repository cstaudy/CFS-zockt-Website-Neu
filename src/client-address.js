import { isIP } from "node:net";

const LOOPBACKS = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

export function clientAddress(req, env = process.env) {
  const socketAddress = String(req?.socket?.remoteAddress || "").trim();
  if (String(env.NODE_ENV || "").trim().toLowerCase() !== "production" && LOOPBACKS.has(socketAddress)) {
    return socketAddress;
  }

  const source = String(env.CFS_RATE_LIMIT_CLIENT_IP_SOURCE || "").trim().toLowerCase();
  if (source !== "render-x-forwarded-for") {
    if (source === "socket" && socketAddress && !LOOPBACKS.has(socketAddress)) return socketAddress;
    throw new Error("CLIENT_ADDRESS_SOURCE_NOT_CONFIGURED");
  }

  const trustedHops = Number(env.CFS_TRUSTED_PROXY_HOPS);
  if (!Number.isInteger(trustedHops) || trustedHops < 1 || trustedHops > 5) {
    throw new Error("CLIENT_ADDRESS_TRUSTED_HOPS_INVALID");
  }

  const forwarded = String(req?.headers?.["x-forwarded-for"] || "")
    .split(",")
    .map(value => value.trim())
    .filter(Boolean);
  if (forwarded.length < trustedHops) throw new Error("CLIENT_ADDRESS_FORWARDED_CHAIN_INVALID");
  const address = forwarded[forwarded.length - trustedHops];
  if (isIP(address) === 0) throw new Error("CLIENT_ADDRESS_FORWARDED_IP_INVALID");
  return address;
}
