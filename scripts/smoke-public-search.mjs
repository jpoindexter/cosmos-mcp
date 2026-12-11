import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const client = new Client({ name: "public-search-smoke", version: "1" });
try {
  await client.connect(new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL("../dist/index.js", import.meta.url))],
  }));
  const cases = [
    ["cosmos_search_clusters", "weather app", ["clusters"]],
    ["cosmos_search_elements", "liquid glass rendering", ["elements"]],
    ["cosmos_search_global", "gradient studies", ["elements", "clusters"]],
  ];
  for (const [name, searchTerm, groups] of cases) {
    const reply = await client.callTool({ name, arguments: { searchTerm, limit: 3 } });
    assert.ok(!reply.isError, JSON.stringify(reply.content));
    assert.deepEqual(JSON.parse(reply.content[0].text), reply.structuredContent);
    assert.equal(reply.structuredContent.search_term, searchTerm);
    for (const group of groups) {
      const rows = reply.structuredContent[group];
      assert.ok(rows.length > 0 && rows.length <= 3, `${name}: empty or oversized ${group} page`);
      for (const row of rows) {
        assert.ok(Number.isInteger(row.id));
        assert.equal(new URL(row.shareUrl).origin, "https://www.cosmos.so");
      }
    }
    console.log(`${name} returned linked results for "${searchTerm}".`);
  }
} finally {
  await client.close();
}
