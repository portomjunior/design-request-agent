// Copy the brief config and the core rules next to the visual form (docs/),
// so the form always checks briefs exactly like the agent does.
//   npm run build:form

import { copyFile, mkdir } from "node:fs/promises";

const root = new URL("../", import.meta.url);
export const FORM_FILES = [
  ["config/brief.config.json", "docs/lib/brief.config.json"],
  ["src/core/brief.js", "docs/lib/brief.js"],
  ["src/core/priority.js", "docs/lib/priority.js"],
];

if (import.meta.url === `file://${process.argv[1]}`) {
  await mkdir(new URL("docs/lib/", root), { recursive: true });
  for (const [from, to] of FORM_FILES) await copyFile(new URL(from, root), new URL(to, root));
  console.log("Form updated: docs/ now uses your current config.");
}
