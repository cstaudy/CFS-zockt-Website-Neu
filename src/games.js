import { currentAccount } from "./auth.js";
import { getPool } from "./db.js";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

const GAME_EVENT_TYPES = new Set(["follow", "like", "gift", "share", "chat", "subscribe", "cheer"]);
const MAX_PARTICIPANTS = 100;
const MAX_RECENT_HITS = 20;
const MAX_PROCESSED_EVENTS = 100;
const DEFAULTS = Object.freeze({
  title: "Community Battle", game_type: "chat_battle", enabled: true,
  team_a_name: "TEAM A", team_b_name: "TEAM B", target_score: 100,
  round_seconds: 180, rules: ""
});

function publicGameTokenHash(token) { return createHash("sha256").update(token).digest("hex"); }
function publicRuntimeView(runtime) {
  const view = JSON.parse(JSON.stringify(runtime));
  if (view.public_game && typeof view.public_game === "object") delete view.public_game.token_hash;
  return view;
}

function account(req) { return currentAccount(req); }
function boundedInt(value, fallback, min, max) {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? Math.max(min, Math.min(max, parsed)) : fallback;
}
function boundedText(value, fallback = "", max = 120) {
  return typeof value === "string" ? value.trim().slice(0, max) : fallback;
}

export function normalizeGameConfig(value = {}) {
  const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  return {
    ...DEFAULTS,
    title: boundedText(source.title, DEFAULTS.title, 80) || DEFAULTS.title,
    game_type: ["chat_battle", "community_quiz", "gift_rush"].includes(source.game_type) ? source.game_type : DEFAULTS.game_type,
    enabled: source.enabled === undefined ? DEFAULTS.enabled : Boolean(source.enabled),
    team_a_name: boundedText(source.team_a_name, DEFAULTS.team_a_name, 32) || DEFAULTS.team_a_name,
    team_b_name: boundedText(source.team_b_name, DEFAULTS.team_b_name, 32) || DEFAULTS.team_b_name,
    target_score: boundedInt(source.target_score, DEFAULTS.target_score, 1, 999999),
    round_seconds: boundedInt(source.round_seconds, DEFAULTS.round_seconds, 10, 7200),
    rules: boundedText(source.rules, "", 3000)
  };
}

export function normalizeGameRule(value = {}) {
  const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const eventType = boundedText(source.event_type, "", 30).toLowerCase();
  const team = source.team === "b" ? "b" : source.team === "a" ? "a" : null;
  if (!GAME_EVENT_TYPES.has(eventType) || !team) return null;
  return {
    label: boundedText(source.label, `${eventType} rule`, 120),
    enabled: source.enabled === undefined ? true : Boolean(source.enabled),
    event_type: eventType, team,
    points: boundedInt(source.points, 1, 1, 1000),
    amount_mode: source.amount_mode === "multiply" ? "multiply" : "fixed",
    min_amount: boundedInt(source.min_amount, 1, 1, 1000000),
    gift_name: boundedText(source.gift_name, "", 120), gift_id: boundedText(source.gift_id, "", 120)
  };
}

export function normalizeGameEvent(value = {}) {
  const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const eventType = boundedText(source.event_type, "", 30).toLowerCase();
  if (!GAME_EVENT_TYPES.has(eventType)) return null;
  const eventId = boundedText(source.event_id, "", 160);
  const actorId = boundedText(source.actor_id, "", 120);
  if ((eventId && !/^[a-zA-Z0-9._:-]{1,160}$/.test(eventId)) || (actorId && !/^[a-zA-Z0-9._:-]{1,120}$/.test(actorId))) return null;
  return {
    event_id: eventId || null, event_type: eventType, actor_id: actorId || null,
    actor_name: boundedText(source.actor_name, "LIVE Event", 120) || "LIVE Event",
    amount: boundedInt(source.amount, 1, 1, 1000000), gift_name: boundedText(source.gift_name, "", 120),
    gift_id: boundedText(source.gift_id, "", 120), message: boundedText(source.message, "", 1000),
    created_at: typeof source.created_at === "string" && Number.isFinite(Date.parse(source.created_at)) ? new Date(source.created_at).toISOString() : null,
    source: boundedText(source.source, "", 40)
  };
}

