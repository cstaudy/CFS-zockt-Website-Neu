import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const draft = await readFile(new URL("../docs/operations/CREATOR_PLANNER_ANALYTICS_PREFLIGHT_SHOP_DRAFT.sql", import.meta.url), "utf8");
assert.match(draft, /DRAFT ONLY/);
for (const table of ["creator_planner_items", "creator_analytics_snapshots", "creator_stream_preflight_runs", "shop_product_visuals"]) assert.match(draft, new RegExp(`create table if not exists ${table}`));
assert.match(draft, /on delete cascade/);
assert.match(draft, /Rollback plan/);
assert.doesNotMatch(draft, /insert into|update |delete from/i);
assert.equal(await (async () => { try { await readFile(new URL("../migrations/037_creator_planner.sql", import.meta.url)); return true; } catch { return false; } })(), false);
console.log("Auftrag 14.14 draft package: planner, analytics, preflight and shop schema is additive-only and unregistered.");
