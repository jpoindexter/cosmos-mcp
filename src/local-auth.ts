import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";

export const authCli = createRequire(import.meta.url).resolve("cosmos-mcp/dist/index.js");

export function readLocalAuth(): { authorization?: string; cookie?: string } {
  const config = join(process.env.XDG_CONFIG_HOME?.trim() || join(homedir(), ".config"), "cosmos-mcp", "config.json");
  try {
    const saved = JSON.parse(readFileSync(config, "utf8"));
    return {
      authorization: typeof saved?.authorization === "string" ? saved.authorization : undefined,
      cookie: typeof saved?.cookie === "string" ? saved.cookie : undefined,
    };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw new Error("Cannot read the local Cosmos credential. Run cosmos-mcp login in your terminal.");
  }
}