function blankRuntime(config = DEFAULTS) {
  return { status: "idle", title: config.title,
    state: { score_a: 0, score_b: 0, round: 1, target_score: config.target_score },
    participants: [], rankings: [], recent_hits: [], processed_event_ids: [], last_event: null };
}
function normalizeParticipant(value) {
  const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const id = boundedText(source.id, "", 120);
  if (!id || !/^[a-zA-Z0-9._:-]{1,120}$/.test(id)) return null;
  return { id, name: boundedText(source.name, id, 120) || id, team: source.team === "b" ? "b" : "a",
    score: boundedInt(source.score, 0, 0, 999999999), events: boundedInt(source.events, 0, 0, 1000000),
    joined_at: typeof source.joined_at === "string" && Number.isFinite(Date.parse(source.joined_at)) ? new Date(source.joined_at).toISOString() : null };
}

export function normalizeGameRuntime(value, config = DEFAULTS) {
  const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const base = blankRuntime(config);
  const status = new Set(["idle", "running", "paused", "finished"]).has(source.status) ? source.status : base.status;
  const participants = Array.isArray(source.participants) ? source.participants.map(normalizeParticipant).filter(Boolean).slice(0, MAX_PARTICIPANTS) : [];
  const rankings = participants.slice().sort((left, right) => right.score - left.score || left.name.localeCompare(right.name)).map((item, index) => ({ rank: index + 1, id: item.id, name: item.name, team: item.team, score: item.score, events: item.events }));
  const recentHits = Array.isArray(source.recent_hits) ? source.recent_hits.filter(item => item && typeof item === "object").slice(0, MAX_RECENT_HITS) : [];
  const processed = Array.isArray(source.processed_event_ids) ? source.processed_event_ids.filter(id => typeof id === "string").slice(-MAX_PROCESSED_EVENTS) : [];
  return { ...base, ...source, status, title: boundedText(source.title, config.title, 80),
    state: { score_a: boundedInt(source.state?.score_a, 0, 0, 999999999), score_b: boundedInt(source.state?.score_b, 0, 0, 999999999), round: boundedInt(source.state?.round, 1, 1, 999999), target_score: config.target_score },
    participants, rankings, recent_hits: recentHits, processed_event_ids: processed,
    last_event: source.last_event && typeof source.last_event === "object" ? source.last_event : null };
}

export function publicGamePayload(row) {
  if (!row || !row.runtime?.public_game?.enabled) return null;
  const config = normalizeGameConfig(row.config);
  const runtime = normalizeGameRuntime(row.runtime, config);
  return {
    game: {
      title: runtime.title || config.title,
      team_a_name: config.team_a_name, team_b_name: config.team_b_name,
      status: runtime.status, round: runtime.state.round,
      score_a: runtime.state.score_a, score_b: runtime.state.score_b,
      target_score: config.target_score,
      participants: runtime.rankings.slice(0, MAX_PARTICIPANTS).map(item => ({
        rank: item.rank, name: item.name, team: item.team, score: item.score, events: item.events
      })),
      recent_hits: runtime.recent_hits.slice(0, MAX_RECENT_HITS).map(item => ({
        event_type: item.event_type, team: item.team, points: item.points,
        actor_name: item.actor_name, gift_name: item.gift_name, created_at: item.created_at
      })),
      updated_at: row.updated_at || null
    }
  };
}

