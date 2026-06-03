#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import { registerAuthTools } from "./tools/auth.js";
import { registerSearchTools } from "./tools/search.js";
import { registerClusterTools } from "./tools/clusters.js";
import { registerLibraryTools } from "./tools/library.js";
import { registerUserTools } from "./tools/user.js";

const server = new McpServer({
  name: "cosmos-mcp-server",
  version: "1.0.0",
});

registerAuthTools(server);
registerSearchTools(server);
registerClusterTools(server);
registerLibraryTools(server);
registerUserTools(server);

async function main(): Promise<void> {
  const hasAuth = process.env.COSMOS_ACCESS_TOKEN || process.env.COSMOS_SESSION_COOKIE;
  if (!hasAuth) {
    console.error(
      "No auth configured. Public tools work. For auth-required tools, " +
      "call cosmos_login(email, password) or set COSMOS_ACCESS_TOKEN env var."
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
