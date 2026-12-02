import { requireMcpAuth } from "@better-auth/mcp";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { auth, mcpResource } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { createMcpServer } from "@/lib/mcp/server";

// Without a valid access token, requireMcpAuth answers 401 with a pointer to the
// protected resource metadata, which is how Claude finds out how to sign in.
export const POST = requireMcpAuth(
  auth,
  (request, claims) => {
    if (!claims.sub) return new Response(null, { status: 401 });
    const userId = claims.sub;
    return createMcpHandler(() => createMcpServer(getDb(), userId)).fetch(request);
  },
  { resource: mcpResource }
);
