import axios, { type AxiosError } from "axios";
import { readLocalAuth } from "./local-auth.js";
import { GRAPHQL_URL } from "./constants.js";

// Auth state — populated by env var or cosmos_login tool call
let sessionCookie = process.env.COSMOS_SESSION_COOKIE ?? process.env.COSMOS_COOKIE ?? "";
let accessToken = process.env.COSMOS_ACCESS_TOKEN ?? process.env.COSMOS_AUTHORIZATION ?? "";
let refreshToken = process.env.COSMOS_REFRESH_TOKEN ?? "";

// Serialize all GraphQL requests with a minimum gap between them
const REQUEST_INTERVAL_MS = 350;
let requestQueue = Promise.resolve();

function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  const result = requestQueue.then(fn);
  requestQueue = result.then(
    () => new Promise<void>(resolve => setTimeout(resolve, REQUEST_INTERVAL_MS)),
    () => new Promise<void>(resolve => setTimeout(resolve, REQUEST_INTERVAL_MS)),
  );
  return result;
}

export function setTokens(access: string, refresh: string): void {
  accessToken = access;
  refreshToken = refresh;
  sessionCookie = ""; // prefer token auth when available
}

export function getRefreshToken(): string {
  return refreshToken;
}

interface GqlRequest {
  operationName?: string;
  query: string;
  variables?: Record<string, unknown>;
}

interface GqlResponse<T> {
  data?: T;
  errors?: Array<{ message: string; extensions?: { code?: string } }>;
}

export async function gql<T>(
  operationName: string,
  query: string,
  variables: Record<string, unknown> = {}
): Promise<T> {
  const body: GqlRequest = { operationName, query, variables };

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/graphql-response+json,application/json;q=0.9",
    "x-client-name": "cosmos-web",
    Origin: "https://www.cosmos.so",
    Referer: "https://www.cosmos.so/",
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  };

  const credential = accessToken || sessionCookie
    ? { authorization: accessToken, cookie: sessionCookie }
    : readLocalAuth();
  if (credential.authorization) {
    headers.Authorization = /^Bearer\s+/i.test(credential.authorization)
      ? credential.authorization
      : `Bearer ${credential.authorization}`;
  } else if (credential.cookie) {
    headers.Cookie = credential.cookie;
  }

  const response = await enqueue(() =>
    axios.post<GqlResponse<T>>(`${GRAPHQL_URL}?q=${operationName}`, body, { headers, timeout: 30000, maxRedirects: 0 })
  );

  const { data, errors } = response.data;
  if (errors?.length) {
    const first = errors[0];
    const code = first.extensions?.code ?? "";
    if (code === "UNAUTHENTICATED" || first.message.toLowerCase().includes("unauthenticated")) {
      throw new CosmosAuthError();
    }
    throw new CosmosApiError(first.message, code);
  }
  if (data === undefined) {
    throw new CosmosApiError("Empty response from API", "EMPTY_RESPONSE");
  }
  return data;
}

export class CosmosAuthError extends Error {
  constructor() {
    super(
      "Not authenticated. Run cosmos-mcp login in your terminal."
    );
    this.name = "CosmosAuthError";
  }
}

export class CosmosApiError extends Error {
  constructor(
    message: string,
    public readonly code: string
  ) {
    super(message);
    this.name = "CosmosApiError";
  }
}

export function handleError(error: unknown): string {
  if (error instanceof CosmosAuthError) {
    return `Error: ${error.message}`;
  }
  if (error instanceof CosmosApiError) {
    return `Error [${error.code}]: ${error.message}`;
  }
  if (isAxiosError(error)) {
    const status = error.response?.status;
    if (status === 429) return "Error: Rate limit exceeded. Wait before retrying.";
    if (status === 403) return "Error: Cosmos returned HTTP 403. For private operations, verify your local session with cosmos-mcp login.";
    if (error.code === "ECONNABORTED") return "Error: Request timed out. Try again.";
    return `Error: HTTP ${status ?? "unknown"} from cosmos API.`;
  }
  return `Error: ${error instanceof Error ? error.message : String(error)}`;
}

function isAxiosError(error: unknown): error is AxiosError {
  return axios.isAxiosError(error);
}
