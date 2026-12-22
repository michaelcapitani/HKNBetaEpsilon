import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { McpRequestContext } from "./context";
import { registerMcpPrompts } from "./prompts";
import { registerMcpResources } from "./resources";
import { registerChapterTools } from "./tools/chapter";
import { registerEventTools } from "./tools/events";
import { registerMemberTools } from "./tools/members";
import { registerProfileTools } from "./tools/profile";
import { registerProgressTools } from "./tools/progress";

export function createHknMcpServer(ctx: McpRequestContext): McpServer {
  const server = new McpServer({
    name: "ieee-hkn-beta-epsilon",
    version: "1.0.0",
  });

  registerProfileTools(server, ctx);
  registerEventTools(server, ctx);
  registerProgressTools(server, ctx);
  registerMemberTools(server, ctx);
  registerChapterTools(server, ctx);
  registerMcpResources(server, ctx);
  registerMcpPrompts(server, ctx);

  return server;
}
