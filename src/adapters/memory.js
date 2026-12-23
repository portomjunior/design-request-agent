// In-memory adapters: no accounts, no keys. Used by the demo and the tests,
// and a good starting point to write a new adapter.

export function createMemoryChat() {
  const messages = [];
  return {
    messages,
    async send(to, text) {
      messages.push({ to, text });
    },
  };
}

export function createMemoryTasks() {
  const cards = new Map();
  let next = 1;
  return {
    cards,
    async createCard(card) {
      const id = `card-${next++}`;
      cards.set(id, { ...card, id, status: "ready" });
      return { id, url: `memory://cards/${id}` };
    },
    async setStatus(cardId, status) {
      const card = cards.get(cardId);
      if (!card) throw new Error(`Unknown card ${cardId}`);
      card.status = status;
    },
  };
}

/** An "AI" that asks nothing: the rule-based check still runs. Swap in Claude later. */
export function createOfflineLLM() {
  return {
    async reviewBrief() {
      return [];
    },
  };
}
