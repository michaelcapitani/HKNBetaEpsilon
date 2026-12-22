import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { authenticateMcpRequest } from "@/lib/mcp/auth";
import { createHknMcpServer } from "@/lib/mcp/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const BASE_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, Mcp-Session-Id, Last-Event-ID, MCP-Protocol-Version",
  "Access-Control-Expose-Headers": "Mcp-Session-Id, MCP-Protocol-Version",
};

function applyResponseHeaders(
  response: Response,
  extra?: Record<string, string>
): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(BASE_HEADERS)) {
    headers.set(key, value);
  }
  if (extra) {
    for (const [key, value] of Object.entries(extra)) {
      headers.set(key, value);
    }
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function jsonError(
  status: number,
  error: string,
  extraHeaders?: Record<string, string>
): Response {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...BASE_HEADERS,
      ...(extraHeaders ?? {}),
    },
  });
}

export async function OPTIONS(): Promise<Response> {
  return new Response(null, {
    status: 204,
    headers: BASE_HEADERS,
  });
}

export async function GET(): Promise<Response> {
  return jsonError(405, "Method Not Allowed. Use POST for stateless MCP requests.", {
    Allow: "POST, OPTIONS",
  });
}

export async function DELETE(): Promise<Response> {
  return jsonError(405, "Method Not Allowed. Stateless MCP server has no sessions.", {
    Allow: "POST, OPTIONS",
  });
}

export async function POST(request: Request): Promise<Response> {
  const auth = await authenticateMcpRequest(request);
  if (!auth.ok) {
    const extra: Record<string, string> = {};
    if (auth.status === 401) {
      extra["WWW-Authenticate"] = 'Bearer realm="IEEE-HKN Beta Epsilon MCP"';
    }
    if (auth.status === 429 && auth.retryAfterSec) {
      extra["Retry-After"] = String(auth.retryAfterSec);
    }
    return jsonError(auth.status, auth.error, extra);
  }

  const server = createHknMcpServer(auth.context);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  try {
    await server.connect(transport);
    const response = await transport.handleRequest(request);
    return applyResponseHeaders(response);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Internal MCP server error";
    return jsonError(500, message);
  } finally {
    await server.close().catch(() => undefined);
    await transport.close().catch(() => undefined);
  }
}
