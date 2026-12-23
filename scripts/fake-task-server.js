// A tiny MCP server that behaves like a task board, kept in memory.
// It lets anyone try the MCP adapter without an account: `npm run demo:mcp`.

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

export function createFakeTaskServer() {
  const cards = new Map();
  let next = 1;
  const server = new McpServer({ name: "fake-task-board", version: "1.0.0" });

  server.registerTool(
    "create_card",
    {
      description: "Create a card in the To do column",
      inputSchema: { title: z.string(), description: z.string().optional(), priority: z.number().nullable().optional(), labels: z.array(z.string()).optional() },
    },
    async (args) => {
      const id = `CARD-${next++}`;
      const card = { id, url: `https://board.example/cards/${id}`, column: "To do", ...args };
      cards.set(id, card);
      return { content: [{ type: "text", text: JSON.stringify(card) }] };
    }
  );

  server.registerTool(
    "move_card",
    { description: "Move a card to another column", inputSchema: { id: z.string(), column: z.string() } },
    async ({ id, column }) => {
      const card = cards.get(id);
      if (!card) return { isError: true, content: [{ type: "text", text: `No card ${id}` }] };
      card.column = column;
      return { content: [{ type: "text", text: JSON.stringify(card) }] };
    }
  );

  server.registerTool(
    "delete_card",
    { description: "Delete a card (never called by the agent: the recipe does not allow it)", inputSchema: { id: z.string() } },
    async ({ id }) => {
      cards.delete(id);
      return { content: [{ type: "text", text: "deleted" }] };
    }
  );

  return { server, cards };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { server } = createFakeTaskServer();
  await server.connect(new StdioServerTransport());
}