export async function getPublicGameRuntime(token) {
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{32,128}$/.test(token)) return { error: "GAME_OUTPUT_NOT_FOUND", status: 404 };
  const pool = getPool();
  if (!pool) return { error: "GAME_OUTPUT_NOT_FOUND", status: 404 };
  const result = await pool.query("select config,runtime,updated_at from creator_game_state where runtime->'public_game'->>'enabled'='true' and runtime->'public_game'->>'token_hash'=$1 limit 1", [publicGameTokenHash(token)]);
  const row = result.rows[0];
  if (!row) return { error: "GAME_OUTPUT_NOT_FOUND", status: 404 };
  const stored = Buffer.from(String(row.runtime?.public_game?.token_hash || ""), "hex");
  const expected = Buffer.from(publicGameTokenHash(token), "hex");
  if (stored.length !== expected.length || !timingSafeEqual(stored, expected)) return { error: "GAME_OUTPUT_NOT_FOUND", status: 404 };
  const payload = publicGamePayload(row);
  return payload ? { payload } : { error: "GAME_OUTPUT_NOT_FOUND", status: 404 };
}

function ruleMatches(rule, event) {
  if (!rule || rule.enabled === false || rule.event_type !== event.event_type || event.amount < rule.min_amount) return false;
  if (rule.event_type !== "gift") return true;
  if (rule.gift_name && rule.gift_name.toLowerCase() !== event.gift_name.toLowerCase()) return false;
  return !(rule.gift_id && rule.gift_id !== event.gift_id);
}

export function applyGameEventToRuntime(current, configValue, rulesValue, eventValue, now = new Date()) {
  const config = normalizeGameConfig(configValue);
  const event = normalizeGameEvent(eventValue);
  const rules = Array.isArray(rulesValue) ? rulesValue.map(normalizeGameRule).filter(Boolean) : [];
  const runtime = normalizeGameRuntime(current, config);
  if (!event) return { runtime, applied: false, reason: "INVALID_GAME_EVENT", hits: [] };
  if (event.event_id && runtime.processed_event_ids.includes(event.event_id)) return { runtime, applied: false, duplicate: true, hits: [] };
  if (event.event_id) runtime.processed_event_ids = [...runtime.processed_event_ids, event.event_id].slice(-MAX_PROCESSED_EVENTS);
  runtime.last_event = { ...event, created_at: event.created_at || now.toISOString() };
  if (runtime.status !== "running" || config.enabled === false) return { runtime, applied: false, reason: "GAME_NOT_RUNNING", hits: [] };
  const hits = [];
  for (const rule of rules) {
    if (!ruleMatches(rule, event)) continue;
    const points = Math.max(1, Math.min(1000000, rule.points * (rule.amount_mode === "multiply" ? event.amount : 1)));
    const key = rule.team === "b" ? "score_b" : "score_a";
    runtime.state[key] += points;
    let participant = runtime.participants.find(item => event.actor_id && item.id === event.actor_id);
    if (!participant && event.actor_id && runtime.participants.length < MAX_PARTICIPANTS) {
      participant = { id: event.actor_id, name: event.actor_name, team: rule.team, score: 0, events: 0, joined_at: now.toISOString() };
      runtime.participants.push(participant);
    }
    if (participant) { participant.score = Math.min(999999999, participant.score + points); participant.events = Math.min(1000000, participant.events + 1); participant.name = event.actor_name || participant.name; }
    hits.push({ event_id: event.event_id, event_type: event.event_type, team: rule.team, points, actor_id: event.actor_id, actor_name: event.actor_name, gift_name: event.gift_name, created_at: event.created_at || now.toISOString() });
  }
  runtime.recent_hits = [...hits, ...runtime.recent_hits].slice(0, MAX_RECENT_HITS);
  runtime.rankings = runtime.participants.slice().sort((left, right) => right.score - left.score || left.name.localeCompare(right.name)).map((item, index) => ({ rank: index + 1, id: item.id, name: item.name, team: item.team, score: item.score, events: item.events }));
  if (runtime.state.score_a >= config.target_score || runtime.state.score_b >= config.target_score) { runtime.status = "finished"; runtime.finished_at = now.toISOString(); }
  return { runtime, applied: hits.length > 0, hits };
}

