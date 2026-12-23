// Print a blank brief for a request type, with every question, ready to fill in.
//   npm run template -- video
//   npm run template            (lists the types)

import { readFile } from "node:fs/promises";
import { fieldsFor, requestTypeOptions } from "../src/core/brief.js";

const config = JSON.parse(await readFile(new URL("../config/brief.config.json", import.meta.url)));
const type = process.argv[2];

if (!type || !config.requestTypes[type]) {
  console.log("Usage: npm run template -- <type>\n\nTypes:");
  for (const o of requestTypeOptions(config)) console.log(`  ${o.key.padEnd(14)} ${o.label}`);
  process.exit(type ? 1 : 0);
}

const brief = { type };
for (const f of fieldsFor(type, config)) {
  const hint = f.type === "choice" ? ` Options: ${f.options.join(" | ")}.` : "";
  brief[f.key] = `${f.optional ? "(optional) " : ""}${f.question}${hint}`;
}
console.log(JSON.stringify(brief, null, 2));
console.error(`\nReplace each question with your answer, save as a .json file, then run: npm run check -- your-file.json`);
