# cosmos-mcp

> MCP server for [cosmos.so](https://cosmos.so) — lets Claude search, browse, and save to your Cosmos boards.

<video src="assets/demo.mp4" controls autoplay muted loop></video>

![cosmos.so](assets/screenshot.png)

**17 tools.** Search visual elements, explore boards, save URLs, discover similar content — all from Claude. No official API exists; shapes were reverse-engineered from browser traffic and may change without notice.

---

## Tools

### No auth required

| Tool | Description |
|---|---|
| `cosmos_search` | Search public references by phrase, media type, or hex color |
| `cosmos_similar_elements` | Find visual matches from one to five public element IDs |
| `cosmos_search_elements` | Search images, videos, and articles by keyword |
| `cosmos_search_clusters` | Search boards and collections by keyword |
| `cosmos_search_global` | Search elements + boards in one call |
| `cosmos_get_featured_elements` | Trending content on cosmos |
| `cosmos_featured_clusters` | Trending boards on cosmos |
| `cosmos_get_cluster` | Get board details by ID |

### Auth required

| Tool | Description |
|---|---|
| `cosmos_login` | Sign in — stores token for the session |
| `cosmos_refresh_auth` | Refresh an expired access token |
| `cosmos_get_me` | Your profile and user ID |
| `cosmos_get_my_clusters` | List your boards, optionally filtered by name |
| `cosmos_get_connectable_clusters` | Which of your boards an element can be saved to |
| `cosmos_save_to_cluster` | Pin an existing element to one of your boards |
| `cosmos_save_url` | Save any URL as a new cosmos element |
| `cosmos_create_cluster` | Create a new board |
| `cosmos_get_similar_elements` | Find visually similar elements |

---

## Setup

### 1. Install

```bash
git clone https://github.com/jpoindexter/cosmos-mcp.git
cd cosmos-mcp
npm install && npm run build
npm install --global --prefix "$HOME/.local" "$PWD"
```

This installs the `cosmos-mcp` command in `~/.local/bin`. Add that directory to your PATH to launch the server from any project.

### 2. Configure

**Claude Desktop** — add to `~/Library/Application Support/Claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "cosmos": {
      "command": "node",
      "args": ["/absolute/path/to/cosmos-mcp/dist/index.js"],
      "env": {
        "COSMOS_ACCESS_TOKEN": "your_jwt_here"
      }
    }
  }
}
```

**Claude Code** — create `.mcp.json` in your project root:

```json
{
  "mcpServers": {
    "cosmos": {
      "command": "node",
      "args": ["/absolute/path/to/cosmos-mcp/dist/index.js"],
      "env": {
        "COSMOS_ACCESS_TOKEN": "your_jwt_here"
      }
    }
  }
}
```

### 3. Sign in locally to create collections and save references

Open Cosmos in your browser and sign in. In DevTools, open **Network**, reload the page, and select a request to `api.cosmos.so`. Copy the full **Authorization** header value, including `Bearer`, then run:

```bash
cosmos-mcp login
```

Paste the header into the hidden terminal prompt. The command verifies the credential against Cosmos and stores it in `~/.config/cosmos-mcp/config.json` with owner-only permissions. MCP clients read it on the next authenticated call. Explicit session credentials in the client environment take precedence.

Run `cosmos-mcp login` again when Cosmos rejects an expired session. Run `cosmos-mcp logout` to remove the local credential. Keep the header out of MCP arguments, chat, and Git.

---

## Usage

The `moodboard` MCP prompt takes a visual brief and asks the assistant to group public search results into design directions. In Claude Code, use `/mcp__cosmos__moodboard`. The element, collection and combined keyword searches read the first page of public results on cosmos.so. They run without a login or token refresh. The filtered search and visual similarity tools use the pinned MCP release from [mrmos/cosmos-mcp](https://github.com/mrmos/cosmos-mcp).

Talk to it in plain language — Claude picks the tool. Two tiers:

- **No token needed** — the public discovery tools (search, trending, board lookup) work immediately after install. Skip the `env` block entirely.
- **Token unlocks the rest** — saving, your boards, and similar-element lookups need auth. Use the terminal sign-in above.

```
"Search cosmos for brutalist typography"
→ returns elements with image URLs, source links, authors

"Show me trending boards on cosmos"
→ returns top clusters with cover images and slugs

"What are my cosmos boards?"
→ cosmos_get_me → cosmos_get_my_clusters

"Save element 551878974 to my Typography board"
→ cosmos_save_to_cluster(userId, elementId, clusterId)

"Save this to my Design board: https://example.com/image.jpg"
→ cosmos_save_url(url, clusterId)

"Find elements similar to this one: 551878974"
→ cosmos_get_similar_elements(elementId)
```

---

## Development

```bash
npm run dev    # tsx watch — hot reload
npm run build  # tsc → dist/
npm start      # run compiled server
```

**Stack:** TypeScript + ESM, Node ≥18 · [`@modelcontextprotocol/sdk`](https://github.com/modelcontextprotocol/typescript-sdk) · `axios` · `zod` v4

```
src/
  index.ts       server entry, stdio transport
  client.ts      GraphQL client, token state, error handling
  constants.ts   endpoint, limits
  fragments.ts   shared GraphQL fragments
  format.ts      shared output formatters
  types.ts       TypeScript interfaces
  tools/
    auth.ts      cosmos_login, cosmos_refresh_auth
    search.ts    cosmos_search_elements, cosmos_search_clusters, cosmos_search_global
    clusters.ts  cosmos_get_cluster, cosmos_get_my_clusters, cosmos_create_cluster, cosmos_featured_clusters
    library.ts   cosmos_save_to_cluster, cosmos_save_url, cosmos_get_connectable_clusters
    user.ts      cosmos_get_me, cosmos_get_featured_elements, cosmos_get_similar_elements
```

---

## Contributing

PRs and issues welcome. cosmos.so has no public API — every GraphQL shape here was reverse-engineered from browser traffic, so new tools start with the Network tab.

**Add a tool:**

1. Capture the real request — cosmos.so → DevTools → **Network** → trigger the action → copy the operation name, query, and variables.
2. Add the handler to the matching `src/tools/*.ts` (or a new file for a new domain).
3. Call `gql<ResponseType>(operationName, query, variables)` from `client.ts`. Wrap in try/catch, return `handleError(err)` on failure.
4. Give it a `.strict()` Zod input schema and return `{ content: [{ type: "text", text: ... }] }` — errors go in the text, never thrown.
5. Register a new file in `src/index.ts`. Run `npm run build` to verify types compile.

**Conventions:**

- Each tool file exports one `registerXTools(server: McpServer): void`.
- `console.error` only — stdout is the MCP wire protocol.
- Reuse the shared fragments in `fragments.ts` and formatters in `format.ts`.

**Reporting a broken tool:** the API is undocumented and can change without notice. If a shape drifts, open an issue with the operation name and the error text — that's usually enough to find the new field name.
