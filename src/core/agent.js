// The agent: brief check -> priority -> card -> updates -> metrics.

import { checkBrief, followUpMessage, fieldsFor } from "./brief.js";
import { prioritize } from "./priority.js";
import { move, LABELS } from "./workflow.js";
import { summarize } from "./metrics.js";
import { assertAdapter } from "../adapters/contracts.js";

/**
 * @param {object} deps
 * @param {import("../adapters/contracts.js").ChatAdapter} deps.chat
 * @param {import("../adapters/contracts.js").TaskAdapter} deps.tasks
 * @param {import("../adapters/contracts.js").LLMAdapter} deps.llm
 * @param {object} deps.config        see config/brief.config.json
 * @param {() => Date} [deps.clock]   injectable for tests and demos
 * @param {string} [deps.teamChannel] where the design team hears about new requests
 */
export function createAgent({ chat, tasks, llm, config, clock = () => new Date(), teamChannel = "#design-requests" }) {
  assertAdapter("chat", chat);
  assertAdapter("tasks", tasks);
  assertAdapter("llm", llm);

  const requests = new Map();
  let next = 1;
  const now = () => clock().toISOString();
  const today = () => now().slice(0, 10);

  async function evaluate(req) {
    const result = checkBrief(req.brief, config, { today: today() });
    // The AI review runs once per request, after the rules pass: no endless back-and-forth.
    const extra = result.complete && !req.aiReviewed ? await llm.reviewBrief(req.brief) : [];
    req = { ...req, aiReviewed: req.aiReviewed || result.complete, aiQuestions: extra.length ? extra : req.aiQuestions };
    if (!result.complete || extra.length) {
      const questions = [
        ...result.missing,
        ...extra.map((q) => ({ key: "ai", label: "Question", question: q, reason: "to clarify" })),
      ];
      await chat.send(req.requester, followUpMessage({ missing: questions }, { name: req.requester }));
      const stopped = { ...req, check: result };
      return req.status === "submitted" ? move(stopped, "needs_info", now()) : stopped;
    }

    const priority = prioritize(req.brief, config, { today: today() });
    const card = await tasks.createCard({
      title: `[${priority.level}] ${req.brief.title}`,
      description: describe(req.brief, priority, config),
      priority: priority.level,
      labels: [req.brief.type, req.brief.impact ?? "internal"].filter(Boolean),
    });
    const ready = move({ ...req, check: result, priority, cardId: card.id, cardUrl: card.url }, "ready", now());
    await chat.send(req.requester, `Your request "${req.brief.title}" is in the queue as ${priority.level}. Track it here: ${card.url ?? card.id}`);
    const who = chat.mention ? chat.mention(req.requester) : req.requester;
    await chat.send(teamChannel, `New ${priority.level} request from ${who}: "${req.brief.title}" (${priority.reasons.join(", ")})${card.url ? ` ${card.url}` : ""}`);
    return ready;
  }

  return {
    /** A new request arrives. Incomplete briefs are stopped with clear questions. */
    async submit(brief, requester) {
      const at = now();
      const req = { id: `REQ-${next++}`, requester, brief, createdAt: at, status: "submitted", history: [{ status: "submitted", at }] };
      const done = await evaluate(req);
      requests.set(done.id, done);
      return done;
    },

    /** The requester answers the questions. The brief is checked again. */
    async answer(id, fields) {
      const req = get(id);
      if (req.status !== "needs_info") throw new Error(`${id} is already ${req.status}`);
      const updated = await evaluate({ ...req, brief: { ...req.brief, ...fields } });
      requests.set(id, updated);
      return updated;
    },

    /** The design team moves the request forward. The requester is told every time. */
    async setStatus(id, status) {
      const req = move(get(id), status, now());
      await tasks.setStatus(req.cardId, status);
      await chat.send(req.requester, `"${req.brief.title}" is now: ${LABELS[status]}.`);
      requests.set(id, req);
      return req;
    },

    get,
    list: () => [...requests.values()],
    metrics: (range) => summarize([...requests.values()], range),
  };

  function get(id) {
    const req = requests.get(id);
    if (!req) throw new Error(`Unknown request ${id}`);
    return req;
  }
}

function describe(brief, priority, config) {
  const type = config.requestTypes?.[brief.type];
  const lines = [type ? `Type: ${type.label}` : null];
  for (const f of fieldsFor(brief.type, config)) {
    if (brief[f.key]) lines.push(`${f.label}: ${brief[f.key]}`);
  }
  if (brief.clarifications) lines.push(`Clarifications: ${brief.clarifications}`);
  lines.push(`Priority: ${priority.level} (${priority.reasons.join(", ")})`);
  return lines.filter(Boolean).join("\n");
}
