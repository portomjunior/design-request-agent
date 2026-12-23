// Slack connector: everyone asks design with /design, in a native Slack form.
//
// - /design opens a form built from config/brief.config.json: pick a type, then only its questions.
// - The form checks the brief with the agent's rules. Problems show inline in Slack, so an
//   incomplete brief cannot be sent: no complete brief, no work.
// - The design team moves requests with /design status, and anyone can see /design list and /design report.

import { checkBrief, fieldsFor } from "../core/brief.js";
import { STATES, LABELS } from "../core/workflow.js";

const text = (t, max = 150) => ({ type: "plain_text", text: String(t).slice(0, max) });
const option = (label, value) => ({ text: text(label, 75), value: String(value).slice(0, 150) });

/** Chat adapter: messages go to a Slack user (DM) or channel id. */
export function createSlackChat({ client }) {
  return {
    async send(to, message) {
      await client.chat.postMessage({ channel: to, text: message, unfurl_links: false });
    },
    mention: (userId) => (/^[UW][A-Z0-9]+$/.test(userId) ? `<@${userId}>` : userId),
  };
}

/** Step 1: choose the type of request. */
export function typePickerView(config) {
  return {
    type: "modal",
    callback_id: "design_pick",
    title: text("Design request", 24),
    submit: text("Next"),
    close: text("Cancel"),
    blocks: [
      { type: "section", text: { type: "mrkdwn", text: "What do you need from design? The next step asks only what the designer needs for it." } },
      {
        type: "input",
        block_id: "type",
        label: text("Type of request"),
        element: {
          type: "static_select",
          action_id: "v",
          placeholder: text("Choose a type"),
          options: Object.entries(config.requestTypes).map(([k, t]) => option(t.label, k)),
        },
      },
    ],
  };
}

const IMPACT = [["Revenue", "revenue"], ["Customers", "customers"], ["Internal", "internal"]];

/** Step 2: the brief, with the common fields plus the chosen type's own. */
export function briefView(type, config, draft = {}) {
  const blocks = [];
  for (const f of fieldsFor(type, config)) {
    let element;
    const v = draft[f.key];
    if (f.type === "date") element = { type: "datepicker", action_id: "v", ...(v ? { initial_date: v } : {}) };
    else if (f.type === "choice") element = { type: "static_select", action_id: "v", options: f.options.map((o) => option(o, o)), ...(f.options.includes(v) ? { initial_option: option(v, v) } : {}) };
    else element = { type: "plain_text_input", action_id: "v", multiline: f.type === "links" || (f.minWords ?? 0) >= 6, ...(v ? { initial_value: String(v).slice(0, 3000) } : {}) };
    blocks.push({ type: "input", block_id: f.key, optional: Boolean(f.optional), label: text(f.label), hint: text(f.question, 2000), element });
  }
  blocks.push({
    type: "input",
    block_id: "impact",
    label: text("Business impact"),
    hint: text("Who feels it if this is late? This sets the priority."),
    element: { type: "static_select", action_id: "v", initial_option: option(...(IMPACT.find(([, v]) => v === draft.impact) ?? IMPACT[2])), options: IMPACT.map(([l, v]) => option(l, v)) },
  });
  return {
    type: "modal",
    callback_id: "design_brief",
    private_metadata: JSON.stringify({ type }),
    title: text(config.requestTypes[type].label, 24),
    submit: text("Send to design"),
    close: text("Back"),
    blocks,
  };
}

/** Turn Slack form values into a brief. */
export function readBrief(view) {
  const { type } = JSON.parse(view.private_metadata || "{}");
  const brief = { type };
  for (const [key, block] of Object.entries(view.state?.values ?? {})) {
    const v = block.v ?? Object.values(block)[0];
    const value = v?.selected_option?.value ?? v?.selected_date ?? v?.value;
    if (value != null && value !== "") brief[key] = value;
  }
  return brief;
}

const REASONS = {
  missing: "Please answer this.",
  "too vague": "Too vague: please be specific.",
  "too short": "A bit short: add a few words, or a link to the doc.",
  "not a date": "Please pick a date.",
  "in the past": "This date is in the past.",
  "no link": "Add at least one link (https://...).",
  "not one of the options": "Pick one of the options.",
};

/** Slack shows these messages under each field. Empty object = the brief is complete. */
export function formErrors(brief, config, today) {
  const r = checkBrief(brief, config, { today });
  const errors = {};
  for (const m of r.missing) errors[m.key] = REASONS[m.reason] ?? m.reason;
  return errors;
}

const HELP = [
  "*/design* opens the request form.",
  "*/design I need a 15 second video for the launch...* lets Claude draft the brief from your words (when Claude is on).",
  "*/design list* shows open requests.",
  "*/design report* shows what design delivered.",
  `*/design status REQ-1 <status>* moves a request (design team). Statuses: ${STATES.filter((s) => !["submitted", "needs_info"].includes(s)).join(", ")}.`,
].join("\n");

/**
 * Wire the agent into a Bolt app.
 * @param {import("@slack/bolt").App} app
 * @param {{ agent: object, config: object, designTeam?: string[], clock?: () => Date }} options
 */
