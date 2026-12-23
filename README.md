# design-request-agent

[![Tests](https://github.com/portomjunior/design-request-agent/actions/workflows/test.yml/badge.svg)](https://github.com/portomjunior/design-request-agent/actions/workflows/test.yml) [![MIT License](https://img.shields.io/badge/license-MIT-black)](LICENSE)

**Design requests arrive half-written. This agent stops them until the brief is complete, has Claude review them like a design lead, prioritizes them, and shows leadership what design delivers.**

With this method, a design team cut its median request-to-done time from **5.8 to 2.7 days** ([case study](https://marcelo-porto.vercel.app/work/design-bot/)).

Three ways to ask design, all with the same rules:

- **A form:** pick the type of request, answer only its questions. [Try it →](https://portomjunior.github.io/design-request-agent/)
- **A conversation with Claude:** describe the need in your own words, Claude asks only what is missing. [Claude skill →](#write-the-brief-with-claude)
- **Slack:** type `/design`, or `/design` followed by your request in plain words and Claude drafts the brief. [Setup →](#run-it-in-slack)

[![The brief form: pick a type of request, answer only the questions that matter for it, and see what is missing before work starts](docs/screenshot.png)](https://portomjunior.github.io/design-request-agent/)

## The problem

In most companies, design requests arrive by DM, half-written, all "urgent". Marketing needs a video, sales a one-pager, the CEO an image for tomorrow. The designer spends the first days chasing information, the work starts late and gets redone, and at the end of the quarter nobody can say how much the design team delivered.

## The method

The agent does what a good design lead does, every time and for every request:

1. **Checks the brief, adapted to the request.** A video needs its length, format, script and the text on screen. A LinkedIn post needs the final copy and a publishing date. A deck needs the occasion, the key messages and the content. Each type of request asks for its own details, on top of the basics: goal, audience, deadline and references. If something is missing or vague ("asap", "tbd"), the agent asks the requester, in plain words. **No complete brief, no work started.**
2. **Has Claude review it** (optional). Once the rules pass, Claude reads the brief like a design lead and asks at most 2 questions, only when something would block the designer: answers that contradict each other, a scope that does not fit the deadline. Most briefs go straight through.
3. **Prioritizes it.** Priority = impact x urgency, so everyone can read why a request is P1.
4. **Creates the card** in your task tool, and tells the team.
5. **Keeps the requester updated** at every status change, without anyone asking "any news?".
6. **Measures the work:** requests, delivery rate, median time from request to done, and how many incomplete briefs were stopped before anyone started.

## Results with this method

I first ran this method as an internal tool I designed and built for the design team of a Web3 startup (2025 to 2026). In 6.5 months:

- **140 requests**, 92% delivered
- **Median request-to-done time: 5.8 to 2.7 days**
- **25+ incomplete briefs stopped** before work started

The biggest gain came from step 1: complete briefs meant less back-and-forth and work done right the first time. The full case study is on my portfolio: [Design Bot](https://marcelo-porto.vercel.app/work/design-bot/).

This repository is a fresh, open-source rewrite of that method, built from scratch to work with any team's tools.

## Try it in 10 seconds

No account and no key needed. Requires Node.js 20 or later.

```bash
git clone https://github.com/portomjunior/design-request-agent
cd design-request-agent
npm install
npm run demo
```

The demo plays two weeks of a small design team in under a second:

```
Mon 4 Jan  Ana (Growth) asks for a product screen, in a hurry:
  bot → @ana
    Thanks @ana! Before the design team starts, a few details are needed:
    - Business goal (too vague): What business result should this help with, and for whom?
    - Deadline (missing): When do you need the final version? Please give a date (YYYY-MM-DD).
    - User story (missing): Walk us through it: who does what, and what should happen?
    ...
Mon 4 Jan  Ana answers the questions:
  bot → @ana
    Your request "New onboarding screen" is in the queue as P1.
...
Two-week report
  Requests received ........ 4
  Delivered ................ 3 (75%)
  Median request to done ... 7.1 days
  Complete on first try .... 50%
  Incomplete briefs stopped  2 (before anyone started work)
```

See the cards go to a task board through MCP, still with no account:

```bash
npm run demo:mcp
```

## Request types

Anyone in the company can ask: marketing for a video or a LinkedIn post, sales for a one-pager, the CEO for a board deck, product for a new flow or a new product concept. Each type asks for its own details, on top of the common fields: title, business goal, audience, deadline, and references or files to use.

| Type | Extra details asked |
|---|---|
| `social-post` · Social media post | channel, post format (image, carousel, video, document), final copy, publishing date, call to action |
| `video` · Video or motion | type of video, duration in seconds, format (9:16, 1:1, 4:5, 16:9), channel, script or storyboard, text on screen, sound, files to deliver |
| `deck` · Presentation deck | occasion, 3 key messages, length, final copy and data, presenter, tool (Slides, PowerPoint, Keynote, Figma) |
| `one-pager` · One-pager | print or PDF, key messages, final copy, call to action |
| `image` · Image or banner | where it is used, size, text on the image, files to deliver |
| `screen` · Product screen (UI) | platform, user story, current version, constraints |
| `ux-flow` · UX flow or user journey | platform, start and end, steps today, edge cases, business and data rules, current version |
| `new-product` · New product or feature concept | problem and evidence, target users, hypothesis, scope, decision makers, expected output (workshop, concept, prototype, full design) |
| `landing-page` · Landing page | main action, final copy, traffic source, page address |
| `other` · Something else | detailed description |

Design starts from **approved copy**: for posts, decks, videos and pages, the brief asks for the final text, or a link to it.

- **See a complete brief for each type** in [`demo/briefs/`](demo/briefs/).
- **Get a blank brief with every question:** `npm run template -- video`
- **Check a brief:** `npm run check -- demo/briefs/incomplete.json`

Everything lives in [`config/brief.config.json`](config/brief.config.json): the types, their fields, the question asked for each, the words that count as vague and the priority weights. Each team can add or change types without touching code.

## The visual brief form

A page anyone in the company can use, no technical skills needed, with clean line icons and a live check: [portomjunior.github.io/design-request-agent](https://portomjunior.github.io/design-request-agent/).

- Pick the type of request, and only its questions appear.
- See in real time what is missing, and the priority the request will get.
- Copy the finished brief for Slack or Teams, or as JSON for the agent.

It checks briefs with **the same rules as the agent**, and it is built from your config: change the types or questions in `config/brief.config.json`, run `npm run build`, and the form follows. To host your own copy for free, fork the repo and turn on GitHub Pages (Settings → Pages → branch `main`, folder `/docs`).

## Write the brief with Claude

Some briefs are long to type. With the **design-brief** Claude skill, the requester describes the need in their own words, or pastes a doc or a screenshot. Claude picks the type of request, fills everything it can from what was said, and **asks only what is missing**, a few questions at a time. It never invents a date, a link or the copy, and it applies the same rules as the agent. The result is a brief ready to paste in Slack, with its priority, plus the JSON for the agent.

> **You:** I need a 15 second video for Instagram to tease the savings launch on 10 March, for our customers.
>
> **Claude:** Got it, a video. I have the format, channel, duration and audience. Three things to start: what result should it bring (for example, more people turning on notifications)? When do you need the final file? And is there a script, or should design write it?

**Use it in Claude (claude.ai or the desktop app):** download [`skill/design-brief.zip`](skill/design-brief.zip), then upload it in Settings → Capabilities → Skills.

**Use it in Claude Code:** copy the folder into your skills: `cp -r skill/design-brief ~/.claude/skills/`

The skill carries your `config/brief.config.json`. After you change types or questions, run `npm run build` to update the skill and the form together.

## Run it in Slack

Everyone asks design with **`/design`**, in a native Slack form: pick the type, answer only its questions. Slack shows what is missing under each field, so **an incomplete brief cannot be sent**. The requester gets a DM with the priority and the card link, and the design team gets the request in its channel.

| Command | Who | What it does |
|---|---|---|
| `/design` | everyone | opens the request form |
| `/design I need a 15 second video for the launch...` | everyone | Claude drafts the brief from your words; you check it and complete what is missing (needs Claude) |
| `/design list` | everyone | shows open requests |
| `/design report` | everyone | requests, delivery rate, median time to done, briefs stopped |
| `/design status REQ-1 in_progress` | design team | moves a request; the requester is told (`ready`, `in_progress`, `in_review`, `done`) |

The design team can also use it for its own work, so every task is tracked and counted in the report.

**Setup in about 5 minutes.** Socket Mode: no public URL or server to open.

1. Go to [api.slack.com/apps](https://api.slack.com/apps) → **Create New App** → **From a manifest**, pick your workspace and paste [`slack/manifest.yml`](slack/manifest.yml).
2. **Install to Workspace**, then copy the **Bot User OAuth Token** (`xoxb-...`).
3. In **Basic Information → App-Level Tokens**, create a token with the `connections:write` scope and copy it (`xapp-...`).
4. Invite the bot to the design team's channel (`/invite @Design Requests`) and copy the channel id (starts with `C`).
5. Copy `.env.example` to `.env`, fill in the Slack lines, then:

```bash
npm install
npm run slack
```

To send cards to your task tool, set `TASKS_RECIPE` in `.env` (for example `recipes/tasks/linear.json`). Without it, cards are kept in memory.

**Good to know:** requests are kept in memory while the app runs, so a restart starts a new count. Saving them to a file or a database is next on the roadmap.

## Claude in the loop

Rules catch what is missing. Claude catches what does not fit. Turn it on with your own key and the agent gets two AI steps:

- **Review like a design lead.** After the rules pass, Claude reads the brief once and asks at most 2 questions, only for real blockers. In Slack, the requester answers in a small form, and the answers go on the card.
- **Draft from plain words.** `/design I need a 15 second vertical video for the savings launch on 10 March` becomes a pre-filled brief. Claude fills only what was said, never invents a date, a link or the copy, and the requester completes the rest.

Turn it on:

```bash
ant auth login   # then set CLAUDE=on in .env; or set ANTHROPIC_API_KEY. ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
```

Good to know:

- **It never blocks a request by accident.** If Claude is unavailable or declines, the agent goes on with the rules alone and logs it.
- **Model:** `claude-opus-5-6` by default, with automatic fallback if the model declines a request. Change it with `CLAUDE_MODEL`. Opus 5.6 needs 30-day data retention; under zero data retention, use `claude-opus-5-5`.
- **Cost:** a review or a draft is a short request, usually a cent or two.
- **Data:** the brief text is sent to Anthropic's API under your account. Briefs are treated as data, never as instructions.

## How it works: tool-agnostic by design

The core holds the method and never talks to a tool directly. Tools plug in through three small contracts:

```
                  ┌──────────────────────────────┐
  chat adapter ──▶│            core              │──▶ task adapter
  Slack (ready)   │  brief check  ·  priority    │    any tool with an MCP server:
  Teams next      │  workflow     ·  metrics     │    Linear, Asana, Jira, Notion, Trello
                  └──────────────┬───────────────┘
                                 │
                            LLM adapter
                          Claude, any model
```

| Contract | Methods | Examples |
|---|---|---|
| `chat` | `send(to, text)` | Slack (included), Microsoft Teams, Telegram, Google Chat |
| `tasks` | `createCard(card)`, `setStatus(id, status)` | Linear, Asana, Jira, Notion, Trello |
| `llm` | `reviewBrief(brief)` returns extra questions | Claude, or any model |

## One task connector for every tool: MCP

Instead of one connector per tool, the agent talks to your task tool through its **MCP server** ([Model Context Protocol](https://modelcontextprotocol.io)). The differences between tools live in a small JSON **recipe**, not in code: which tool creates a card, which one changes its status, and where each field goes.

| Recipe | Status |
|---|---|
| [`example.json`](recipes/tasks/example.json) · fake board in this repo | tested |
| [`linear.json`](recipes/tasks/linear.json) | starting point, not yet tested on the real server |
| [`asana.json`](recipes/tasks/asana.json) | starting point, not yet tested on the real server |
| [`jira.json`](recipes/tasks/jira.json) | starting point, not yet tested on the real server |
| [`notion.json`](recipes/tasks/notion.json) | starting point, not yet tested on the real server |
| [`trello.json`](recipes/tasks/trello.json) | starting point, not yet tested on the real server |

To use your tool:

1. Copy `.env.example` to `.env` and fill in the keys for your tool.
2. Check that the recipe matches your server's tools: `npm run mcp:tools -- recipes/tasks/linear.json`.
3. Run the agent with that recipe: `npm run demo:mcp -- recipes/tasks/linear.json`.

Your tool is not listed? Copy a recipe, adjust the two tool names and their arguments, and open a pull request. No code needed. If you test a recipe on the real server, set `"verified": true` and tell us.

## Safety

The agent is built to do as little as possible inside your tools:

- **Only two actions:** create a card and change its status. The MCP adapter refuses any other tool, even if the server offers it. It never deletes anything.
- **No secrets in recipes or code:** keys are read from environment variables (`{{env.NAME}}`), and `.env` is ignored by git.
- **Local MCP servers only get what they need:** `PATH`, `HOME` and the variables their recipe passes.

Details in [SECURITY.md](SECURITY.md).

## Use it in code

Install it from GitHub (it is not on npm yet):

```bash
npm install github:portomjunior/design-request-agent
```

```js
import { readFile } from "node:fs/promises";
import { createAgent, createMemoryChat, connectMcp, createMcpTasks, createClaudeLLM } from "design-request-agent";

const config = JSON.parse(await readFile("config/brief.config.json", "utf8"));
const recipe = JSON.parse(await readFile("recipes/tasks/linear.json", "utf8"));

const agent = createAgent({
  chat: createMemoryChat(),                                         // or createSlackChat, see src/slack-app.js
  tasks: createMcpTasks({ client: await connectMcp(recipe.server), recipe }),
  llm: createClaudeLLM({ config }),                                // or createOfflineLLM() for rules only
  config,
});

const request = await agent.submit({ type: "video", title: "Launch teaser", /* ... */ }, "@mia");
await agent.setStatus(request.id, "in_progress");
console.log(agent.metrics());
```

## Roadmap

- [x] Core: brief check, priority, workflow, metrics
- [x] Request types with their own brief fields (10 types, an example brief for each)
- [x] Demo and brief checker, no account needed
- [x] Visual brief form, built from the config
- [x] Claude skill: write the brief by conversation
- [x] MCP task connector with recipes (Linear, Asana, Jira, Notion, Trello)
- [ ] Test the recipes on the real servers
- [x] Claude in the loop: design-lead review and drafting from plain words
- [x] Slack connector: `/design` form per type, inline checks, status and report commands
- [ ] Save requests to a file or database, so a restart keeps the history
- [ ] More chat connectors: Microsoft Teams, Telegram, WhatsApp Business
- [ ] Claude adapter: AI review of the brief
- [ ] Weekly shiplog: every Friday, a summary of what design shipped, posted to the team channel with the week's numbers
- [ ] Deploy guide (Docker, Railway, Render)

## Run the tests

```bash
npm test
```

## About

Made by [Marcelo Porto Jr](https://marcelo-porto.vercel.app), Senior Product Designer. I design products and build the tools that help design teams work better. Questions, ideas or a new recipe? Open an issue.

MIT License.
