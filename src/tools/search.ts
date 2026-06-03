import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { gql, handleError } from "../client.js";
import { CHARACTER_LIMIT, DEFAULT_PAGE_SIZE } from "../constants.js";
import { ELEMENT_TILE_FULL, CLUSTER_FIELDS, LIST_META } from "../fragments.js";
import { formatElement, formatCluster } from "../format.js";
import type { ClusterBasic, ElementTile, ListMeta } from "../types.js";

const ANNOTATIONS_READONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true };

export function registerSearchTools(server: McpServer): void {
  server.registerTool(
    "cosmos_search_elements",
    {
      title: "Search Elements",
      description: `Search cosmos.so for visual elements (images, videos, articles, websites) by keyword.

Args:
  - searchTerm (string): Keyword or phrase to search for
  - limit (number): Max results (1-50, default 20)

Returns JSON: { elements: Array<{ id, type, title, shareUrl, imageUrl, sourceUrl, caption, owner }> }`,
      inputSchema: z.object({
        searchTerm: z.string().min(1).max(200).describe("Keyword or phrase to search for"),
        limit: z.number().int().min(1).max(50).default(DEFAULT_PAGE_SIZE).describe("Max results"),
      }).strict(),
      annotations: ANNOTATIONS_READONLY,
    },
    async ({ searchTerm, limit }) => {
      try {
        const data = await gql<{ searchElements: { items: ElementTile[]; meta: ListMeta } }>(
          "SearchElements",
          `query SearchElements($searchTerm: String!) {
            searchElements(searchTerm: $searchTerm) {
              items { ...ElementTile }
              ${LIST_META}
            }
          }
          ${ELEMENT_TILE_FULL}`,
          { searchTerm }
        );

        const items = data.searchElements.items.slice(0, limit).map(formatElement);
        const output = {
          search_term: searchTerm,
          total_shown: items.length,
          total_available: data.searchElements.meta?.count ?? null,
          elements: items,
        };

        let text = JSON.stringify(output, null, 2);
        if (text.length > CHARACTER_LIMIT) {
          output.elements = output.elements.slice(0, Math.floor(output.elements.length / 2));
          text = JSON.stringify({ ...output, truncated: true }, null, 2);
        }

        return { content: [{ type: "text", text }], structuredContent: output as unknown as Record<string, unknown> };
      } catch (err) {
        return { content: [{ type: "text", text: handleError(err) }] };
      }
    }
  );

  server.registerTool(
    "cosmos_search_clusters",
    {
      title: "Search Clusters",
      description: `Search cosmos.so for clusters (boards/collections) by keyword.

Args:
  - searchTerm (string): Keyword to search clusters for
  - limit (number): Max results (1-50, default 20)

Returns JSON: { clusters: Array<{ id, name, slug, coverUrl, parentCluster }> }`,
      inputSchema: z.object({
        searchTerm: z.string().min(1).max(200).describe("Keyword to search clusters for"),
        limit: z.number().int().min(1).max(50).default(DEFAULT_PAGE_SIZE).describe("Max results"),
      }).strict(),
      annotations: ANNOTATIONS_READONLY,
    },
    async ({ searchTerm, limit }) => {
      try {
        const data = await gql<{ searchClusters: { items: ClusterBasic[]; meta: ListMeta } }>(
          "SearchClusters",
          `query SearchClusters($searchTerm: String!) {
            searchClusters(searchTerm: $searchTerm) {
              items { ${CLUSTER_FIELDS} }
              ${LIST_META}
            }
          }`,
          { searchTerm }
        );

        const items = data.searchClusters.items.slice(0, limit);
        const output = {
          search_term: searchTerm,
          total_shown: items.length,
          total_available: data.searchClusters.meta?.count ?? null,
          clusters: items.map(formatCluster),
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

  server.registerTool(
    "cosmos_search_global",
    {
      title: "Search Global (Elements + Clusters)",
      description: `Search across cosmos.so for both elements and clusters in one call.

Args:
  - searchTerm (string): Search query
  - limit (number): Max results per category (1-20, default 10)

Returns JSON: { elements: [...], clusters: [...] }`,
      inputSchema: z.object({
        searchTerm: z.string().min(1).max(200).describe("Search query"),
        limit: z.number().int().min(1).max(20).default(10).describe("Max results per category"),
      }).strict(),
      annotations: ANNOTATIONS_READONLY,
    },
    async ({ searchTerm, limit }) => {
      try {
        const [elemData, clusData] = await Promise.all([
          gql<{ searchElements: { items: ElementTile[] } }>(
            "SearchElements",
            `query SearchElements($searchTerm: String!) {
              searchElements(searchTerm: $searchTerm) { items { ...ElementTile } }
            }
            ${ELEMENT_TILE_FULL}`,
            { searchTerm }
          ),
          gql<{ searchClusters: { items: ClusterBasic[] } }>(
            "SearchClusters",
            `query SearchClusters($searchTerm: String!) {
              searchClusters(searchTerm: $searchTerm) { items { ${CLUSTER_FIELDS} } }
            }`,
            { searchTerm }
          ),
        ]);

        const output = {
          search_term: searchTerm,
          elements: elemData.searchElements.items.slice(0, limit).map(formatElement),
          clusters: clusData.searchClusters.items.slice(0, limit).map(formatCluster),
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
