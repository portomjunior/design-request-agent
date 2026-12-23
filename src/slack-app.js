// Run the agent in Slack.  npm run slack
// Setup in 5 minutes: see "Run it in Slack" in the README.
// Socket Mode: no public URL or server to open, it runs from any computer or small host.

import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import bolt from "@slack/bolt";
import { createAgent } from "./core/agent.js";
import { createMemoryTasks, createOfflineLLM } from "./adapters/memory.js";
import { createSlackChat, registerSlack } from "./adapters/slack.js";
import { connectMcp, createMcpTasks } from "./adapters/mcp-tasks.js";
import { createClaudeLLM } from "./adapters/claude.js";

if (existsSync(".env")) process.loadEnvFile(".env");
const need = (name) => {
  if (!process.env[name]) {
    console.error(`Missing ${name}. Copy .env.example to .env and fill it in (see the README).`);
    process.exit(1);
  }
  return process.env[name];
};

const config = JSON.parse(await readFile(new URL("../config/brief.config.json", import.meta.url)));
const app = new bolt.App({ token: need("SLACK_BOT_TOKEN"), appToken: need("SLACK_APP_TOKEN"), socketMode: true });

let tasks = createMemoryTasks();
if (process.env.TASKS_RECIPE) {
  const recipe = JSON.parse(await readFile(process.env.TASKS_RECIPE, "utf8"));
  tasks = createMcpTasks({ client: await connectMcp(recipe.server), recipe });
  console.log(`Cards go to ${recipe.name} through MCP.`);
} else {
  console.log("No TASKS_RECIPE set: cards are kept in memory. Set it to send them to your task tool.");
}

// Claude is on when a key is set (or CLAUDE=on with an `ant auth login` profile).
const claudeOn = Boolean(process.env.ANTHROPIC_API_KEY) || process.env.CLAUDE === "on";
const llm = claudeOn ? createClaudeLLM({ config, model: process.env.CLAUDE_MODEL || undefined }) : createOfflineLLM();
console.log(claudeOn ? "Claude reviews briefs and drafts them from free text." : "Claude is off: briefs are checked with the rules only. Set ANTHROPIC_API_KEY to turn it on.");

const agent = createAgent({
  chat: createSlackChat({ client: app.client }),
  tasks,
  llm,
  config,
  teamChannel: need("SLACK_TEAM_CHANNEL"),
});
const designTeam = (process.env.DESIGN_TEAM ?? "").split(",").map((s) => s.trim()).filter(Boolean);
registerSlack(app, { agent, config, llm, designTeam });

await app.start();
console.log("Design request agent is running in Slack. Type /design in any channel.");
