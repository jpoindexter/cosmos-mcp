#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { GRAPHQL_URL } from "./constants.js";
import { readLocalAuth, authCli } from "./local-auth.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import { registerDiscoveryTools } from "./tools/discovery.js";
import { registerAuthTools } from "./tools/auth.js";
import { registerSearchTools } from "./tools/search.js";
import { registerClusterTools } from "./tools/clusters.js";
import { registerLibraryTools } from "./tools/library.js";
import { registerUserTools } from "./tools/user.js";

const server = new McpServer({
  name: "cosmos-mcp-server",
  version: "1.0.0",
});

registerDiscoveryTools(server);
registerAuthTools(server);
registerSearchTools(server);
registerClusterTools(server);
registerLibraryTools(server);
registerUserTools(server);

server.registerPrompt(
  "moodboard",
  {
    title: "Research a moodboard",
    description: "Find and group Cosmos references for a visual brief.",
    argsSchema: { brief: z.string().trim().min(1).describe("Visual subject, mood, or art direction") },
  },
  ({ brief }) => ({
    messages: [{
      role: "user",
      content: {
        type: "text",
        text: [
          `Research a Cosmos moodboard for this brief: ${brief}`,
          "Use cosmos_search to find seed images, then cosmos_similar_elements to explore related references.",
          "Group the strongest references by direction. Include each returned Cosmos URL and explain its fit.",
          "If searches fail, report the error. Only include references returned by Cosmos.",
        ].join("\n"),
      },
    }],
  })
);

async function main(): Promise<void> {
  const action = process.argv[2];
  if (action === "login" || action === "logout") {
    const result = spawnSync(process.execPath, [authCli, action], {
      stdio: "inherit",
      env: { ...process.env, COSMOS_ENDPOINT: GRAPHQL_URL },
    });
    if (result.error) throw result.error;
    process.exitCode = result.status ?? 1;
    return;
  }
  const hasAuth = process.env.COSMOS_ACCESS_TOKEN || process.env.COSMOS_SESSION_COOKIE ||
    process.env.COSMOS_AUTHORIZATION || process.env.COSMOS_COOKIE;
  let stored: ReturnType<typeof readLocalAuth> = {};
  if (!hasAuth) {
    try {
      stored = readLocalAuth();
    } catch (error) {
      console.error(error instanceof Error ? error.message : "Cannot read local Cosmos credentials.");
    }
  }
  if (!hasAuth && !stored.authorization && !stored.cookie) {
    console.error(
      "No auth configured. Public tools work. For auth-required tools, " +
      "run cosmos-mcp login in your terminal."
    );
  }

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("cosmos-mcp-server running via stdio");
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
