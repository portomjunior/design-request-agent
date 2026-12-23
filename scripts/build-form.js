// Copy the brief config and the core rules into the visual form (docs/) and the
// Claude skill (skill/design-brief/), so both check briefs exactly like the agent.
// Then zip the skill for upload to Claude.
//   npm run build

import { copyFile, mkdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";

const root = new URL("../", import.meta.url);
export const FORM_FILES = [
  ["config/brief.config.json", "docs/lib/brief.config.json"],
  ["src/core/brief.js", "docs/lib/brief.js"],
  ["src/core/priority.js", "docs/lib/priority.js"],
  ["config/brief.config.json", "skill/design-brief/config/brief.config.json"],
  ["src/core/brief.js", "skill/design-brief/scripts/brief.js"],
  ["src/core/priority.js", "skill/design-brief/scripts/priority.js"],
];

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const [from, to] of FORM_FILES) {
    await mkdir(new URL(to.slice(0, to.lastIndexOf("/") + 1), root), { recursive: true });
    await copyFile(new URL(from, root), new URL(to, root));
  }
  const skillDir = new URL("skill/", root).pathname;
  execFileSync("rm", ["-f", "design-brief.zip"], { cwd: skillDir });
  execFileSync("zip", ["-qrX", "design-brief.zip", "design-brief"], { cwd: skillDir });
  console.log("Form and skill updated with your current config. Skill zip: skill/design-brief.zip");
}
