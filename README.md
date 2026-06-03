# cosmos-mcp

MCP server for [cosmos.so](https://cosmos.so) — visual inspiration and curation platform.

Gives Claude the ability to search, browse, and save to your Cosmos boards via 15 tools.

> **Note:** cosmos.so has no public API. All GraphQL shapes were reverse-engineered from browser network traffic and may change without notice.

---

## Tools

### No auth required

| Tool | Description |
|------|-------------|
| `cosmos_search_elements` | Search visual elements by keyword (images, videos, articles) |
| `cosmos_search_clusters` | Search boards/collections by keyword |
| `cosmos_search_global` | Search elements + clusters in one call |
| `cosmos_get_featured_elements` | Trending elements on cosmos |
| `cosmos_featured_clusters` | Trending boards on cosmos |
| `cosmos_get_cluster` | Get cluster details by ID |

### Auth required

| Tool | Description |
|------|-------------|
| `cosmos_login` | Sign in — stores token for the session |
| `cosmos_refresh_auth` | Refresh an expired access token |
| `cosmos_get_me` | Your profile + user ID |
| `cosmos_get_my_clusters` | List your boards, optionally filtered by name |
| `cosmos_get_connectable_clusters` | Which of your boards an element can be saved to |
| `cosmos_save_to_cluster` | Pin an existing element to one of your boards |
| `cosmos_save_url` | Save any URL as a new cosmos element |
| `cosmos_create_cluster` | Create a new board |
| `cosmos_get_similar_elements` | Find visually/semantically similar elements |

---

## Setup

### 1. Install

```bash
git clone https://github.com/jpoindexter/cosmos-mcp.git
cd cosmos-mcp
npm install
npm run build
```

### 2. Configure Claude Desktop

Add to `~/Library/Application Support/Claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "cosmos": {
      "command": "node",
      "args": ["/absolute/path/to/cosmos-mcp/dist/index.js"]
    }
  }
}
```

Restart Claude Desktop. On first use, tell Claude:

> "Log into cosmos with email X and password Y"

That calls `cosmos_login` and stores your token for the session.

### 3. Persist auth across restarts (optional)

Tokens last ~7 days. To skip the login step each restart, pass your JWT directly:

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

**To get your JWT:** Open cosmos.so in a browser → DevTools → Network tab → any GraphQL request → `Authorization` header → copy the value after `Bearer `.

---

## Usage examples

```
# Search and browse
"Search cosmos for brutalist typography"
→ cosmos_search_elements → returns elements with IDs, image URLs, source URLs

"Show me trending boards on cosmos"
→ cosmos_featured_clusters → returns top clusters with cover images

# Save content
"What are my cosmos boards?"
→ cosmos_get_me → get your userId
→ cosmos_get_my_clusters(userId) → list your boards with IDs

"Save element 551878974 to my Typography board"
→ cosmos_save_to_cluster(userId, elementId, clusterId)

"Save this image to my Design board: https://example.com/image.jpg"
→ cosmos_save_url(url, clusterId)

# Discover
"Find elements similar to element 551878974"
→ cosmos_get_similar_elements(551878974)

"Can I save element 551878974 to my boards?"
→ cosmos_get_connectable_clusters(userId, elementId) → shows which boards + already-saved status
```

---

## Auth notes

- Tokens expire after ~7 days
- If auth-required tools start failing: call `cosmos_refresh_auth` or re-run `cosmos_login`
- Public search/browse tools work without any auth

---

## Development

```bash
npm run dev    # tsx watch — hot reload during development
npm run build  # tsc → dist/
npm start      # run compiled server
```

## Stack

- TypeScript + ESM, Node ≥18
- [`@modelcontextprotocol/sdk`](https://github.com/modelcontextprotocol/typescript-sdk) — stdio MCP transport
- `axios` — HTTP/GraphQL client
- `zod` v4 — input validation on every tool

## Project structure

```
src/
  index.ts          server entry, stdio transport
  client.ts         GraphQL client, token state, error handling
  constants.ts      endpoint, limits
  fragments.ts      shared GraphQL fragments
  format.ts         shared output formatters (formatElement, formatCluster)
  types.ts          TypeScript interfaces
  tools/
    auth.ts         cosmos_login, cosmos_refresh_auth
    search.ts       cosmos_search_elements, cosmos_search_clusters, cosmos_search_global
    clusters.ts     cosmos_get_cluster, cosmos_get_my_clusters, cosmos_create_cluster, cosmos_featured_clusters
    library.ts      cosmos_save_to_cluster, cosmos_save_url, cosmos_get_connectable_clusters
    user.ts         cosmos_get_me, cosmos_get_featured_elements, cosmos_get_similar_elements
```
