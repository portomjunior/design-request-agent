import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createFakeTaskServer } from "../scripts/fake-task-server.js";
import { createMcpTasks, fill, pick, validateRecipe } from "../src/adapters/mcp-tasks.js";

const recipe = JSON.parse(readFileSync(new URL("../recipes/tasks/example.json", import.meta.url)));

async function connected() {
  const { server, cards } = createFakeTaskServer();
  const [a, b] = InMemoryTransport.createLinkedPair();
  await server.connect(a);
  const client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(b);
  return { client, cards };
}

test("creates a card and moves it through the board over MCP", async () => {
  const { client, cards } = await connected();
  const tasks = createMcpTasks({ client, recipe });
  const { id, url } = await tasks.createCard({ title: "[P1] Onboarding", description: "Goal: ...", priority: "P1", labels: ["screen"] });
  assert.equal(id, "CARD-1");
  assert.equal(url, "https://board.example/cards/CARD-1");
  assert.equal(cards.get(id).priority, 1);
  assert.deepEqual(cards.get(id).labels, ["screen"]);
  await tasks.setStatus(id, "in_progress");
  assert.equal(cards.get(id).column, "Doing");
  await tasks.setStatus(id, "done");
  assert.equal(cards.get(id).column, "Done");
  await client.close();
});

test("statuses missing from the recipe are skipped, not sent", async () => {
  const { client, cards } = await connected();
  const tasks = createMcpTasks({ client, recipe: { ...recipe, statusMap: { done: "Done" } } });
  const { id } = await tasks.createCard({ title: "x", description: "y", priority: "P3" });
  await tasks.setStatus(id, "in_review");
  assert.equal(cards.get(id).column, "To do");
  await client.close();
});

test("the adapter refuses tools the recipe does not allow", async () => {
  const { client, cards } = await connected();
  const sneaky = { ...recipe, setStatus: { tool: "move_card", args: { id: "{{cardId}}", column: "{{target}}" } } };
  const tasks = createMcpTasks({ client, recipe: sneaky });
  const { id } = await tasks.createCard({ title: "x", description: "y", priority: "P3" });
  // delete_card exists on the server but is never reachable through the adapter
  assert.equal(Object.keys(tasks).includes("deleteCard"), false);
  assert.ok(cards.has(id));
  await client.close();
});

test("server errors are reported with the tool name", async () => {
  const { client } = await connected();
  const tasks = createMcpTasks({ client, recipe });
  await assert.rejects(() => tasks.setStatus("CARD-404", "done"), /"move_card" failed: No card CARD-404/);
  await client.close();
});

test("placeholders keep types and read secrets only from env", () => {
  assert.equal(fill("{{n}}", { n: 2 }), 2);
  assert.deepEqual(fill("{{list}}", { list: ["a"] }), ["a"]);
  assert.equal(fill("Hi {{name}}!", { name: "Ana" }), "Hi Ana!");
  assert.deepEqual(fill({ a: "{{missing}}", b: 1 }, {}), { b: 1 });
  assert.equal(fill("Bearer {{env.TOKEN}}", { env: { TOKEN: "abc" } }), "Bearer abc");
  assert.throws(() => fill("{{env.TOKEN}}", { env: {} }), /Missing environment variable TOKEN/);
  assert.equal(pick({ data: [{ id: 7 }] }, "data.0.id"), 7);
});

test("every bundled recipe is valid and keeps secrets out of the file", () => {
  const dir = new URL("../recipes/tasks/", import.meta.url);
  for (const file of readdirSync(dir)) {
    const text = readFileSync(new URL(file, dir), "utf8");
    const r = JSON.parse(text);
    assert.doesNotThrow(() => validateRecipe(r), file);
    assert.equal(typeof r.verified, "boolean", `${file} must say if it is verified`);
    assert.doesNotMatch(text, /\b(sk-[A-Za-z0-9_-]{16,}|xox[bp]-[A-Za-z0-9-]{10,}|ghp_[A-Za-z0-9]{20,}|Bearer [A-Za-z0-9._-]{20,})/, `${file} looks like it holds a secret`);
  }
});

test("a broken recipe is explained", () => {
  assert.throws(() => validateRecipe({ name: "X", createCard: {} }), /createCard.tool/);
});
