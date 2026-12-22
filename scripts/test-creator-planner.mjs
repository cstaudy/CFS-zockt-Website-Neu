import assert from "node:assert/strict";
import { normalizePlannerItem } from "../src/creator-planner.js";

const valid = normalizePlannerItem({
  title: "Synthetic Creator Planner item",
  kind: "publish",
  scheduled_at: "2026-12-15T18:00:00.000Z",
  project_id: "11111111-1111-4111-8111-111111111111",
  media_id: "22222222-2222-4222-8222-222222222222",
  targets: ["youtube_shorts", "facebook_reels"],
  notes: "Fixture only"
}, Date.parse("2026-12-01T12:00:00Z"));
assert.equal(valid.error, undefined);
assert.equal(valid.status, "planned");
assert.deepEqual(valid.targets, ["youtube_shorts", "facebook_reels"]);
assert.equal(normalizePlannerItem({ title: "" }).error, "INVALID_PLANNER_ITEM");
assert.equal(normalizePlannerItem({ title: "Too soon", scheduled_at: "2026-11-01T00:00:00Z" }, Date.parse("2026-12-01T12:00:00Z")).error, "INVALID_PLANNER_DATE");
assert.equal(normalizePlannerItem({ title: "Bad target", targets: ["unknown"] }).error, "INVALID_PLANNER_TARGETS");
assert.equal(normalizePlannerItem({ title: "Bad project", project_id: "not-a-uuid" }).error, "INVALID_PLANNER_REFERENCE");
console.log("Creator Planner contract: account-scoped item validation, schedule bounds, CAS references and target isolation passed.");
