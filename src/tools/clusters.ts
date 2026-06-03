import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { gql, handleError } from "../client.js";
import { DEFAULT_PAGE_SIZE } from "../constants.js";
import { CLUSTER_DETAIL_FIELDS } from "../fragments.js";
import { formatCluster } from "../format.js";
import type { ClusterBasic, ClusterDetail } from "../types.js";

export function registerClusterTools(server: McpServer): void {
  server.registerTool(
    "cosmos_get_cluster",
    {
      title: "Get Cluster Details",
      description: `Get detailed information about a specific cosmos.so cluster (board/collection) by ID.

Args:
  - clusterId (number): The numeric cluster ID

Returns JSON with cluster metadata: name, description, owner, element count, followers, cover image.`,
      inputSchema: z.object({
        clusterId: z.number().int().positive().describe("Numeric cluster ID"),
      }).strict(),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ clusterId }) => {
      try {
        const data = await gql<{ cluster: ClusterDetail | null }>(
          "GetCluster",
          `query GetCluster($id: ClusterId!) {
            cluster(id: $id) { ${CLUSTER_DETAIL_FIELDS} }
          }`,
          { id: clusterId }
        );

        if (!data.cluster) {
          return { content: [{ type: "text", text: `Error: Cluster ${clusterId} not found.` }] };
        }

        const c = data.cluster;
        const output = {
          id: c.id,
          name: c.name,
          slug: c.slug,
          description: c.description ?? null,
          isPrivate: c.isPrivate ?? false,
          followersCount: c.followersCount ?? 0,
          numberOfElements: c.numberOfElements ?? 0,
          coverUrl: c.cover?.url ?? null,
          owner: c.owner ? { id: c.owner.id, username: c.owner.username, fullName: c.owner.fullName } : null,
          parentCluster: c.parentCluster ? { id: c.parentCluster.id, name: c.parentCluster.name } : null,
        };

        return {
          content: [{ type: "text", text: JSON.stringify(output, null, 2) }],
          structuredContent: output,
        };
      } catch (err) {
        return { content: [{ type: "text", text: handleError(err) }] };
      }
    }
  );

  server.registerTool(
    "cosmos_get_my_clusters",
    {
      title: "Get My Clusters",
      description: `List the authenticated user's clusters (boards/collections). Requires auth.

Args:
  - userId (number): Your cosmos user ID (get from cosmos_get_me)
  - searchTerm (string, optional): Filter clusters by name
  - limit (number): Max results (1-50, default 20)

Returns JSON: { clusters: Array<{ id, name, slug, numberOfElements, isPrivate, coverUrl }> }`,
      inputSchema: z.object({
        userId: z.number().int().positive().describe("Your cosmos user ID"),
        searchTerm: z.string().max(200).optional().describe("Filter by cluster name"),
        limit: z.number().int().min(1).max(50).default(DEFAULT_PAGE_SIZE).describe("Max results"),
      }).strict(),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ userId, searchTerm, limit }) => {
      try {
        const data = await gql<{ clusters: { items: ClusterDetail[]; meta: { count: number } } }>(
          "GetMyClusters",
          `query GetMyClusters($ownerId: UserId!, $pageSize: Int, $searchTerm: String) {
            clusters(
              meta: { pageSize: $pageSize }
              filters: { ownerId: $ownerId, searchTerm: $searchTerm }
            ) {
              items {
                id name slug isPrivate numberOfElements
                cover { url blurHash }
                parentCluster { id name slug }
              }
              meta { count }
            }
          }`,
          { ownerId: userId, pageSize: limit, searchTerm: searchTerm ?? null }
        );

        const items = data.clusters.items;
        const output = {
          total_shown: items.length,
          total_available: data.clusters.meta?.count ?? null,
          clusters: items.map((c) => ({
            id: c.id,
            name: c.name,
            slug: c.slug,
            isPrivate: c.isPrivate ?? false,
            numberOfElements: c.numberOfElements ?? 0,
            coverUrl: c.cover?.url ?? null,
            parentCluster: c.parentCluster ? { id: c.parentCluster.id, name: c.parentCluster.name } : null,
          })),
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
    "cosmos_create_cluster",
    {
      title: "Create Cluster",
      description: `Create a new cluster (board/collection) in cosmos.so. Requires auth.

Args:
  - userId (number): Your cosmos user ID (from cosmos_get_me)
  - name (string): Name for the new cluster
  - isPrivate (boolean, optional): Whether the cluster is private (default: false)

Returns JSON: { id, name, slug } of the created cluster.`,
      inputSchema: z.object({
        userId: z.number().int().positive().describe("Your cosmos user ID"),
        name: z.string().min(1).max(100).describe("Name for the new cluster"),
        isPrivate: z.boolean().default(false).describe("Whether to make the cluster private"),
      }).strict(),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    async ({ userId, name, isPrivate }) => {
      try {
        const data = await gql<{ cluster: { create: ClusterBasic } }>(
          "CreateCluster",
          `mutation CreateCluster($userId: UserId!, $name: String!, $isPrivate: Boolean!, $description: String) {
            cluster {
              create(input: { userId: $userId, name: $name, isPrivate: $isPrivate, description: $description }) {
                id name slug
              }
            }
          }`,
          { userId, name, isPrivate, description: null }
        );

        const c = data.cluster.create;
        const output = { id: c.id, name: c.name, slug: c.slug };
        return {
          content: [{ type: "text", text: `Created cluster "${c.name}" (ID: ${c.id})\n${JSON.stringify(output, null, 2)}` }],
          structuredContent: output,
        };
      } catch (err) {
        return { content: [{ type: "text", text: handleError(err) }] };
      }
    }
  );

  server.registerTool(
    "cosmos_featured_clusters",
    {
      title: "Featured Clusters",
      description: `Get featured/trending clusters from cosmos.so. No auth required.

Args:
  - limit (number): Max results (1-50, default 20)

Returns JSON: { clusters: Array<{ id, name, slug, coverUrl }> }`,
      inputSchema: z.object({
        limit: z.number().int().min(1).max(50).default(DEFAULT_PAGE_SIZE).describe("Max results"),
      }).strict(),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ limit }) => {
      try {
        const data = await gql<{ featuredClusters: { items: ClusterBasic[] } }>(
          "GetFeaturedClusters",
          `query GetFeaturedClusters {
            featuredClusters {
              items { id name slug cover { url blurHash } parentCluster { id name slug } }
            }
          }`
        );

        const items = data.featuredClusters.items.slice(0, limit);
        const output = { total_shown: items.length, clusters: items.map(formatCluster) };

        return {
          content: [{ type: "text", text: JSON.stringify(output, null, 2) }],
          structuredContent: output,
        };
      } catch (err) {
        return { content: [{ type: "text", text: handleError(err) }] };
      }
    }
  );
}
