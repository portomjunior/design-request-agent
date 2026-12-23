// Check your own brief from a JSON file, without any account:
//   npm run check -- my-brief.json
// Examples of complete briefs, one per type, are in demo/briefs/.

import { readFile } from "node:fs/promises";
import { checkBrief, followUpMessage, prioritize } from "../src/index.js";

const file = process.argv[2];
if (!file) {
  console.log("Usage: npm run check -- path/to/brief.json");
  process.exit(1);
}
const config = JSON.parse(await readFile(new URL("../config/brief.config.json", import.meta.url)));
const brief = JSON.parse(await readFile(file, "utf8"));
const today = new Date().toISOString().slice(0, 10);
const result = checkBrief(brief, config, { today });

if (result.complete) {
  const p = prioritize(brief, config, { today });
  console.log(`Brief complete. Priority ${p.level} (${p.reasons.join(", ")}).`);
} else {
  console.log(`Brief ${Math.round(result.score * 100)}% complete.\n`);
  console.log(followUpMessage(result));
  process.exitCode = 2;
}
