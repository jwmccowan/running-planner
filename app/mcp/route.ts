import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { getDb } from "@/lib/db";
import { createMcpServer } from "@/lib/mcp/server";

// Development only until OAuth is added: every call acts as MCP_DEV_USER_ID.
export async function POST(request: Request): Promise<Response> {
  const userId = process.env.MCP_DEV_USER_ID;
  if (process.env.NODE_ENV === "production" || !userId) return new Response(null, { status: 404 });

  const server = createMcpServer(getDb(), userId);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  return transport.handleRequest(request);
}
