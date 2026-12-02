import { createMcpProtectedRequestHandler } from "@better-auth/mcp";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { createDpopReplayStore } from "better-auth/oauth2";
import { auth, mcpIssuer, mcpResource } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { createMcpServer } from "@/lib/mcp/server";

// Without a valid access token, this answers 401 with a pointer to the protected
// resource metadata, which is how Claude finds out how to sign in. It's what
// requireMcpAuth does, with the issuer and audience given explicitly: requireMcpAuth
// can't work out the base URL on previews, where it's resolved per request.
export async function POST(request: Request): Promise<Response> {
  const { internalAdapter } = await auth.$context;
  return createMcpProtectedRequestHandler(
    {
      issuer: mcpIssuer,
      audience: mcpResource,
      jwksUrl: `${mcpIssuer}/jwks`,
      jwtVerifyOptions: { requiredClaims: ["azp"] },
      dpop: { replayStore: createDpopReplayStore(internalAdapter) },
    },
    (request, claims) => {
      if (!claims.sub) return new Response(null, { status: 401 });
      const userId = claims.sub;
      return createMcpHandler(() => createMcpServer(getDb(), userId)).fetch(request);
    }
  )(request);
}
