import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createAgent, createMemoryChat, createMemoryTasks, createOfflineLLM } from "../src/index.js";

const config = JSON.parse(readFileSync(new URL("../config/brief.config.json", import.meta.url)));

function setup(llm = createOfflineLLM()) {
  let now = new Date("2027-01-04T09:00:00Z");
  const chat = createMemoryChat();
  const tasks = createMemoryTasks();
  const agent = createAgent({ chat, tasks, llm, config, clock: () => now });
  return { agent, chat, tasks, setNow: (iso) => (now = new Date(iso)) };
}

const brief = {
  type: "screen",
  platform: "iOS",
  userStory: "A new user opens the app and understands it in one screen before signing up.",
  currentState: "new",
  constraints: "none",
  title: "New onboarding screen",
  goal: "Half of new users leave on the first screen of the app.",
  audience: "new users",
  deadline: "2027-01-07",
  references: "https://figma.com/file/x",
  impact: "customers",
};

test("an incomplete brief is stopped and no card is created", async () => {
  const { agent, chat, tasks } = setup();
  const r = await agent.submit({ title: "Onboarding screen" }, "@ana");
  assert.equal(r.status, "needs_info");
  assert.equal(tasks.cards.size, 0);
  assert.equal(chat.messages[0].to, "@ana");
  assert.match(chat.messages[0].text, /Business goal \(missing\)/);
});

test("answering the questions creates a prioritized card and tells the team", async () => {
  const { agent, chat, tasks } = setup();
  const r = await agent.submit({ title: brief.title }, "@ana");
  const done = await agent.answer(r.id, brief);
  assert.equal(done.status, "ready");
  assert.equal(done.priority.level, "P1");
  const card = tasks.cards.get(done.cardId);
  assert.equal(card.title, "[P1] New onboarding screen");
  assert.match(card.description, /Type: Product screen or flow/);
  assert.match(card.description, /Platform: iOS/);
  assert.deepEqual(card.labels, ["screen", "customers"]);
  assert.ok(chat.messages.some((m) => m.to === "#design-requests" && m.text.includes("P1")));
});

test("status changes update the card and the requester, and feed the metrics", async () => {
  const { agent, chat, tasks, setNow } = setup();
  const r = await agent.submit(brief, "@ana");
  setNow("2027-01-05T09:00:00Z");
  await agent.setStatus(r.id, "in_progress");
  setNow("2027-01-06T09:00:00Z");
  await agent.setStatus(r.id, "done");
  assert.equal(tasks.cards.get(r.cardId).status, "done");
  assert.match(chat.messages.at(-1).text, /is now: Done/);
  const m = agent.metrics();
  assert.equal(m.medianDaysToDone, 2);
  assert.equal(m.completeOnFirstTry, 1);
});

test("questions from the AI adapter are added to the follow-up", async () => {
  const llm = { reviewBrief: async () => ["Is this for iOS, Android or both?"] };
  const { agent, chat } = setup(llm);
  const r = await agent.submit(brief, "@ana");
  assert.equal(r.status, "needs_info");
  assert.match(chat.messages[0].text, /iOS, Android or both/);
});

test("a missing adapter method fails early with a clear message", () => {
  assert.throws(
    () => createAgent({ chat: {}, tasks: createMemoryTasks(), llm: createOfflineLLM(), config }),
    /chat adapter is missing: send/
  );
});
