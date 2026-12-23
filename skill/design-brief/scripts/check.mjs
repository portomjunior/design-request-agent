// Check a brief with the same rules as design-request-agent.
//   node scripts/check.mjs brief.json
import { readFile } from "node:fs/promises";
import { checkBrief, followUpMessage } from "./brief.js";
import { prioritize } from "./priority.js";

const config = JSON.parse(await readFile(new URL("../config/brief.config.json", import.meta.url)));
const brief = JSON.parse(await readFile(process.argv[2] ?? "brief.json", "utf8"));
const today = new Date().toISOString().slice(0, 10);
const r = checkBrief(brief, config, { today });
if (r.complete) {
  const p = prioritize(brief, config, { today });
  console.log(`Brief complete. Priority ${p.level} (${p.reasons.join(", ")}).`);
} else {
  console.log(`Brief ${Math.round(r.score * 100)}% complete.\n\n${followUpMessage(r)}`);
  process.exitCode = 2;
}
