# design-request-agent

**An open-source AI agent that checks design briefs, prioritizes requests and makes the work of small design teams visible.** It works with any chat or task tool.

Built for small design teams, solo designers and design founders: the people who get requests from everywhere and struggle to show leadership how much they deliver.

## The problem

In most companies, design requests arrive by DM, half-written, all "urgent". The designer spends the first days chasing information, the work starts late and gets redone, and at the end of the quarter nobody can say how much the design team delivered.

## The method

The agent does what a good design lead does, every time and for every request:

1. **Checks the brief.** A request only starts once the goal, audience, deliverable, deadline and references are clear. If something is missing or vague ("asap", "tbd"), it asks the requester, in plain words.
2. **Prioritizes it.** Priority = impact x urgency, so everyone can read why a request is P1.
3. **Creates the card** in your task tool, and tells the team.
4. **Keeps the requester updated** at every status change, without anyone asking "any news?".
5. **Measures the work:** requests, delivery rate, median time from request to done, and how many incomplete briefs were stopped before anyone started.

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
npm run demo
```

The demo plays two weeks of a small design team in under a second:

```
Mon 4 Jan  Ana (Growth) sends a request in a hurry:
  bot → @ana
    Thanks @ana! Before the design team starts, a few details are needed:
    - Goal (too vague): What problem should this design solve, and for whom?
    - Deadline (missing): When do you need it? Please give a date (YYYY-MM-DD).
    - References (missing): Can you share links: current screens, Figma, docs or examples?

Mon 4 Jan  Ana answers the questions:
  bot → @ana
    Your request "New onboarding screen" is in the queue as P1.
  bot → #design-requests
    New P1 request from @ana: "New onboarding screen" (impact: customers, due in 3 days)
...
Two-week report
  Requests received ........ 4
  Delivered ................ 3 (75%)
  Median request to done ... 7.1 days
  Complete on first try .... 50%
  Incomplete briefs stopped  2 (before anyone started work)
```

Check one of your own briefs:

```bash
npm run check -- demo/example-brief.json
```

## How it works: tool-agnostic by design

The core holds the method and never talks to a tool directly. Tools plug in through three small contracts:

```
                  ┌──────────────────────────────┐
  chat adapter ──▶│            core              │──▶ task adapter
  Slack, Teams,   │  brief check  ·  priority    │    Trello, Linear,
  Google Chat     │  workflow     ·  metrics     │    Jira, Notion
                  └──────────────┬───────────────┘
                                 │
                            LLM adapter
                          Claude, any model
```

| Contract | Methods | Examples |
|---|---|---|
| `chat` | `send(to, text)` | Slack, Microsoft Teams, Google Chat |
| `tasks` | `createCard(card)`, `setStatus(id, status)` | Trello, Linear, Jira, Notion |
| `llm` | `reviewBrief(brief)` returns extra questions | Claude, or any model |

The brief rules live in [`config/brief.config.json`](config/brief.config.json): required fields, the question asked for each, the words that count as vague and the priority weights. Each team can adapt them without touching code.

## Use it in code

```js
import { createAgent, createMemoryChat, createMemoryTasks, createOfflineLLM } from "design-request-agent";
import config from "./config/brief.config.json" with { type: "json" };

const agent = createAgent({
  chat: createMemoryChat(),   // swap for a Slack or Teams adapter
  tasks: createMemoryTasks(), // swap for a Trello or Linear adapter
  llm: createOfflineLLM(),    // swap for the Claude adapter
  config,
});

const request = await agent.submit({ title: "Pricing page refresh", goal: "..." }, "@leo");
await agent.setStatus(request.id, "in_progress");
console.log(agent.metrics());
```

## Roadmap

- [x] Core: brief check, priority, workflow, metrics
- [x] Demo and brief checker, no account needed
- [ ] Trello adapter
- [ ] Slack adapter
- [ ] Claude adapter: AI review of the brief
- [ ] Weekly shiplog: every Friday, a summary of what design shipped, posted to the team channel with the week's numbers
- [ ] Claude skill: check a brief straight from Claude, no install
- [ ] Deploy guide (Docker, Railway, Render)
- [ ] More adapters: Linear, Jira, Microsoft Teams

## Run the tests

```bash
npm test
```

## About

Made by [Marcelo Porto Jr](https://marcelo-porto.vercel.app), Senior Product Designer. I design products and build the tools that help design teams work better. Questions, ideas or a new adapter? Open an issue.

MIT License.
