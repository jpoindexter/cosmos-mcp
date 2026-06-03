import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { gql, handleError } from "../client.js";
import type { ConnectableClusterItem } from "../types.js";

export function registerLibraryTools(server: McpServer): void {
  server.registerTool(
    "cosmos_save_to_cluster",
    {
      title: "Save Element to Cluster",
      description: `Save an existing cosmos element to one of your clusters. Requires auth.

Args:
  - userId (number): Your cosmos user ID (from cosmos_get_me)
  - elementId (number): The cosmos element ID to save
  - clusterId (number): The cluster (board) ID to save it to

Returns: success confirmation.`,
      inputSchema: z.object({
        userId: z.number().int().positive().describe("Your cosmos user ID"),
        elementId: z.number().int().positive().describe("Element ID to save"),
        clusterId: z.number().int().positive().describe("Cluster ID to save to"),
      }).strict(),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    async ({ userId, elementId, clusterId }) => {
      try {
        const data = await gql<{ element: { editElementsConnectionsToClusters: { success: boolean } } }>(
          "SaveToCluster",
          `mutation SaveToCluster(
            $userId: UserId!
            $elementIds: [ElementId!]!
            $clusterIdsToConnect: [ClusterId!]!
            $clusterIdsToDisconnect: [ClusterId!]!
          ) {
            element {
              editElementsConnectionsToClusters(
                input: {
                  userId: $userId
                  elementIds: $elementIds
                  clusterIdsToConnect: $clusterIdsToConnect
                  clusterIdsToDisconnect: $clusterIdsToDisconnect
                }
              ) { success }
            }
          }`,
          { userId, elementIds: [elementId], clusterIdsToConnect: [clusterId], clusterIdsToDisconnect: [] }
        );

        const success = data.element.editElementsConnectionsToClusters.success;
        return {
          content: [{
            type: "text",
            text: success
              ? `Saved element ${elementId} to cluster ${clusterId}.`
              : `Failed to save element ${elementId} to cluster ${clusterId}.`,
          }],
          structuredContent: { success, elementId, clusterId } as Record<string, unknown>,
        };
      } catch (err) {
        return { content: [{ type: "text", text: handleError(err) }] };
      }
    }
  );

  server.registerTool(
    "cosmos_save_url",
    {
      title: "Save URL to Cosmos",
      description: `Save a URL (image, webpage, article) to your cosmos library. Requires auth.

Args:
  - userId (number): Your cosmos user ID (from cosmos_get_me)
  - url (string): The URL to save
  - clusterId (number, optional): Cluster ID to save it to. Omit to save to general library.

Returns: { success, elementId } — use elementId to save to more clusters later.`,
      inputSchema: z.object({
        userId: z.number().int().positive().describe("Your cosmos user ID"),
        url: z.string().url().describe("URL to save to cosmos"),
        clusterId: z.number().int().positive().optional().describe("Cluster ID to save to (optional)"),
      }).strict(),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    async ({ userId, url, clusterId }) => {
      try {
        const data = await gql<{ element: { create: { id: number } } }>(
          "CreateElement",
          `mutation CreateElement($input: CreateElementInput!) {
            element { create(input: $input) { id } }
          }`,
          {
            input: {
              userId,
              clusterId: clusterId ?? null,
              url,
              image: null,
              text: null,
              videoS3ObjectKey: null,
              sourceUrl: null,
            },
          }
        );

        const elementId = data.element.create.id;
        const output = { success: true, elementId, url, clusterId: clusterId ?? null };

        return {
          content: [{
            type: "text",
            text: `Saved to cosmos as element ${elementId}.${clusterId ? ` Added to cluster ${clusterId}.` : ""}`,
          }],
          structuredContent: output as Record<string, unknown>,
        };
      } catch (err) {
        return { content: [{ type: "text", text: handleError(err) }] };
      }
    }
  );

  server.registerTool(
    "cosmos_get_connectable_clusters",
    {
      title: "Get Connectable Clusters",
      description: `Get clusters you can save a specific element to, with saved status. Requires auth.

Args:
  - userId (number): Your cosmos user ID
  - elementId (number): The element you want to save
  - searchTerm (string, optional): Filter cluster names

Returns JSON: { clusters: Array<{ id, name, slug, alreadySaved, coverUrl }> }`,
      inputSchema: z.object({
        userId: z.number().int().positive().describe("Your cosmos user ID"),
        elementId: z.number().int().positive().describe("Element you want to save"),
        searchTerm: z.string().max(100).optional().describe("Filter cluster names"),
      }).strict(),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ userId, elementId, searchTerm }) => {
      try {
        const data = await gql<{ connectableClusters: { items: ConnectableClusterItem[] } }>(
          "GetConnectableClusters",
          `query GetConnectableClusters($userId: UserId!, $elementIds: [ElementId!]!, $searchTerm: String) {
            connectableClusters(userId: $userId, elementIds: $elementIds, searchTerm: $searchTerm, meta: { pageSize: 50 }) {
              items {
                cluster { id name slug coverImage { url } isPrivate numberOfElements }
                hasConnections
              }
            }
          }`,
          { userId, elementIds: [elementId], searchTerm: searchTerm ?? null }
        );

        const output = {
          element_id: elementId,
          clusters: data.connectableClusters.items.map((c) => ({
            id: c.cluster.id,
            name: c.cluster.name,
            slug: c.cluster.slug,
            alreadySaved: c.hasConnections ?? false,
            coverUrl: c.cluster.coverImage?.url ?? null,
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
}
