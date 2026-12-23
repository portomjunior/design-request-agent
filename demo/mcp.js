// The same agent, but the cards go to a task board through MCP.
// Uses the fake board server in scripts/: no account needed.
//   npm run demo:mcp
// To use your own tool, pass its recipe:  npm run demo:mcp -- recipes/tasks/linear.json

import { readFile } from "node:fs/promises";
import { createAgent, createOfflineLLM } from "../src/index.js";
import { connectMcp, createMcpTasks } from "../src/adapters/mcp-tasks.js";

const config = JSON.parse(await readFile(new URL("../config/brief.config.json", import.meta.url)));
const recipe = JSON.parse(await readFile(process.argv[2] ?? new URL("../recipes/tasks/example.json", import.meta.url), "utf8"));

const client = await connectMcp(recipe.server);
const { tools } = await client.listTools();
console.log(`Connected to "${recipe.name}" over MCP (${tools.length} tools). The agent may only use: ${recipe.createCard.tool}, ${recipe.setStatus?.tool}.\n`);

const tasks = createMcpTasks({ client, recipe });
const logged = {
  createCard: async (card) => {
    const r = await tasks.createCard(card);
    console.log(`  board ← created ${r.id}: ${card.title}  ${r.url ?? ""}`);
    return r;
  },
  setStatus: async (id, status) => {
    await tasks.setStatus(id, status);
    console.log(`  board ← moved ${id} to ${recipe.statusMap?.[status] ?? status}`);
  },
};
const chat = { send: async (to, text) => console.log(`  chat → ${to}: ${text.split("\n")[0]}`) };
const agent = createAgent({ chat, tasks: logged, llm: createOfflineLLM(), config });

const in3days = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
console.log("A complete brief arrives:");
const r = await agent.submit({
  type: "screen",
  title: "New onboarding screen",
  goal: "Half of new users leave on the first screen of the app.",
  audience: "new users",
  platform: "iOS",
  userStory: "A new user opens the app, understands what it does in one screen and taps to create an account.",
  currentState: "new",
  constraints: "none",
  deadline: in3days,
  references: "https://figma.com/file/current-onboarding",
  impact: "customers",
}, "@ana");

console.log("\nThe design team works on it:");
for (const s of ["in_progress", "in_review", "done"]) await agent.setStatus(r.id, s);

await client.close();
console.log("\nSame agent, any task tool: only the recipe changes.");
