import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkBrief, followUpMessage, daysBetween } from "../src/core/brief.js";

const config = JSON.parse(readFileSync(new URL("../config/brief.config.json", import.meta.url)));
const today = "2027-01-04";
const full = {
  title: "Pricing page refresh",
  goal: "Visitors do not see the difference between plans and leave.",
  audience: "website visitors",
  deliverable: "landing page",
  deadline: "2027-01-13",
  references: "https://example.com/pricing",
};

test("a complete brief passes", () => {
  const r = checkBrief(full, config, { today });
  assert.equal(r.complete, true);
  assert.equal(r.score, 1);
  assert.deepEqual(r.missing, []);
});

test("missing, vague and short fields are reported with a reason", () => {
  const r = checkBrief({ ...full, goal: "asap", deliverable: "", title: "Card" }, config, { today });
  assert.equal(r.complete, false);
  const reasons = Object.fromEntries(r.missing.map((m) => [m.key, m.reason]));
  assert.deepEqual(reasons, { title: "too short", goal: "too vague", deliverable: "missing" });
});

test("deadlines must be real dates in the future", () => {
  assert.equal(checkBrief({ ...full, deadline: "next week" }, config, { today }).missing[0].reason, "not a date");
  assert.equal(checkBrief({ ...full, deadline: "2026-12-01" }, config, { today }).missing[0].reason, "in the past");
});

test("references need at least one link", () => {
  assert.equal(checkBrief({ ...full, references: "see the old file" }, config, { today }).missing[0].reason, "no link");
});

test("optional fields can be empty but not vague", () => {
  assert.equal(checkBrief({ ...full, successMetric: "" }, config, { today }).complete, true);
  assert.equal(checkBrief({ ...full, successMetric: "tbd" }, config, { today }).complete, false);
});

test("the follow-up message lists every question", () => {
  const r = checkBrief({ title: "Checkout redesign" }, config, { today });
  const msg = followUpMessage(r, { name: "@ana" });
  assert.match(msg, /Thanks @ana!/);
  for (const m of r.missing) assert.ok(msg.includes(m.question));
});

test("daysBetween counts calendar days", () => {
  assert.equal(daysBetween("2027-01-04", "2027-01-07"), 3);
  assert.equal(daysBetween("2026-12-31", "2027-01-01"), 1);
});
