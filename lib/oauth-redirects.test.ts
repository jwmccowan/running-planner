import { describe, expect, it } from "vitest";
import { clientDomain, isAllowedRedirect, redirectPlace } from "./oauth-redirects";

describe("isAllowedRedirect", () => {
  it("allows Claude's own hosts over https", () => {
    expect(isAllowedRedirect("https://claude.ai/api/mcp/auth_callback")).toBe(true);
    expect(isAllowedRedirect("https://claude.com/api/mcp/auth_callback")).toBe(true);
  });

  it("allows loopback, for Claude Code on the user's machine", () => {
    expect(isAllowedRedirect("http://127.0.0.1:43123/callback")).toBe(true);
    expect(isAllowedRedirect("http://localhost:3118/callback")).toBe(true);
    expect(isAllowedRedirect("http://[::1]:3118/callback")).toBe(true);
  });

  it("refuses any other site, including ones that only look like Claude's", () => {
    for (const uri of [
      "https://evil.example/callback",
      "https://claude.ai.evil.example/callback",
      "https://evil-claude.ai/callback",
      "https://mcp.claude.ai/callback",
      "http://claude.ai/api/mcp/auth_callback",
      "https://127.0.0.1/callback",
      "javascript:alert(1)",
      "not a url",
    ]) {
      expect(isAllowedRedirect(uri)).toBe(false);
    }
  });
});

describe("redirectPlace", () => {
  it("names the site, or an app on this computer for loopback", () => {
    expect(redirectPlace("https://claude.ai/api/mcp/auth_callback")).toBe("claude.ai");
    expect(redirectPlace("http://127.0.0.1:43123/callback")).toBe("an app on this computer");
  });
});

describe("clientDomain", () => {
  it("is the host of a client ID metadata document, and nothing for an app registered on the fly", () => {
    expect(clientDomain("https://claude.ai/oauth/mcp-oauth-client-metadata")).toBe("claude.ai");
    expect(clientDomain("aBcD1234randomId")).toBeNull();
    expect(clientDomain("http://example.com/metadata")).toBeNull();
  });
});
