// The brief check: the step that made the biggest difference.
// A request only starts once every required field is clear enough to design from.

const URL_RE = /https?:\/\/\S+/i;

const words = (text) => String(text).trim().split(/\s+/).filter(Boolean);

/** Day difference between two ISO dates (YYYY-MM-DD), ignoring time zones. */
export function daysBetween(fromISO, toISO) {
  const a = Date.UTC(...fromISO.split("-").map((n, i) => (i === 1 ? n - 1 : +n)));
  const b = Date.UTC(...toISO.split("-").map((n, i) => (i === 1 ? n - 1 : +n)));
  return Math.round((b - a) / 86400000);
}

const isISODate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

/**
 * Check one field against its rule. Returns null when the field is fine,
 * or a short reason the requester can act on.
 */
export function checkField(value, field, config, today) {
  const text = value == null ? "" : String(value).trim();
  if (!text) return "missing";
  if (config.vagueWords?.some((w) => text.toLowerCase() === w.toLowerCase())) return "too vague";

  if (field.type === "date") {
    if (!isISODate(text)) return "not a date";
    if (today && daysBetween(today, text) < 0) return "in the past";
    return null;
  }
  if (field.type === "links") return URL_RE.test(text) ? null : "no link";
  if (field.type === "choice") {
    return field.options.some((o) => o.toLowerCase() === text.toLowerCase()) ? null : "not one of the options";
  }
  // A link to a doc is a full answer: "the copy is in this doc" is what teams usually send.
  if (field.minWords && !URL_RE.test(text) && words(text).length < field.minWords) return "too short";
  return null;
}

/**
 * Check a whole brief.
 * @param {Record<string, string>} brief  the fields the requester filled in
 * @param {object} config                 see config/brief.config.json
 * @param {{ today?: string }} [options]  today's date, YYYY-MM-DD
 * @returns {{ complete: boolean, score: number, missing: Array<{key, label, question, reason}> }}
 */
export function checkBrief(brief, config, { today } = {}) {
  const fields = fieldsFor(brief?.type, config);
  const required = fields.filter((f) => !f.optional);
  const missing = [];
  const typeProblem = checkType(brief?.type, config);
  if (typeProblem) missing.push(typeProblem);
  for (const field of fields) {
    const reason = checkField(brief?.[field.key], field, config, today);
    if (reason && !(field.optional && reason === "missing")) {
      missing.push({ key: field.key, label: field.label, question: field.question, reason });
    }
  }
  const requiredMissing = missing.filter((m) => m.key === "type" || required.some((f) => f.key === m.key)).length;
  const total = required.length + (config.requestTypes ? 1 : 0);
  const score = total ? (total - requiredMissing) / total : 1;
  return { complete: missing.length === 0, score: Math.round(score * 100) / 100, missing };
}

/**
 * Each type of request asks for its own details on top of the common fields:
 * a video needs a duration and a format, a deck needs the occasion and the content.
 * Configure them in config/brief.config.json under "requestTypes".
 */
export function fieldsFor(type, config) {
  const extra = config.requestTypes?.[type]?.fields ?? [];
  return [...config.fields, ...extra];
}

/** The menu of request types, for a chat form or a follow-up question. */
export function requestTypeOptions(config) {
  return Object.entries(config.requestTypes ?? {}).map(([key, t]) => ({ key, label: t.label }));
}

function checkType(type, config) {
  if (!config.requestTypes) return null;
  const options = requestTypeOptions(config);
  const list = options.map((o) => `${o.key} (${o.label})`).join(", ");
  if (!type) return { key: "type", label: "Type", reason: "missing", question: `What do you need? Choose one: ${list}.` };
  if (!config.requestTypes[type]) return { key: "type", label: "Type", reason: "unknown type", question: `Please choose one of: ${list}.` };
  return null;
}

/** Turn a failed check into one friendly message for the requester. */
export function followUpMessage(result, { name } = {}) {
  const hello = name ? `Thanks ${name}!` : "Thanks for the request!";
  const lines = result.missing.map((m) => `- ${m.label} (${m.reason}): ${m.question}`);
  return [
    `${hello} Before the design team starts, a few details are needed:`,
    ...lines,
    "Reply with the answers and the request goes straight to the queue.",
  ].join("\n");
}
