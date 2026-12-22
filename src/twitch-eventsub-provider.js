import { providerRequest, ProviderHttpError } from "./provider-http.js";

// Twitch webhook EventSub deletion needs an app access token, not the
// creator's user access token. This helper is limited to verified cleanup and
// never creates subscriptions.
const SUBSCRIPTION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function unavailable(error) {
  return error instanceof ProviderHttpError && [
    "PROVIDER_TIMEOUT", "PROVIDER_NETWORK_ERROR"
  ].includes(error.code);
}

async function appAccessToken() {
  const result = await providerRequest({
    provider: "twitch",
    endpoint: "token",
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.TWITCH_CLIENT_ID,
      client_secret: process.env.TWITCH_CLIENT_SECRET,
      grant_type: "client_credentials"
    })
  });
  const token = result.data?.access_token;
  return typeof token === "string" && token ? token : null;
}

export async function deleteRemoteFollowSubscription(subscriptionId) {
  if (!SUBSCRIPTION_ID.test(String(subscriptionId || "")))
    return { deleted: false, reason: "invalid_subscription" };
  const clientId = process.env.TWITCH_CLIENT_ID;
  const clientSecret = process.env.TWITCH_CLIENT_SECRET;
  if (!clientId || !clientSecret)
    return { deleted: false, reason: "provider_not_configured" };
  let token;
  try {
    token = await appAccessToken();
  } catch (error) {
    return { deleted: false, reason: unavailable(error) ? "provider_unavailable" : "provider_auth_failed" };
  }
  if (!token) return { deleted: false, reason: "provider_auth_failed" };
  try {
    await providerRequest({
      provider: "twitch",
      endpoint: "eventsub",
      search: { id: subscriptionId },
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}`, "Client-Id": clientId },
      expectedStatuses: [204]
    });
    return { deleted: true };
  } catch (error) {
    if (error instanceof ProviderHttpError && error.status === 404)
      return { deleted: false, reason: "provider_not_found_or_not_owned" };
    if (unavailable(error)) return { deleted: false, reason: "provider_unavailable" };
    return { deleted: false, reason: "provider_delete_failed" };
  }
}
