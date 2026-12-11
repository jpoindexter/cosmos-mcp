import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { CallToolResultSchema } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { handleError } from "../client.js";

import { authCli } from "../local-auth.js";
const annotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true };
const page = {
  limit: z.number().int().min(1).max(50).optional(),
  cursor: z.string().optional().describe("Next-page cursor from a previous result"),
};

async function discover(name: string, args: Record<string, unknown>, signal: AbortSignal) {
  const client = new Client({ name: "cosmos-mcp-server", version: "1.0.0" });
  try {
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [authCli, "serve"],
    });
    await client.connect(transport);
    return CallToolResultSchema.parse(await client.callTool({ name, arguments: args }, undefined, { signal }));
  } catch (error) {
    return { isError: true, content: [{ type: "text" as const, text: handleError(error) }] };
  } finally {
    await client.close();
  }
}

export function registerDiscoveryTools(server: McpServer): void {
  server.registerTool("cosmos_search", {
    title: "Search public Cosmos references",
    description: "Search by keyword with optional color and media filters. Use returned IDs for a visual similarity search.",
    inputSchema: z.object({
      query: z.string().trim().min(1).max(200),
      contentType: z.enum(["IMAGE", "VIDEO", "PRODUCT", "ALL"]).optional(),
      color: z.string().regex(/^#?[0-9a-f]{6}$/i).optional().describe("Six-digit hex color"),
      ...page,
    }).strict(),
    annotations,
  }, (args, { signal }) => discover("cosmos_search", args, signal));

  server.registerTool("cosmos_similar_elements", {
    title: "Find visually similar references",
    description: "Find visual matches for one to five Cosmos element IDs. Pagination is available for a single seed.",
    inputSchema: z.object({
      elementIds: z.array(z.number().int().positive()).min(1).max(5),
      ...page,
    }).strict(),
    annotations,
  }, (args, { signal }) => discover("cosmos_similar_elements", args, signal));
}
