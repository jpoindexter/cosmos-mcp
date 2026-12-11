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
      description: `Authenticate with a legacy email and password session. For normal use, run cosmos-mcp login in a terminal and keep the credential out of chat.

Stores the access token for the session — all auth-required tools work immediately after.

Args:
  - identifier (string): Your email address or username
  - password (string): Your cosmos password

Returns: { userId, username, email } on success.

This legacy tool keeps tokens for the current MCP process.`,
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

Refresh a legacy password-based session. For credentials saved with the terminal CLI, run cosmos-mcp login again when the credential expires.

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
            text: "No refresh token is available for this session. If private operations fail, run cosmos-mcp login with a current Authorization header. Public search needs no credential.",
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
