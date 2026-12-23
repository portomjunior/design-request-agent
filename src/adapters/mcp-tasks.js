// One task adapter for every tool that has an MCP server: Linear, Asana, Jira, Notion, Trello...
// Tool differences live in a small JSON "recipe" (see recipes/tasks/), not in code.
//
// Safety by design:
// - the adapter only ever calls the two tools named in the recipe (create a card, change its status);
// - secrets never live in a recipe: they are read from environment variables, written {{env.NAME}}.

import { Client } from "@modelcontextprotocol/sdk/client/index.js";

/**
 * Connect to an MCP server described by a recipe's `server` block.
 *   { "command": "npx", "args": ["-y", "some-mcp-server"], "env": { "TOKEN": "{{env.TOKEN}}" } }  local server
 *   { "url": "https://example.com/mcp", "headers": { "Authorization": "Bearer {{env.TOKEN}}" } }   remote server
 */
export async function connectMcp(server, { env = process.env, name = "design-request-agent" } = {}) {
  const resolved = fill(server, { env });
  const client = new Client({ name, version: "0.2.0" });
  let transport;
  if (resolved.url) {
    const { StreamableHTTPClientTransport } = await import("@modelcontextprotocol/sdk/client/streamableHttp.js");
    transport = new StreamableHTTPClientTransport(new URL(resolved.url), { requestInit: { headers: resolved.headers ?? {} } });
  } else if (resolved.command) {
    const { StdioClientTransport } = await import("@modelcontextprotocol/sdk/client/stdio.js");
    transport = new StdioClientTransport({ command: resolved.command, args: resolved.args ?? [], env: { ...pathOnly(env), ...(resolved.env ?? {}) } });
  } else {
    throw new Error('The recipe\'s "server" needs a "url" or a "command"');
  }
  await client.connect(transport);
  return client;
}

/**
 * @param {object} options
 * @param {Client} options.client  a connected MCP client (from connectMcp, or any transport)
 * @param {object} options.recipe  see recipes/tasks/*.json
 * @param {Record<string,string>} [options.env]
 * @returns {import("./contracts.js").TaskAdapter}
 */
export function createMcpTasks({ client, recipe, env = process.env }) {
  validateRecipe(recipe);
  const allowed = new Set([recipe.createCard.tool, recipe.setStatus?.tool].filter(Boolean));

  async function call(tool, args) {
    if (!allowed.has(tool)) throw new Error(`Refusing to call "${tool}": not allowed by the recipe`);
    const result = await client.callTool({ name: tool, arguments: args });
    if (result.isError) throw new Error(`${recipe.name}: "${tool}" failed: ${textOf(result) || "no details"}`);
    return result;
  }

  return {
    async createCard(card) {
      const vars = { ...card, labels: card.labels ?? [], priorityNumber: recipe.priorityMap?.[card.priority] ?? null, env };
      const result = await call(recipe.createCard.tool, fill(recipe.createCard.args, vars));
      const data = dataOf(result);
      const id = pick(data, recipe.createCard.idFrom ?? "id");
      if (id == null) throw new Error(`${recipe.name}: could not find the card id at "${recipe.createCard.idFrom ?? "id"}" in the reply`);
      return { id: String(id), url: pick(data, recipe.createCard.urlFrom ?? "url") ?? undefined };
    },

    async setStatus(cardId, status) {
      if (!recipe.setStatus) return; // the tool has no status step: the card simply stays where it is
      const target = recipe.statusMap?.[status];
      if (target == null) return; // this status is not tracked in the tool
      const vars = { cardId, status, target: fill(target, { env }), env };
      await call(recipe.setStatus.tool, fill(recipe.setStatus.args, vars));
    },
  };
}

/** Check a recipe early and explain what is wrong in plain words. */
export function validateRecipe(recipe) {
  const problems = [];
  if (!recipe?.name) problems.push('"name" is missing');
  if (!recipe?.createCard?.tool) problems.push('"createCard.tool" is missing');
  if (recipe?.createCard && typeof recipe.createCard.args !== "object") problems.push('"createCard.args" must be an object');
  if (recipe?.setStatus && !recipe.setStatus.tool) problems.push('"setStatus.tool" is missing');
  if (problems.length) throw new Error(`Invalid recipe: ${problems.join("; ")}`);
}

// ---------- helpers ----------

/**
 * Replace {{path}} placeholders. A value that is exactly one placeholder keeps its type
 * (numbers, arrays); placeholders inside longer text are turned into text.
 */
export function fill(value, vars) {
  if (typeof value === "string") {
    const whole = value.match(/^\{\{\s*([\w.]+)\s*\}\}$/);
    if (whole) return lookup(vars, whole[1]);
    return value.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, path) => {
      const v = lookup(vars, path);
      return v == null ? "" : Array.isArray(v) ? v.join(", ") : String(v);
    });
  }
  if (Array.isArray(value)) return value.map((v) => fill(v, vars));
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      const filled = fill(v, vars);
      if (filled !== undefined && filled !== null) out[k] = filled;
    }
    return out;
  }
  return value;
}

function lookup(vars, path) {
  if (path.startsWith("env.")) {
    const name = path.slice(4);
    const v = vars.env?.[name];
    if (v == null || v === "") throw new Error(`Missing environment variable ${name} (see .env.example)`);
    return v;
  }
  return pick(vars, path);
}

/** Read a dotted path such as "issue.id" or "data.0.url". */
export function pick(obj, path) {
  return path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

function textOf(result) {
  return (result.content ?? []).filter((c) => c.type === "text").map((c) => c.text).join("\n");
}

/** MCP replies can be structured, JSON in text, or plain text. Try them in that order. */
function dataOf(result) {
  if (result.structuredContent) return result.structuredContent;
  const text = textOf(result);
  try {
    return JSON.parse(text);
  } catch {
    return { text };
  }
}

/** Local servers get PATH and HOME only, plus what the recipe passes: no accidental leak of other secrets. */
function pathOnly(env) {
  const keep = {};
  for (const k of ["PATH", "HOME", "USERPROFILE", "SystemRoot"]) if (env[k]) keep[k] = env[k];
  return keep;
}
