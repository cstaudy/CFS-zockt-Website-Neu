import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const central = await readFile(new URL("./configure-local-platforms.ps1", import.meta.url), "utf8");
const twitchShim = await readFile(new URL("./configure-local-twitch.ps1", import.meta.url), "utf8");

assert.match(central, /LOCALAPPDATA/);
assert.match(central, /Export-Clixml/);
assert.match(central, /Import-Clixml/);
assert.match(central, /legacyConfigFile/);
assert.match(central, /TwitchRedirectUri = "http:\/\/localhost:\$webPort\/auth\/twitch\/callback"/);
assert.match(central, /TikTokRedirectUri = "http:\/\/localhost:\$webPort\/api\/auth\/tiktok\/callback"/);
assert.match(central, /YouTubeRedirectUri = "http:\/\/localhost:\$webPort\/auth\/youtube\/callback"/);
assert.match(central, /InstagramRedirectUri = "http:\/\/localhost:\$webPort\/auth\/instagram\/callback"/);
assert.match(central, /TWITCH_EVENTSUB_INGESTION_ENABLED.*"false"/);
assert.match(central, /pg_isready\.exe/);
assert.match(central, /api\/ready/);
assert.match(central, /nicht verifizierten Prozess/);
assert.match(central, /Twitch.*Client-ID/);
assert.match(central, /YouTube.*Client-ID/);
assert.match(central, /TikTok.*Client-Key/);
assert.match(central, /Discord Guild-ID/);
assert.match(central, /Instagram App-ID/);
assert.doesNotMatch(central, /TWITCH_EVENTSUB_INGESTION_ENABLED\s*=\s*["']true/i);
assert.doesNotMatch(central, /Start-Process[^\n]*TWITCH_CLIENT_SECRET/i);
assert.match(twitchShim, /configure-local-platforms\.ps1/);
assert.doesNotMatch(twitchShim, /Read-Host/);

console.log("local platform configurator contract: PASS");
