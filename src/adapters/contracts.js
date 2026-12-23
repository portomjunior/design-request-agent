// Adapters are the "plugs". The core never talks to Slack, Trello or Claude directly:
// it talks to these three small contracts, so any tool can be plugged in.

/**
 * @typedef {object} ChatAdapter         Slack, Microsoft Teams, Google Chat...
 * @property {(to: string, text: string) => Promise<void>} send     message a person or a channel
 *
 * @typedef {object} TaskAdapter         Trello, Linear, Jira, Notion...
 * @property {(card: {title: string, description: string, priority: string, labels?: string[]}) => Promise<{id: string, url?: string}>} createCard
 * @property {(cardId: string, status: string) => Promise<void>} setStatus
 *
 * @typedef {object} LLMAdapter          Claude, or any model
 * @property {(brief: object) => Promise<string[]>} reviewBrief    extra clarifying questions, [] if none
 */

export const CONTRACTS = {
  chat: ["send"],
  tasks: ["createCard", "setStatus"],
  llm: ["reviewBrief"],
};

/** Fail early, with a clear message, when an adapter is missing a method. */
export function assertAdapter(kind, adapter) {
  const missing = CONTRACTS[kind].filter((m) => typeof adapter?.[m] !== "function");
  if (missing.length) {
    throw new Error(`The ${kind} adapter is missing: ${missing.join(", ")}`);
  }
}
