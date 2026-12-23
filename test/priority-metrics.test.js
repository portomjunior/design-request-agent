import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { prioritize } from "../src/core/priority.js";
import { median, summarize } from "../src/core/metrics.js";
import { move, canMove } from "../src/core/workflow.js";

const config = JSON.parse(readFileSync(new URL("../config/brief.config.json", import.meta.url)));
const today = "2027-01-04";

test("priority is impact x urgency", () => {
  assert.equal(prioritize({ impact: "revenue", deadline: "2027-01-06" }, config, { today }).level, "P1");
  assert.equal(prioritize({ impact: "customers", deadline: "2027-01-12" }, config, { today }).level, "P2");
  assert.equal(prioritize({ impact: "internal", deadline: "2027-02-01" }, config, { today }).level, "P3");
  assert.equal(prioritize({ deadline: "2027-02-01" }, config, { today }).reasons[0], "impact: internal");
});

test("median handles odd, even and empty lists", () => {
  assert.equal(median([5, 1, 3]), 3);
  assert.equal(median([4, 1, 3, 2]), 2.5);
  assert.equal(median([]), null);
});

test("the workflow refuses impossible moves", () => {
  assert.equal(canMove("ready", "in_progress"), true);
  assert.equal(canMove("done", "ready"), false);
  assert.throws(() => move({ status: "done", history: [] }, "ready", "x"));
});

test("summary counts stopped briefs and request-to-done time", () => {
  const req = (createdAt, history) => ({ createdAt, status: history.at(-1).status, history });
  const m = summarize([
    req("2027-01-04T09:00:00Z", [{ status: "submitted", at: "2027-01-04T09:00:00Z" }, { status: "ready", at: "2027-01-04T09:00:00Z" }, { status: "done", at: "2027-01-06T09:00:00Z" }]),
    req("2027-01-04T10:00:00Z", [{ status: "submitted", at: "2027-01-04T10:00:00Z" }, { status: "needs_info", at: "2027-01-04T10:00:00Z" }, { status: "ready", at: "2027-01-05T10:00:00Z" }, { status: "done", at: "2027-01-08T10:00:00Z" }]),
    req("2027-01-05T10:00:00Z", [{ status: "submitted", at: "2027-01-05T10:00:00Z" }, { status: "needs_info", at: "2027-01-05T10:00:00Z" }]),
  ]);
  assert.deepEqual(m, { requests: 3, done: 2, completionRate: 0.67, medianDaysToDone: 3, completeOnFirstTry: 0.33, incompleteBriefsStopped: 2 });
});
