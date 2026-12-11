import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import axios from "axios";
import { CHARACTER_LIMIT, DEFAULT_PAGE_SIZE } from "../constants.js";
import { formatElement, formatCluster } from "../format.js";
import type { ClusterBasic, ElementTile, ListMeta } from "../types.js";

const annotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true };
const searchTerm = z.string().trim().min(1).max(200).describe("Keyword or phrase to search for");
const searchSchema = z.object({
  searchTerm,
  limit: z.number().int().min(1).max(50).default(DEFAULT_PAGE_SIZE),
}).strict();

interface SearchPage {
  searchElements?: { results: { element: ElementTile | null }[]; meta: ListMeta };
  searchClusters?: { items: (ClusterBasic & { owner?: { username: string } })[]; meta: ListMeta };
}

async function publicPage(kind: "elements" | "collections", term: string, signal: AbortSignal): Promise<SearchPage> {
  const url = `https://www.cosmos.so/search/${kind}/${encodeURIComponent(term)}`;
  const { data: html, status } = await axios.get<string>(url, {
    signal, timeout: 30000, responseType: "text", validateStatus: () => true,
  });
  if (status !== 200) throw new Error(`Cosmos public search returned HTTP ${status}. Open ${url}`);
  // Read only the JSON result published in the page's Apollo hydration data.
  const key = kind === "elements" ? "searchElements" : "searchClusters";
  const match = html.match(new RegExp(`"data":(\\{"${key}":.*?\\}),"networkStatus"`));
  if (!match) throw new Error(`Cosmos did not include search results in its public page. Open ${url}`);
  return JSON.parse(match[1]);
}

async function searchElements(term: string, limit: number, signal: AbortSignal) {
  const page = (await publicPage("elements", term, signal)).searchElements;
  if (!Array.isArray(page?.results)) throw new Error("Unrecognized Cosmos element results.");
  const elements = page.results.flatMap(({ element }) => element ? [formatElement(element)] : []).slice(0, limit);
  return { elements, total_shown: elements.length, total_available: page.meta?.count ?? null };
}

async function searchClusters(term: string, limit: number, signal: AbortSignal) {
  const page = (await publicPage("collections", term, signal)).searchClusters;
  if (!Array.isArray(page?.items)) throw new Error("Unrecognized Cosmos collection results.");
  const clusters = page.items.slice(0, limit).map(cluster => ({
    ...formatCluster(cluster),
    shareUrl: cluster.owner?.username && cluster.slug
      ? `https://www.cosmos.so/${encodeURIComponent(cluster.owner.username)}/${encodeURIComponent(cluster.slug)}`
      : null,
  }));
  return { clusters, total_shown: clusters.length, total_available: page.meta?.count ?? null };
}

async function result(term: string, search: Promise<Record<string, unknown>>) {
  try {
    const output = { search_term: term, ...await search };
    return { content: [{ type: "text" as const, text: JSON.stringify(output, null, 2) }], structuredContent: output };
  } catch (error) {
    return { isError: true, content: [{ type: "text" as const, text: error instanceof Error ? error.message : String(error) }] };
  }
}

export function registerSearchTools(server: McpServer): void {
  server.registerTool("cosmos_search_elements", {
    title: "Search Elements",
    description: "Search the public Cosmos elements page. Returns matching images, videos and websites with share URLs.",
    inputSchema: searchSchema,
    annotations,
  }, ({ searchTerm, limit }, { signal }) => result(searchTerm, searchElements(searchTerm, limit, signal).then(page => {
    if (JSON.stringify(page, null, 2).length <= CHARACTER_LIMIT) return page;
    const elements = page.elements.slice(0, Math.ceil(page.elements.length / 2));
    return { ...page, elements, total_shown: elements.length, truncated: true };
  })));

  server.registerTool("cosmos_search_clusters", {
    title: "Search Clusters",
    description: "Find public Cosmos collections by keyword, with direct collection links.",
    inputSchema: searchSchema,
    annotations,
  }, ({ searchTerm, limit }, { signal }) => result(searchTerm, searchClusters(searchTerm, limit, signal)));

  server.registerTool("cosmos_search_global", {
    title: "Search Global (Elements + Clusters)",
    description: "Search public elements and collections together. Limit applies to each group.",
    inputSchema: searchSchema.extend({ limit: z.number().int().min(1).max(20).default(10) }),
    annotations,
  }, ({ searchTerm, limit }, { signal }) => result(searchTerm, Promise.all([
    searchElements(searchTerm, limit, signal),
    searchClusters(searchTerm, limit, signal),
  ]).then(([{ elements }, { clusters }]) => ({ elements, clusters }))));
}