export function registerSlack(app, { agent, config, llm, designTeam = [], clock = () => new Date() }) {
  const today = () => clock().toISOString().slice(0, 10);
  const isDesigner = (user) => designTeam.length === 0 || designTeam.includes(user);
  const drafts = new Map();
  let nextDraft = 1;

  // Claude asked questions after the rules passed: give the requester a form to answer them.
  async function offerAnswerForm(client, req) {
    if (req.status !== "needs_info" || !req.aiQuestions?.length) return;
    await client.chat.postMessage({
      channel: req.requester,
      text: "Answer the design lead's questions",
      blocks: [
        { type: "section", text: { type: "mrkdwn", text: `*${req.brief.title}*: ${req.aiQuestions.length === 1 ? "one question" : "two questions"} before the design team starts.` } },
        { type: "actions", elements: [{ type: "button", style: "primary", action_id: "design_answer_open", value: req.id, text: text("Answer in a form") }] },
      ],
    });
  }

  app.command("/design", async ({ ack, command, client, respond }) => {
    await ack();
    const [sub = "", ...args] = command.text.trim().split(/\s+/);
    switch (sub.toLowerCase()) {
      case "":
      case "new":
        await client.views.open({ trigger_id: command.trigger_id, view: typePickerView(config) });
        return;
      case "status": {
        if (!isDesigner(command.user_id)) return respond({ response_type: "ephemeral", text: "Only the design team can change a status." });
        const [id, status] = args;
        if (!id || !LABELS[status]) return respond({ response_type: "ephemeral", text: `Usage: /design status REQ-1 <status>\n${HELP}` });
        try {
          const req = await agent.setStatus(id.toUpperCase(), status);
          return respond({ response_type: "ephemeral", text: `${req.id} "${req.brief.title}" is now ${LABELS[status]}. The requester was told.` });
        } catch (e) {
          return respond({ response_type: "ephemeral", text: e.message });
        }
      }
      case "list": {
        const open = agent.list().filter((r) => r.status !== "done");
        const lines = open.map((r) => `*${r.id}* ${r.priority?.level ?? ""} "${r.brief.title}" · ${LABELS[r.status]}${r.cardUrl ? ` · <${r.cardUrl}|card>` : ""}`);
        return respond({ response_type: "ephemeral", text: lines.length ? lines.join("\n") : "No open requests." });
      }
      case "report": {
        const m = agent.metrics();
        return respond({
          response_type: "ephemeral",
          text: [
            "*What design delivered*",
            `Requests: ${m.requests} · Delivered: ${m.done} (${Math.round(m.completionRate * 100)}%)`,
            `Median request to done: ${m.medianDaysToDone == null ? "n/a" : `${m.medianDaysToDone.toFixed(1)} days`}`,
            `Incomplete briefs stopped: ${m.incompleteBriefsStopped}`,
          ].join("\n"),
        });
      }
      case "help":
        return respond({ response_type: "ephemeral", text: HELP });
      default: {
        // Free text: Claude drafts the brief. Slack only lets us open a form within 3 seconds of a
        // command, so the draft comes back as a button that opens the pre-filled form.
        if (!llm?.draftBrief) return respond({ response_type: "ephemeral", text: `Type */design* alone to open the form.\n${HELP}` });
        await respond({ response_type: "ephemeral", text: "Drafting your brief from your message..." });
        const draft = await llm.draftBrief(command.text.trim());
        if (!draft) return respond({ response_type: "ephemeral", replace_original: true, text: "I could not draft it this time. Type */design* to open the form." });
        const id = `D${nextDraft++}`;
        drafts.set(id, draft);
        const filled = Object.keys(draft).filter((k) => !["type", "impact"].includes(k)).length;
        return respond({
          response_type: "ephemeral",
          replace_original: true,
          text: "Your draft brief is ready",
          blocks: [
            { type: "section", text: { type: "mrkdwn", text: `Draft ready: *${config.requestTypes[draft.type].label}*, ${filled} answer${filled === 1 ? "" : "s"} filled from your message. Check it and complete what is missing.` } },
            { type: "actions", elements: [{ type: "button", style: "primary", action_id: "design_draft_open", value: id, text: text("Review the draft") }] },
          ],
        });
      }
    }
  });

  app.action("design_draft_open", async ({ ack, body, action, client }) => {
    await ack();
    const draft = drafts.get(action.value);
    if (!draft) return;
    await client.views.open({ trigger_id: body.trigger_id, view: briefView(draft.type, config, draft) });
  });

  app.action("design_answer_open", async ({ ack, body, action, client }) => {
    await ack();
    const req = agent.get(action.value);
    if (req.status !== "needs_info") return;
    await client.views.open({
      trigger_id: body.trigger_id,
      view: {
        type: "modal",
        callback_id: "design_answer",
        private_metadata: req.id,
        title: text("A few questions", 24),
        submit: text("Send answers"),
        close: text("Later"),
        blocks: req.aiQuestions.map((q, i) => ({ type: "input", block_id: `q${i}`, label: text(q), element: { type: "plain_text_input", action_id: "v", multiline: true } })),
      },
    });
  });

  app.view("design_answer", async ({ ack, view, client }) => {
    await ack();
    const req = agent.get(view.private_metadata);
    const answers = req.aiQuestions.map((q, i) => `${q} ${view.state.values[`q${i}`]?.v?.value ?? ""}`.trim());
    const clarifications = [req.brief.clarifications, ...answers].filter(Boolean).join(" | ");
    await agent.answer(req.id, { clarifications });
  });

  // Step 1 submitted: swap the form for the chosen type's questions.
  app.view("design_pick", async ({ ack, view }) => {
    const type = view.state.values.type.v.selected_option.value;
    await ack({ response_action: "update", view: briefView(type, config) });
  });

  // Step 2 submitted: incomplete briefs stay open with inline errors; complete ones go to the queue.
  app.view("design_brief", async ({ ack, view, body }) => {
    const brief = readBrief(view);
    const errors = formErrors(brief, config, today());
    if (Object.keys(errors).length) return ack({ response_action: "errors", errors });
    await ack();
    const req = await agent.submit(brief, body.user.id);
    await offerAnswerForm(app.client, req);
  });
}
