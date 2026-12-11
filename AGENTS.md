# cosmos-mcp — Agent context

MCP server for cosmos.so (visual inspiration/curation platform). No public API exists — all GraphQL shapes were reverse-engineered from browser network traffic. Don't trust any external documentation.

## Stack

- TypeScript + ESM, Node ≥18
- `@modelcontextprotocol/sdk` ^1.29.0 — stdio transport
- `axios` for HTTP, `zod` ^4 for input validation

## Project structure

```
src/
  index.ts        entry point — registers tools, starts stdio transport
  client.ts       gql() request helper, auth token state, error classes
  constants.ts    endpoint URL, size limits
  fragments.ts    reusable GraphQL fragments (ElementTile, Media)
  types.ts        shared TypeScript interfaces
  tools/
    auth.ts       login + token refresh
    search.ts     element and cluster search
    clusters.ts   get/create/list clusters
    library.ts    save elements and URLs to clusters
    user.ts       profile, featured content, similar elements
```

## Tools (17 total)

| Tool | Auth required | Purpose |
|------|:---:|---------|
| `cosmos_search` | No | Filtered public search via the pinned cosmos-mcp package |
| `cosmos_similar_elements` | No | Visually similar public elements from seed IDs |
| `cosmos_login` | — | Authenticate (stores token in process memory) |
| `cosmos_refresh_auth` | — | Refresh expired token |
| `cosmos_search_elements` | No | Search visual elements |
| `cosmos_search_clusters` | No | Search boards/collections |
| `cosmos_search_global` | No | Search elements + clusters |
| `cosmos_get_featured_elements` | No | Trending elements |
| `cosmos_featured_clusters` | No | Trending clusters |
| `cosmos_get_cluster` | No | Cluster details by ID |
| `cosmos_get_me` | Yes | Current user profile + ID |
| `cosmos_get_my_clusters` | Yes | User's own clusters |
| `cosmos_get_connectable_clusters` | Yes | Which clusters an element can be added to |
| `cosmos_save_to_cluster` | Yes | Add existing element to a cluster |
| `cosmos_save_url` | Yes | Save a URL as a new element |
| `cosmos_create_cluster` | Yes | Create a new cluster |
| `cosmos_get_similar_elements` | Yes | Visually similar elements |

## Auth flow

Use `cosmos-mcp login` to verify and save a browser bearer credential locally. The server reads it on each authenticated request. Explicit environment credentials and legacy in-process sessions take precedence.

Public searches work without a credential. The terminal login stores a bearer credential only. Re-run it when Cosmos rejects an expired session.

## API facts (reverse-engineered, not publicly documented)

- **GraphQL endpoint:** `POST https://api.cosmos.so/graphql?q=OperationName`
- **Auth header:** `Authorization: Bearer <JWT>`
- **Mutations are namespaced:** `auth { login(...) }`, `element { create(...) }`, `cluster { create(...) }` etc.
- **User's clusters query:** `clusters(filters: { ownerId: $userId })` — the field is `clusters`, not `userClusters`
- **Save element → cluster:** `element { editElementsConnectionsToClusters(input: { userId, elementIds: [...], clusterIdsToConnect: [...], clusterIdsToDisconnect: [] }) }`
- **Save URL as element:** `element { create(input: { userId, clusterId, url, image: null, text: null, videoS3ObjectKey: null, sourceUrl: null }) }`
- **Connectable clusters response shape:** `{ cluster { id name slug coverImage { url } }, hasConnections }` — field is `coverImage` (not `cover`), `hasConnections` is boolean
- **ElementTile is a union:** `MediaElementTile | WebsiteElementTile | TextElementTile | BaseElementTile` — WebsiteElementTile uses aliases `websiteTitle` and `websiteDescription`
- **Search param name:** `searchTerm` (not `query` or `q`)

## Coding conventions

- Each tool file exports one `registerXTools(server: McpServer): void`
- Tool handlers always return `{ content: [{ type: "text", text: string }] }` — errors go in text, not thrown
- Use `handleError(err)` from `client.ts` to convert errors to user-readable strings
- All input schemas use `.strict()` — reject unknown params
- Never use `console.log` — stdout is the MCP wire; use `console.error` for diagnostics

## Dev commands

```bash
npm run dev    # tsx watch (hot reload)
npm run build  # tsc → dist/
npm start      # run compiled server
```

## Adding a tool

1. Add to the relevant `src/tools/*.ts` or create a new domain file
2. Call `gql<T>(operationName, query, variables)` from `client.ts`
3. Wrap the call in try/catch; return `handleError(err)` on failure
4. If a new file, import and call `registerXTools(server)` in `src/index.ts`
5. Build to verify: `npm run build`
