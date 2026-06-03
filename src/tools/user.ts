import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { gql, handleError } from "../client.js";
import { DEFAULT_PAGE_SIZE } from "../constants.js";
import { ELEMENT_TILE_FULL, LIST_META } from "../fragments.js";
import { formatElement } from "../format.js";
import type { UserProfile, ElementTile, ListMeta } from "../types.js";

export function registerUserTools(server: McpServer): void {
  server.registerTool(
    "cosmos_get_me",
    {
      title: "Get My Profile",
      description: `Get the authenticated user's profile. Requires auth (cosmos_login first).

Returns: { id, username, fullName, email, avatarUrl, bio, isPremium }

The 'id' is your userId — needed for cosmos_get_my_clusters and other user-scoped queries.`,
      inputSchema: z.object({}).strict(),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async () => {
      try {
        const data = await gql<{ me: UserProfile }>(
          "GetMe",
          `query GetMe {
            me { id username fullName email avatarUrl bio websiteUrl isPremium }
          }`
        );
        return {
          content: [{ type: "text", text: JSON.stringify(data.me, null, 2) }],
          structuredContent: data.me as unknown as Record<string, unknown>,
        };
      } catch (err) {
        return { content: [{ type: "text", text: handleError(err) }] };
      }
    }
  );

  server.registerTool(
    "cosmos_get_featured_elements",
    {
      title: "Get Featured Elements",
      description: `Get featured/trending visual elements from cosmos.so. No auth required.

Args:
  - limit (number): Max results (1-50, default 20)

Returns JSON: { elements: Array<{ id, type, title, shareUrl, imageUrl, sourceUrl, caption }> }`,
      inputSchema: z.object({
        limit: z.number().int().min(1).max(50).default(DEFAULT_PAGE_SIZE).describe("Max results"),
      }).strict(),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ limit }) => {
      try {
        const data = await gql<{ featuredElements: { items: ElementTile[]; meta: ListMeta } }>(
          "GetFeaturedElements",
          `query GetFeaturedElements {
            featuredElements {
              items { ...ElementTile }
              ${LIST_META}
            }
          }
          ${ELEMENT_TILE_FULL}`
        );

        const items = data.featuredElements.items.slice(0, limit).map(formatElement);
        const output = { total_shown: items.length, elements: items };
        return {
          content: [{ type: "text", text: JSON.stringify(output, null, 2) }],
          structuredContent: output as unknown as Record<string, unknown>,
        };
      } catch (err) {
        return { content: [{ type: "text", text: handleError(err) }] };
      }
    }
  );

  server.registerTool(
    "cosmos_get_similar_elements",
    {
      title: "Get Similar Elements",
      description: `Get elements visually/semantically similar to a given element. Requires auth.

Args:
  - elementId (number): Element ID to find similar items for
  - limit (number): Max results (1-40, default 20)

Returns JSON: { similar_to, elements: Array<{ id, type, imageUrl, shareUrl, caption, sourceUrl }> }`,
      inputSchema: z.object({
        elementId: z.number().int().positive().describe("Element to find similar items for"),
        limit: z.number().int().min(1).max(40).default(DEFAULT_PAGE_SIZE).describe("Max results"),
      }).strict(),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ elementId, limit }) => {
      try {
        const data = await gql<{ similarElementsV2: { items: ElementTile[]; meta: ListMeta } }>(
          "GetSimilarElements",
          `query GetSimilarElements($elementIds: [ElementId!]!, $pageSize: Int = 40) {
            similarElementsV2(elementIds: $elementIds, meta: { pageSize: $pageSize }) {
              items { ...ElementTile }
              ${LIST_META}
            }
          }
          ${ELEMENT_TILE_FULL}`,
          { elementIds: [elementId], pageSize: limit }
        );

        const items = data.similarElementsV2.items.slice(0, limit).map(formatElement);
        const output = {
          similar_to: elementId,
          total_shown: items.length,
          total_available: data.similarElementsV2.meta?.count ?? null,
          elements: items,
        };

        return {
          content: [{ type: "text", text: JSON.stringify(output, null, 2) }],
          structuredContent: output as unknown as Record<string, unknown>,
        };
      } catch (err) {
        return { content: [{ type: "text", text: handleError(err) }] };
      }
    }
  );
}