export function normalizeTwitchGameEvent({ payload, verified }) {
  const type = verified?.subscription_type, event = payload?.event || {}, condition = payload?.subscription?.condition || {};
  const actorId = boundedText(event.user_id || event.chatter_user_id, "", 24);
  const actorName = boundedText(event.user_name || event.user_login || event.chatter_user_name || event.chatter_user_login, "LIVE Event", 120);
  const common = { event_id: verified?.id, actor_id: actorId, actor_name: actorName, source: "twitch_eventsub" };
  if (!condition.broadcaster_user_id) return null;
  if (type === "channel.follow") return normalizeGameEvent({ ...common, event_type: "follow", created_at: event.followed_at });
  if (type === "channel.subscribe") return normalizeGameEvent({ ...common, event_type: "subscribe", amount: 1 });
  if (type === "channel.cheer") return normalizeGameEvent({ ...common, event_type: "cheer", amount: event.bits, message: event.message });
  if (type === "channel.chat.message") return normalizeGameEvent({ ...common, event_type: "chat", amount: 1, message: event.message?.text, created_at: event.sent_at });
  return null;
}

async function saveRuntime(pool, accountId, config, runtime) {
  await pool.query("insert into creator_game_state(account_id,config,runtime) values($1,$2::jsonb,$3::jsonb) on conflict(account_id) do update set config=excluded.config,runtime=excluded.runtime,updated_at=now()", [accountId, JSON.stringify(config), JSON.stringify(runtime)]);
}
export async function applyGameEventForAccount({ client, accountId, event, now = new Date() }) {
  if (!client || !accountId) return { applied: false, reason: "NO_GAME_ACCOUNT" };
  const row = (await client.query("select config,runtime from creator_game_state where account_id=$1 for update", [accountId])).rows[0];
  if (!row) return { applied: false, reason: "NO_GAME_CONFIG" };
  const rules = (await client.query("select data from creator_game_rules where account_id=$1 order by updated_at desc", [accountId])).rows.map(item => item.data);
  const result = applyGameEventToRuntime(row.runtime, row.config, rules, event, now);
  await saveRuntime(client, accountId, normalizeGameConfig(row.config), result.runtime);
  return result;
}

export async function gameState(req, body = null) {
  const a = await account(req); if (!a) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const pool = getPool();
  if (body) { const config = normalizeGameConfig(body.state); const r = await pool.query("insert into creator_game_state(account_id,config) values($1,$2::jsonb) on conflict(account_id) do update set config=excluded.config,updated_at=now() returning config", [a.id, JSON.stringify(config)]); return { ok: true, state: r.rows[0].config }; }
  const r = await pool.query("select config from creator_game_state where account_id=$1", [a.id]);
  return { ok: true, state: normalizeGameConfig(r.rows[0]?.config || DEFAULTS) };
}

