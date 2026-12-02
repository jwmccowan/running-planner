import { oauthProviderAuthServerMetadata } from "@better-auth/oauth-provider";
import { auth } from "@/lib/auth";

// RFC 8414 discovery for the issuer /api/auth (the path goes after the well-known prefix)
export const GET = oauthProviderAuthServerMetadata(auth);
