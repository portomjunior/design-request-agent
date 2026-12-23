import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createAgent } from "../src/core/agent.js";
import { createMemoryTasks, createOfflineLLM } from "../src/adapters/memory.js";
import { briefView, createSlackChat, formErrors, readBrief, registerSlack, typePickerView } from "../src/adapters/slack.js";

const config = JSON.parse(readFileSync(new URL("../config/brief.config.json", import.meta.url)));
const today = "2027-03-01";
const clock = () => new Date(`${today}T10:00:00Z`);

// A fake Slack: records what the bot posts and the handlers it registers.
function fakeSlack() {
  const posted = [];
  const opened = [];
  const handlers = { command: {}, view: {}, action: {} };
  const client = { chat: { postMessage: async (m) => posted.push(m) }, views: { open: async (v) => opened.push(v) } };
  const app = { command: (n, h) => (handlers.command[n] = h), view: (n, h) => (handlers.view[n] = h), action: (n, h) => (handlers.action[n] = h), client };
  return { app, client, posted, opened, handlers };
}

// Build Slack's view.state.values from a plain object, the way Slack sends it back.
function stateFor(view, answers) {
  const values = {};
  for (const b of view.blocks.filter((b) => b.type === "input")) {
    const a = answers[b.block_id];
    if (a == null) continue;
    const el = b.element.type;
    values[b.block_id] = { v: el === "datepicker" ? { selected_date: a } : el === "static_select" ? { selected_option: { value: a } } : { value: a } };
  }
  return { ...view, state: { values } };
}

const video = {
  title: "Savings launch teaser", goal: "Create curiosity before launch day so customers turn on notifications.",
  audience: "existing customers", deadline: "2027-03-03", references: "https://brand.example.com/kit",
  videoType: "teaser", duration: "15 seconds", ratio: "9:16", channel: "Instagram Reels", script: "to write",
  finalCopy: "Something new is coming.", audio: "music", deliveryFormat: "MP4", impact: "customers",
};

test("the type picker lists every type from the config", () => {
  const v = typePickerView(config);
  const opts = v.blocks[1].element.options.map((o) => o.value);
  assert.deepEqual(opts, Object.keys(config.requestTypes));
});

test("the brief form has the right Slack inputs for each field", () => {
  const v = briefView("video", config);
  const byId = Object.fromEntries(v.blocks.map((b) => [b.block_id, b]));
  assert.equal(byId.deadline.element.type, "datepicker");
  assert.equal(byId.ratio.element.type, "static_select");
  assert.equal(byId.goal.element.multiline, true);
  assert.equal(byId.successMetric.optional, true);
  assert.equal(byId.duration.optional, false);
  assert.ok(byId.impact);
  for (const b of v.blocks) assert.ok(b.label.text.length <= 150 && b.hint.text.length <= 2000);
  assert.ok(v.title.text.length <= 24);
});

test("every type builds a valid form", () => {
  for (const type of Object.keys(config.requestTypes)) {
    const v = briefView(type, config);
    assert.ok(v.blocks.length >= 6, type);
    assert.ok(v.blocks.length <= 100, type);
  }
});

test("vague or past answers show inline errors in Slack", () => {
  const errors = formErrors({ ...video, type: "video", goal: "asap", deadline: "2027-02-01" }, config, today);
  assert.deepEqual(Object.keys(errors).sort(), ["deadline", "goal"]);
  assert.match(errors.goal, /Too vague/);
  assert.deepEqual(formErrors({ ...video, type: "video" }, config, today), {});
});

test("full flow: /design, pick a type, an incomplete brief is refused, a complete one reaches the team", async () => {
  const slack = fakeSlack();
  const tasks = createMemoryTasks();
  const agent = createAgent({ chat: createSlackChat({ client: slack.client }), tasks, llm: createOfflineLLM(), config, clock, teamChannel: "C0DESIGN" });
  registerSlack(slack.app, { agent, config, clock, designTeam: ["U0DESIGNER"] });
  const ack = async (x) => (ack.last = x);

  await slack.handlers.command["/design"]({ ack, command: { text: "", trigger_id: "t1", user_id: "U0ANA" }, client: slack.client, respond: async () => {} });
  assert.equal(slack.opened[0].view.callback_id, "design_pick");

  await slack.handlers.view["design_pick"]({ ack, view: { state: { values: { type: { v: { selected_option: { value: "video" } } } } } } });
  assert.equal(ack.last.response_action, "update");
  const form = ack.last.view;

  await slack.handlers.view["design_brief"]({ ack, view: stateFor(form, { ...video, goal: "tbd" }), body: { user: { id: "U0ANA" } } });
  assert.equal(ack.last.response_action, "errors");
  assert.equal(agent.list().length, 0);

  await slack.handlers.view["design_brief"]({ ack, view: stateFor(form, video), body: { user: { id: "U0ANA" } } });
  assert.equal(agent.list().length, 1);
  assert.equal(slack.posted[0].channel, "U0ANA");
  assert.match(slack.posted[0].text, /in the queue as P1/);
  assert.equal(slack.posted[1].channel, "C0DESIGN");
  assert.match(slack.posted[1].text, /from <@U0ANA>/);

  const replies = [];
  const respond = async (m) => replies.push(m.text);
  await slack.handlers.command["/design"]({ ack, command: { text: "status REQ-1 in_progress", user_id: "U0ANA" }, client: slack.client, respond });
  assert.match(replies.at(-1), /Only the design team/);
  await slack.handlers.command["/design"]({ ack, command: { text: "status req-1 in_progress", user_id: "U0DESIGNER" }, client: slack.client, respond });
  assert.match(replies.at(-1), /is now In progress/);
  assert.match(slack.posted.at(-1).text, /is now: In progress/);
  await slack.handlers.command["/design"]({ ack, command: { text: "report", user_id: "U0ANA" }, client: slack.client, respond });
  assert.match(replies.at(-1), /Requests: 1/);
});

test("readBrief turns Slack values into a brief", () => {
  const view = stateFor(briefView("video", config), video);
  assert.deepEqual(readBrief(view), { type: "video", ...video });
});
