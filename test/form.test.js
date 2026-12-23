import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FORM_FILES } from "../scripts/build-form.js";

test("the form and the skill use the current config and rules (run npm run build if this fails)", () => {
  for (const [from, to] of FORM_FILES) {
    const a = readFileSync(new URL(`../${from}`, import.meta.url), "utf8");
    const b = readFileSync(new URL(`../${to}`, import.meta.url), "utf8");
    assert.equal(b, a, `${to} is out of date`);
  }
});
