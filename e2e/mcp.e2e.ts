import { createHash, randomBytes, randomInt } from "node:crypto";
import type { APIRequestContext, Page } from "@playwright/test";
import { day, expect, test } from "./support/fixtures";
import { e2e } from "./support/env";

// Connecting an MCP client the way Claude does: discovery, registration, sign-in and consent
// in the browser, then the code for a token, then MCP calls with the token and no cookies.

const MCP_URL = `${e2e.baseURL}/mcp`;
const ISSUER = `${e2e.baseURL}/api/auth`;
// The client's own redirect URI; the test answers it instead of a real client
const CALLBACK = "http://127.0.0.1:43123/callback";

const base64url = (bytes: Buffer) => bytes.toString("base64url");

// The OAuth endpoints limit requests from each IP (registration to 5 a minute), which retries and repeated
// runs against one server would reach, so each test's requests come from its own made-up address
test.use({
  extraHTTPHeaders: async ({}, provide) =>
    provide({ "x-forwarded-for": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}` }),
});

async function registerClient(request: APIRequestContext, callback = CALLBACK): Promise<string> {
  const response = await request.post(`${ISSUER}/oauth2/register`, {
    data: { client_name: "Test MCP client", redirect_uris: [callback], token_endpoint_auth_method: "none" },
  });
  expect(response.ok()).toBe(true);
  return (await response.json()).client_id;
}

// Opens /authorize in the signed-in browser and returns the PKCE verifier for the token request
async function startAuthorization(page: Page, clientId: string, callback = CALLBACK): Promise<string> {
  const verifier = base64url(randomBytes(32));
  const params = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: callback,
    scope: "openid offline_access",
    state: "test-state",
    code_challenge: base64url(createHash("sha256").update(verifier).digest()),
    code_challenge_method: "S256",
    resource: MCP_URL,
  });
  await page.route(`${callback}**`, (route) => route.fulfill({ body: "back in the client" }));
  await page.goto(`${ISSUER}/oauth2/authorize?${params}`);
  return verifier;
}

async function callbackParams(page: Page): Promise<URLSearchParams> {
  await page.waitForURL(`${CALLBACK}**`);
  return new URL(page.url()).searchParams;
}

async function exchangeCode(request: APIRequestContext, clientId: string, code: string, verifier: string) {
  const response = await request.post(`${ISSUER}/oauth2/token`, {
    form: {
      grant_type: "authorization_code",
      code,
      redirect_uri: CALLBACK,
      client_id: clientId,
      code_verifier: verifier,
      resource: MCP_URL,
    },
  });
  expect(response.ok()).toBe(true);
  return (await response.json()) as { access_token: string; refresh_token?: string };
}

async function connect(page: Page, request: APIRequestContext) {
  const clientId = await registerClient(request);
  const verifier = await startAuthorization(page, clientId);
  await page.getByRole("button", { name: "Allow" }).click();
  const code = (await callbackParams(page)).get("code");
  expect(code).toBeTruthy();
  return { clientId, ...(await exchangeCode(request, clientId, code!, verifier)) };
}

function refresh(request: APIRequestContext, clientId: string, refreshToken: string) {
  return request.post(`${ISSUER}/oauth2/token`, {
    form: { grant_type: "refresh_token", refresh_token: refreshToken, client_id: clientId, resource: MCP_URL },
  });
}

function postMcp(request: APIRequestContext, body: object, token?: string) {
  return request.post(MCP_URL, {
    headers: {
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": "2025-06-18",
      ...(token && { authorization: `Bearer ${token}` }),
    },
    data: { jsonrpc: "2.0", id: 1, ...body },
  });
}

async function toolText(request: APIRequestContext, token: string, name: string, args: object = {}): Promise<string> {
  const response = await postMcp(request, { method: "tools/call", params: { name, arguments: args } }, token);
  expect(response.status()).toBe(200);
  const body = await response.text();
  const json = body.startsWith("{") ? body : body.split("\n").find((line) => line.startsWith("data: "))!.slice(6);
  return JSON.parse(json).result.content[0].text;
}

test("/mcp without a token answers 401 and points at the protected resource metadata", async ({ request }) => {
  const response = await postMcp(request, { method: "tools/list" });
  expect(response.status()).toBe(401);
  expect(response.headers()["www-authenticate"]).toContain(
    `resource_metadata="${e2e.baseURL}/.well-known/oauth-protected-resource/mcp"`
  );
});

test("discovery documents point clients at this app's sign-in", async ({ request }) => {
  const resource = await (await request.get("/.well-known/oauth-protected-resource/mcp")).json();
  expect(resource).toMatchObject({ resource: MCP_URL, authorization_servers: [ISSUER] });

  const server = await (await request.get("/.well-known/oauth-authorization-server/api/auth")).json();
  expect(server).toMatchObject({
    issuer: ISSUER,
    authorization_endpoint: `${ISSUER}/oauth2/authorize`,
    token_endpoint: `${ISSUER}/oauth2/token`,
    registration_endpoint: `${ISSUER}/oauth2/register`,
    code_challenge_methods_supported: ["S256"],
    client_id_metadata_document_supported: true,
  });
});

test("after you allow a client on the consent page, its token lists only your plans and can edit them", async ({
  page,
  request,
  signIn,
  seedPlan,
}) => {
  const someoneElse = await signIn();
  await seedPlan(someoneElse, { name: "Someone else's plan" });
  const me = await signIn();
  await seedPlan(me, { name: "My spring build", startDate: "2026-12-07", weekCount: 8 });

  const clientId = await registerClient(request);
  const verifier = await startAuthorization(page, clientId);
  await expect(page).toHaveURL(/\/consent\?/);
  await expect(page.getByRole("heading", { name: "Allow access to your plans?" })).toBeVisible();
  await expect(page.getByText("Test MCP client wants to:")).toBeVisible();
  await expect(page.locator("[data-consent-access]")).toContainText("Add, change, move and delete activities");
  await expect(page.locator("[data-consent-from]")).toHaveText(
    "The app chose this name itself. Allowing sends you back to an app on this computer."
  );
  await expect(page.getByText(`Signed in as ${me.email}`)).toBeVisible();
  await page.getByRole("button", { name: "Allow" }).click();

  const params = await callbackParams(page);
  expect(params.get("state")).toBe("test-state");
  const { access_token } = await exchangeCode(request, clientId, params.get("code")!, verifier);
  const text = await toolText(request, access_token, "list_plans");
  expect(text).toContain("My spring build");
  expect(text).toContain("2026-12-07 to 2027-01-31, 8 weeks");
  expect(text).not.toContain("Someone else's plan");

  // Through the production build, whose minifier once garbled this text
  const planId = text.match(/My spring build \(id: ([^)]+)\)/)![1];
  const plan = await toolText(request, access_token, "get_plan", { planId, to: "2026-12-13" });
  expect(plan).toContain(
    "acute distance should be within 0.8–1.3× chronic distance (the average of the previous 4 weeks); above 1.3× a week is a big step"
  );
  expect(plan).toContain("Week 1 (2026-12-07 to 2026-12-13):");

  const added = await toolText(request, access_token, "add_activity", {
    planId,
    date: "2026-12-08",
    type: "easy",
    distance: 6,
  });
  expect(added).toMatch(/^Added Easy run \(id: [^)]+\) on 2026-12-08\./);
  expect(added).toContain("- Distance: 6 km.");

  // Saved, so the app shows it
  await page.goto(`/plans/${planId}`);
  await expect(day(page, "2026-12-08").locator("[draggable=true]")).toContainText("Easy");
});

test("a token with a bad signature is rejected", async ({ page, request, signIn }) => {
  await signIn();
  const { access_token: token } = await connect(page, request);
  const [header, payload, signature] = token.split(".");
  const tampered = `${header}.${payload}.${signature.slice(0, -4)}AAAA`;
  expect((await postMcp(request, { method: "tools/list" }, tampered)).status()).toBe(401);
});

test("cancelling on the consent page sends the client access_denied and no code", async ({ page, request, signIn }) => {
  await signIn();
  const clientId = await registerClient(request);
  await startAuthorization(page, clientId);
  await page.getByRole("button", { name: "Cancel" }).click();
  const params = await callbackParams(page);
  expect(params.get("error")).toBe("access_denied");
  expect(params.get("code")).toBeNull();
});

test("signed-out users are sent to sign in before the consent page", async ({ page, request }) => {
  const clientId = await registerClient(request);
  await startAuthorization(page, clientId);
  await expect(page).toHaveURL(/\/sign-in\?/);
  await expect(page.getByRole("button", { name: "Sign in with Google" })).toBeVisible();
});

test("a client that would send you back to a site other than Claude's never reaches the consent page", async ({
  page,
  request,
  signIn,
}) => {
  await signIn();
  const elsewhere = "https://evil.example/callback";
  const clientId = await registerClient(request, elsewhere);
  await startAuthorization(page, clientId, elsewhere);
  await expect(page).toHaveURL(/error=invalid_redirect/);
  await expect(page.getByRole("button", { name: "Allow" })).toHaveCount(0);
});

test("no page can be shown inside another site's frame", async ({ request }) => {
  for (const path of ["/sign-in", "/consent", "/.well-known/oauth-authorization-server/api/auth"]) {
    const response = await request.get(`${e2e.baseURL}${path}`, { maxRedirects: 0 });
    expect(response.headers()["content-security-policy"]).toBe("frame-ancestors 'none'");
    expect(response.headers()["x-frame-options"]).toBe("DENY");
  }
});

test("only Vercel Cron can run the cleanup of apps nobody allowed", async ({ request }) => {
  const url = `${e2e.baseURL}/api/cron/remove-unused-apps`;
  expect((await request.get(url)).status()).toBe(401);
  expect((await request.get(url, { headers: { authorization: "Bearer guessed" } })).status()).toBe(401);
});

test("the consent page without a valid signed request says the link has expired", async ({ page, signIn }) => {
  await signIn();
  await page.goto("/consent?client_id=made-up&sig=forged");
  await expect(page.getByRole("heading", { name: "This link has expired" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Allow" })).toHaveCount(0);
});

test("the account page lists connected apps, and Disconnect cuts the app off straight away", async ({
  page,
  request,
  signIn,
}) => {
  await signIn();
  await page.goto("/account");
  await expect(page.getByText("No apps can use your plans")).toBeVisible();

  const { clientId, access_token, refresh_token } = await connect(page, request);
  expect(refresh_token).toBeTruthy();
  expect((await postMcp(request, { method: "tools/list" }, access_token)).status()).toBe(200);

  await page.goto("/account");
  const apps = page.getByRole("region", { name: "Connected apps" });
  await expect(apps.getByText("Test MCP client")).toBeVisible();
  await expect(apps.getByText(/^Connected \w{3} \d{1,2}, \d{4}, \d{1,2}:\d{2}\s[AP]M · last used just now$/)).toBeVisible();
  await apps.getByRole("button", { name: "Disconnect Test MCP client" }).click();
  await expect(page.getByText("No apps can use your plans")).toBeVisible();

  // The access token hasn't expired, but /mcp refuses it and asks the client to sign in again
  const response = await postMcp(request, { method: "tools/list" }, access_token);
  expect(response.status()).toBe(401);
  expect(response.headers()["www-authenticate"]).toContain('error="invalid_token"');
  expect((await refresh(request, clientId, refresh_token!)).ok()).toBe(false);
});