export async function gameRuntime(req, action = null, body = {}) {
  const a = await account(req); if (!a) return { error: "AUTHENTICATION_REQUIRED", status: 401 };
  const pool = getPool(), row = (await pool.query("select config,runtime from creator_game_state where account_id=$1", [a.id])).rows[0] || { config: DEFAULTS, runtime: null };
  const config = normalizeGameConfig(row.config); let runtime = normalizeGameRuntime(row.runtime, config); const now = new Date();
  if (action === "start") runtime = { ...runtime, status: "running", title: config.title, round_ends_at: new Date(now.getTime() + config.round_seconds * 1000).toISOString() };
  if (action === "stop") runtime = { ...runtime, status: "idle" };
  if (action === "pause" && runtime.status === "running") runtime = { ...runtime, status: "paused", paused_at: now.toISOString() };
  if (action === "resume" && runtime.status === "paused") runtime = { ...runtime, status: "running", resumed_at: now.toISOString() };
  if (action === "reset") runtime = { ...blankRuntime(config), title: config.title };
  if (action === "next_round") runtime = { ...runtime, status: "running", state: { ...runtime.state, score_a: 0, score_b: 0, round: runtime.state.round + 1, target_score: config.target_score }, round_ends_at: new Date(now.getTime() + config.round_seconds * 1000).toISOString() };
  if (action === "score" && runtime.status === "running") { const team = body.team === "b" ? "score_b" : "score_a"; runtime.state[team] = Math.min(999999999, runtime.state[team] + boundedInt(body.delta, 1, 1, 1000)); }
  if (action === "participant") {
    const id = boundedText(body.id, "", 120); if (!id || !/^[a-zA-Z0-9._:-]{1,120}$/.test(id)) return { error: "INVALID_GAME_PARTICIPANT", status: 400 };
    if (body.remove === true) runtime.participants = runtime.participants.filter(item => item.id !== id);
    else if (!runtime.participants.some(item => item.id === id) && runtime.participants.length < MAX_PARTICIPANTS) runtime.participants.push({ id, name: boundedText(body.name, id, 120) || id, team: body.team === "b" ? "b" : "a", score: 0, events: 0, joined_at: now.toISOString() });
    runtime = normalizeGameRuntime(runtime, config);
  }
  let sourceUrl = "";
  if (action === "publish") {
    if (config.enabled === false) return { error: "GAME_PROFILE_DISABLED", status: 409 };
    const token = randomBytes(32).toString("base64url");
    runtime.public_game = { enabled: true, token_hash: publicGameTokenHash(token), issued_at: now.toISOString() };
    sourceUrl = `/games/runtime.html?game=${encodeURIComponent(token)}`;
  }
  if (action === "revoke") runtime.public_game = { enabled: false, revoked_at: now.toISOString() };
  if (action === "event") { if (body.test_mode !== true) return { error: "GAME_EVENT_TEST_MODE_REQUIRED", status: 400 }; runtime = applyGameEventToRuntime(runtime, config, [], body.event, now).runtime; }
  await saveRuntime(pool, a.id, config, runtime); return { ok: true, runtime: publicRuntimeView(runtime), profile: config, ...(sourceUrl ? { source_url: sourceUrl } : {}) };
}

function rule(row) { return { id: row.id, ...row.data, created_at: row.created_at, updated_at: row.updated_at }; }
export async function gameRules(req, method, id, body) {
  const a = await account(req); if (!a) return { error: "AUTHENTICATION_REQUIRED", status: 401 }; const pool = getPool();
  if (method === "GET") { const r = await pool.query("select id,data,created_at,updated_at from creator_game_rules where account_id=$1 order by updated_at desc", [a.id]); const state = (await pool.query("select runtime from creator_game_state where account_id=$1", [a.id])).rows[0]?.runtime; return { ok: true, rules: r.rows.map(rule), recent_hits: Array.isArray(state?.recent_hits) ? state.recent_hits : [], limits: { max_rules: 50 } }; }
  if (method === "POST" || method === "PUT") {
    const data = normalizeGameRule(body || {}); if (!data) return { error: "INVALID_GAME_RULE", status: 400 };
    if (method === "POST") { const count = await pool.query("select count(*)::int as count from creator_game_rules where account_id=$1", [a.id]); if (Number(count.rows[0]?.count || 0) >= 50) return { error: "GAME_RULE_LIMIT_REACHED", status: 409 }; const r = await pool.query("insert into creator_game_rules(account_id,data) values($1,$2::jsonb) returning id,data,created_at,updated_at", [a.id, JSON.stringify(data)]); return { ok: true, rule: rule(r.rows[0]) }; }
    const r = await pool.query("update creator_game_rules set data=$3::jsonb,updated_at=now() where id=$1 and account_id=$2 returning id,data,created_at,updated_at", [id, a.id, JSON.stringify(data)]); return r.rows[0] ? { ok: true, rule: rule(r.rows[0]) } : { error: "GAME_RULE_NOT_FOUND", status: 404 };
  }
  if (method === "DELETE") { await pool.query("delete from creator_game_rules where id=$1 and account_id=$2", [id, a.id]); return { ok: true }; }
  return { error: "METHOD_NOT_ALLOWED", status: 405 };
}
