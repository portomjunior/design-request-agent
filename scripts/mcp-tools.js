// List the tools an MCP server offers, to write or check a recipe.
//   npm run mcp:tools -- recipes/tasks/linear.json

import { readFile } from "node:fs/promises";
import { connectMcp } from "../src/adapters/mcp-tasks.js";

const file = process.argv[2];
if (!file) {
  console.log("Usage: npm run mcp:tools -- recipes/tasks/<tool>.json");
  process.exit(1);
}
const recipe = JSON.parse(await readFile(file, "utf8"));
const client = await connectMcp(recipe.server);
const { tools } = await client.listTools();
console.log(`${recipe.name}: ${tools.length} tools\n`);
for (const t of tools) {
  const args = Object.keys(t.inputSchema?.properties ?? {}).join(", ");
  const used = [recipe.createCard?.tool, recipe.setStatus?.tool].includes(t.name) ? "  ← used by the recipe" : "";
  console.log(`- ${t.name}(${args})${used}\n  ${t.description ?? ""}`);
}
for (const needed of [recipe.createCard?.tool, recipe.setStatus?.tool].filter(Boolean)) {
  if (!tools.some((t) => t.name === needed)) console.log(`\nWarning: the recipe uses "${needed}", which this server does not offer. Update the recipe.`);
}
await client.close();
