import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { gql, setTokens, getRefreshToken, handleError } from "../client.js";

interface AuthUser {
  id: number;
  username: string;
  email?: string;
  fullName?: string;
  avatarUrl?: string;
}

interface AuthResult {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

interface AuthResponse {
  auth: {
    login?: AuthResult;
    refreshAccessToken?: AuthResult;
  };
}

const AUTH_FIELDS = `accessToken refreshToken user { id username email fullName avatarUrl }`;

export function registerAuthTools(server: McpServer): void {
  server.registerTool(
    "cosmos_login",
    {
      title: "Login to Cosmos",
      description: `Authenticate with cosmos.so using your email/username and password.

Stores the access token for the session — all auth-required tools work immediately after.

Args:
  - identifier (string): Your email address or username
  - password (string): Your cosmos password

Returns: { userId, username, email } on success.

Run this first if you haven't set COSMOS_ACCESS_TOKEN. Tokens persist for the MCP session.`,
      inputSchema: z.object({
        identifier: z.string().min(1).describe("Email address or username"),
        password: z.string().min(1).describe("Cosmos password"),
      }).strict(),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    async ({ identifier, password }) => {
      try {
        const data = await gql<AuthResponse>(
          "Login",
          `mutation Login($input: LoginInput!) {
            auth {
              login(input: $input) { ${AUTH_FIELDS} }
            }
          }`,
          { input: { identifier, password } }
        );

        const result = data.auth.login;
        if (!result) {
          return { content: [{ type: "text", text: "Error: Login returned no data." }] };
        }

        setTokens(result.accessToken, result.refreshToken);

        const output = {
          success: true,
          userId: result.user.id,
          username: result.user.username,
          email: result.user.email,
          accessToken: result.accessToken,
          message: "Authenticated. All cosmos tools are now available.",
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
    "cosmos_refresh_auth",
    {
      title: "Refresh Auth Token",
      description: `Refresh your cosmos access token using the stored refresh token.

Run this if auth-required tools start returning auth errors mid-session (access tokens expire).

No arguments needed — uses the refresh token stored from cosmos_login.

Returns: { success } confirming the token was refreshed.`,
      inputSchema: z.object({}).strict(),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    async () => {
      const stored = getRefreshToken();
      if (!stored) {
        return {
          content: [{
            type: "text",
            text: "Error: No refresh token stored. Run cosmos_login first.",
          }],
        };
      }

      try {
        const data = await gql<AuthResponse>(
          "RefreshAccessToken",
          `mutation RefreshAccessToken($input: RefreshAccessTokenInput!) {
            auth {
              refreshAccessToken(input: $input) { ${AUTH_FIELDS} }
            }
          }`,
          { input: { refreshToken: stored } }
        );

        const result = data.auth.refreshAccessToken;
        if (!result) {
          return { content: [{ type: "text", text: "Error: Token refresh returned no data." }] };
        }

        setTokens(result.accessToken, result.refreshToken);
        return {
          content: [{ type: "text", text: `Token refreshed. Signed in as @${result.user.username}.` }],
          structuredContent: { success: true, username: result.user.username } as Record<string, unknown>,
        };
      } catch (err) {
        return { content: [{ type: "text", text: handleError(err) }] };
      }
    }
  );
}
