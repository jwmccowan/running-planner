import { cimd } from "@better-auth/cimd";
import { fetchClientMetadataResource } from "@better-auth/cimd/node";
import { mcp } from "@better-auth/mcp";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { jwt, oAuthProxy } from "better-auth/plugins";
import { getDb } from "./db";
import {
  account,
  jwks,
  oauthAccessToken,
  oauthClient,
  oauthClientAssertion,
  oauthClientResource,
  oauthConsent,
  oauthRefreshToken,
  oauthResource,
  session,
  user,
  verification,
} from "./db/schema";
import { assertServerEnv } from "./env";
import { isAllowedRedirect } from "./oauth-redirects";

assertServerEnv();

const isPreview = process.env.VERCEL_ENV === "preview";
const oAuthProxySecret = process.env.OAUTH_PROXY_SECRET;

// MCP access tokens are issued by and for one fixed URL. Previews have no BETTER_AUTH_URL,
// so they use the branch URL, and Claude must connect through that host.
const mcpOrigin = process.env.BETTER_AUTH_URL ?? `https://${process.env.VERCEL_BRANCH_URL}`;
export const mcpIssuer = `${mcpOrigin}/api/auth`;
export const mcpResource = `${mcpOrigin}/mcp`;

export const auth = betterAuth({
  // Previews have per-deployment URLs, so accept only this deployment's own hosts.
  // Everywhere else BETTER_AUTH_URL is used.
  ...(isPreview && {
    baseURL: {
      allowedHosts: [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL].filter(
        (host): host is string => !!host
      ),
      protocol: "https" as const,
    },
  }),
  database: drizzleAdapter(getDb(), {
    provider: "pg",
    schema: {
      user,
      session,
      account,
      verification,
      jwks,
      oauthClient,
      oauthResource,
      oauthClientResource,
      oauthRefreshToken,
      oauthAccessToken,
      oauthConsent,
      oauthClientAssertion,
    },
  }),
  // The jwt plugin's own /token route would sign session JWTs with the access-token key
  disabledPaths: ["/token"],
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    },
  },
  plugins: [
    jwt({ disableSettingJwtHeader: true }),
    // Lets Claude connect to /mcp as the signed-in user
    mcp({
      loginPage: "/sign-in",
      consentPage: "/consent",
      resource: mcpResource,
      // Fallback for clients without a client ID metadata document. Registering only creates a client;
      // it gets no access until a user signs in and allows it.
      allowDynamicClientRegistration: true,
      allowUnauthenticatedClientRegistration: true,
      clientRegistrationDefaultApplicationType: "infer",
      // Only to the app's own registered address (defaultResult), and only if it's a known app's (lib/oauth-redirects.ts)
      validateRedirectUri: (uri, _registeredUris, defaultResult) => defaultResult && isAllowedRedirect(uri),
    }),
    cimd({ fetchClientMetadataResource, metadataProfile: "mcp-2026-07-28" }),
    // Previews sign in through production's Google callback (Google only allows fixed redirect URLs)
    ...(oAuthProxySecret
      ? [
          oAuthProxy({
            productionURL: `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`,
            secret: oAuthProxySecret,
          }),
        ]
      : []),
    // Must stay last so it forwards cookies set by every other plugin
    nextCookies(),
  ],
});
