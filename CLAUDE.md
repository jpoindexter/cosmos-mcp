# cosmos-mcp — Claude project context

MCP server for cosmos.so. No public API exists — all GraphQL shapes reverse-engineered from browser network traffic.

## Stack

- TypeScript + ESM (Node ≥18)
- `@modelcontextprotocol/sdk` ^1.29.0 — stdio transport, `McpServer.registerTool`
- `axios` — HTTP client for GraphQL
- `zod` ^4 — input schemas on every tool (`.strict()` enforced)

## Structure

```
src/
  index.ts        server entry — registers all tools, starts stdio transport
  client.ts       gql() helper, token state (module-level vars), error classes
  constants.ts    GRAPHQL_URL, CDN_BASE, limits
  fragments.ts    shared ElementTile + Media GraphQL fragments
  types.ts        TypeScript interfaces
  tools/
    auth.ts       cosmos_login, cosmos_refresh_auth
    search.ts     cosmos_search_elements, cosmos_search_clusters, cosmos_search_global
    clusters.ts   cosmos_get_cluster, cosmos_get_my_clusters, cosmos_create_cluster, cosmos_featured_clusters
    library.ts    cosmos_save_to_cluster, cosmos_save_url, cosmos_get_connectable_clusters
    user.ts       cosmos_get_me, cosmos_get_featured_elements, cosmos_get_similar_elements
```

## Dev workflow

```bash
npm run dev    # tsx watch — hot reload during development
npm run build  # tsc → dist/
npm start      # run built server
```

## Hard-won API facts

These are NOT in the public docs (there are none) — reverse-engineered truths:

- **Endpoint:** `https://api.cosmos.so/graphql?q=OperationName` (POST, operationName also in body)
- **Auth header:** `Authorization: Bearer <JWT>` — 7-day tokens
- **Mutation namespace:** all mutations are nested — `auth { ... }`, `element { ... }`, `cluster { ... }`, `library { ... }`
- **Get user's clusters:** `clusters(filters: { ownerId: $userId })` — NOT `userClusters`
- **Save element to cluster:** `element { editElementsConnectionsToClusters(input: { userId, elementIds: [], clusterIdsToConnect: [], clusterIdsToDisconnect: [] }) }`
- **Save URL as element:** `element { create(input: { userId, clusterId, url, image: null, text: null, videoS3ObjectKey: null, sourceUrl: null }) }`
- **Connectable clusters shape:** `{ cluster { id name slug coverImage { url } }, hasConnections }` — field is `coverImage` not `cover`, `hasConnections` is a plain boolean
- **ElementTile union:** `MediaElementTile | WebsiteElementTile | TextElementTile | BaseElementTile` — WebsiteElementTile aliases: `websiteTitle` / `websiteDescription`
- **Search arg name:** `searchTerm` (not `query`, not `q`)

## Conventions

- Each tool file exports a single `registerXTools(server: McpServer): void` function
- Tool handler always returns `{ content: [{ type: "text", text: ... }] }` — errors included in text, not thrown
- `handleError(err)` in `client.ts` converts all error types to a user-readable string
- Zod schemas use `.strict()` — no extra params pass through
- `structuredContent` added alongside text for tools that return structured data
- No `console.log` — only `console.error` (stdout is the MCP wire protocol)

## Adding a new tool

1. Add the handler to the appropriate `src/tools/*.ts` file (or create a new one for a new domain)
2. Use `gql<ResponseType>(operationName, query, variables)` from `client.ts`
3. Wrap in try/catch, return `handleError(err)` on failure
4. Register the new file in `src/index.ts` if it's a new module
5. `npm run build` to verify types compile
