// A two-week story of a small design team, in under a second. No accounts or keys needed.
//   npm run demo

import { readFile } from "node:fs/promises";
import { createAgent, createMemoryTasks, createOfflineLLM } from "../src/index.js";

const config = JSON.parse(await readFile(new URL("../config/brief.config.json", import.meta.url)));

let now = new Date("2027-01-04T09:00:00Z"); // a Monday
const at = (iso) => (now = new Date(iso));
const day = (iso) => new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

const dim = (s) => `\x1b[2m${s}\x1b[0m`;
const bold = (s) => `\x1b[1m${s}\x1b[0m`;
const chat = {
  async send(to, text) {
    console.log(`  ${bold("bot → " + to)}\n${text.split("\n").map((l) => "    " + l).join("\n")}`);
  },
};
const say = (iso, text) => console.log(`\n${dim(day(iso))}  ${text}`);

const agent = createAgent({ chat, tasks: createMemoryTasks(), llm: createOfflineLLM(), config, clock: () => now });

// 1. An incomplete brief is stopped before anyone starts working.
say(at("2027-01-04T09:00:00Z"), "Ana (Growth) asks for a product screen, in a hurry:");
const r1 = await agent.submit({ type: "screen", title: "New onboarding screen", goal: "asap", audience: "new users", platform: "iOS" }, "@ana");

// 2. Ana answers. The brief is complete, so it becomes a card with a priority.
say(at("2027-01-04T09:40:00Z"), "Ana answers the questions:");
await agent.answer(r1.id, {
  goal: "Half of new users leave on the first screen. Help them understand the value before sign-up.",
  deadline: "2027-01-07",
  references: "https://figma.com/file/current-onboarding",
  impact: "customers",
  userStory: "A new user opens the app, understands what it does in one screen and taps to create an account.",
  currentState: "https://figma.com/file/current-onboarding",
  constraints: "none",
  successMetric: "More sign-ups from the first screen",
});

// 3. The next two weeks: new requests arrive while the team works.
//    Every status change reaches the requester, without anyone asking "any news?".
const timeline = [
  ["2027-01-04T14:00:00Z", "submit", "@leo", { type: "landing-page", title: "Pricing page refresh", goal: "Visitors do not see the difference between plans, so they leave the pricing page.", audience: "website visitors", deadline: "2027-01-13", references: "https://example.com/pricing", cta: "start free trial", finalCopy: "https://docs.example.com/pricing-copy", trafficSource: "search and the newsletter", url: "example.com/pricing", impact: "revenue" }],
  ["2027-01-05T09:00:00Z", "move", "REQ-1", "in_progress"],
  ["2027-01-05T10:00:00Z", "submit", "@mia", { type: "video", title: "Product launch teaser", goal: "Announce the new savings feature to existing customers before the launch day.", audience: "customers", deadline: "2027-01-22", references: "https://brand.example.com/kit", videoType: "teaser", duration: "15 seconds", ratio: "9:16", channel: "Instagram Reels", script: "to write", finalCopy: "Something new is coming. 22 January.", audio: "music and subtitles", deliveryFormat: "MP4 plus a cover image", impact: "customers" }],
  ["2027-01-06T11:00:00Z", "submit", "@sam", { type: "deck", title: "Board deck", goal: "tbd", audience: "investors", occasion: "board meeting" }],
  ["2027-01-06T15:00:00Z", "move", "REQ-1", "in_review"],
  ["2027-01-07T11:00:00Z", "move", "REQ-1", "done"],
  ["2027-01-08T09:00:00Z", "move", "REQ-2", "in_progress"],
  ["2027-01-11T16:00:00Z", "move", "REQ-2", "done"],
  ["2027-01-12T09:00:00Z", "move", "REQ-3", "in_progress"],
  ["2027-01-15T12:00:00Z", "move", "REQ-3", "done"],
];
for (const [iso, kind, who, payload] of timeline) {
  if (kind === "submit") {
    say(at(iso), `${who} asks for a ${config.requestTypes[payload.type].label.toLowerCase()}: "${payload.title}"`);
    await agent.submit(payload, who);
  } else {
    say(at(iso), `Design team moves ${who} to ${payload}:`);
    await agent.setStatus(who, payload);
  }
}

// 4. What a design lead can share with leadership.
const m = agent.metrics();
console.log(`\n${bold("Two-week report")}`);
console.log(`  Requests received ........ ${m.requests}`);
console.log(`  Delivered ................ ${m.done} (${Math.round(m.completionRate * 100)}%)`);
console.log(`  Median request to done ... ${m.medianDaysToDone} days`);
console.log(`  Complete on first try .... ${Math.round(m.completeOnFirstTry * 100)}%`);
console.log(`  Incomplete briefs stopped  ${m.incompleteBriefsStopped} (before anyone started work)\n`);
