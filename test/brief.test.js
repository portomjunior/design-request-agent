import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkBrief, followUpMessage, daysBetween } from "../src/core/brief.js";

const config = JSON.parse(readFileSync(new URL("../config/brief.config.json", import.meta.url)));
const today = "2027-01-04";
const full = {
  type: "landing-page",
  title: "Pricing page refresh",
  goal: "Visitors do not see the difference between plans and leave.",
  audience: "website visitors",
  deadline: "2027-01-13",
  references: "https://example.com/pricing",
  cta: "start free trial",
  copy: "Marketing writes it in the shared doc",
};

test("a complete brief passes", () => {
  const r = checkBrief(full, config, { today });
  assert.equal(r.complete, true);
  assert.equal(r.score, 1);
  assert.deepEqual(r.missing, []);
});

test("missing, vague and short fields are reported with a reason", () => {
  const r = checkBrief({ ...full, goal: "asap", cta: "", title: "Card" }, config, { today });
  assert.equal(r.complete, false);
  const reasons = Object.fromEntries(r.missing.map((m) => [m.key, m.reason]));
  assert.deepEqual(reasons, { title: "too short", goal: "too vague", cta: "missing" });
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
  const r = checkBrief({ type: "deck", title: "Checkout redesign" }, config, { today });
  const msg = followUpMessage(r, { name: "@ana" });
  assert.match(msg, /Thanks @ana!/);
  for (const m of r.missing) assert.ok(msg.includes(m.question));
});

test("daysBetween counts calendar days", () => {
  assert.equal(daysBetween("2027-01-04", "2027-01-07"), 3);
  assert.equal(daysBetween("2026-12-31", "2027-01-01"), 1);
});

test("each request type asks for its own details", () => {
  const common = { title: "Launch teaser", goal: "Announce the new feature to customers before launch.", audience: "customers", deadline: "2027-01-20", references: "https://brand.example.com" };
  const video = checkBrief({ ...common, type: "video" }, config, { today });
  assert.deepEqual(video.missing.map((m) => m.key), ["duration", "ratio", "channel", "script"]);
  const deck = checkBrief({ ...common, type: "deck" }, config, { today });
  assert.deepEqual(deck.missing.map((m) => m.key), ["occasion", "slides", "content"]);
});

test("a missing or unknown type is asked for, with the options", () => {
  const r = checkBrief({ ...full, type: undefined }, config, { today });
  assert.equal(r.missing[0].key, "type");
  assert.match(r.missing[0].question, /video \(Video or motion\)/);
  assert.equal(checkBrief({ ...full, type: "poster" }, config, { today }).missing[0].reason, "unknown type");
});

test("choice fields only accept their options", () => {
  const common = { type: "video", title: "Launch teaser", goal: "Announce the new feature to customers before launch.", audience: "customers", deadline: "2027-01-20", references: "https://brand.example.com", duration: "15 s", channel: "Instagram", script: "to write" };
  assert.equal(checkBrief({ ...common, ratio: "9:16" }, config, { today }).complete, true);
  assert.equal(checkBrief({ ...common, ratio: "portrait" }, config, { today }).missing[0].reason, "not one of the options");
});
