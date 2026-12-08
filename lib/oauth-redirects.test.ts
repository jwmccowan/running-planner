import { describe, expect, it } from "vitest";
import { isAllowedRedirect, redirectPlace } from "./oauth-redirects";

describe("isAllowedRedirect", () => {
  it("allows the known apps' own sites over https", () => {
    for (const uri of [
      "https://claude.ai/api/mcp/auth_callback",
      "https://claude.com/api/mcp/auth_callback",
      "https://chatgpt.com/connector_platform_oauth_redirect",
      "https://chatgpt.com/connector/oauth/abc123",
      "https://vscode.dev/redirect",
      "https://insiders.vscode.dev/redirect",
    ]) {
      expect(isAllowedRedirect(uri)).toBe(true);
    }
  });

  it("allows loopback, for Claude Code and other apps on the user's machine", () => {
    expect(isAllowedRedirect("http://127.0.0.1:43123/callback")).toBe(true);
    expect(isAllowedRedirect("http://localhost:3118/callback")).toBe(true);
    expect(isAllowedRedirect("http://[::1]:3118/callback")).toBe(true);
  });

  it("allows a desktop app's own link only exactly as listed", () => {
    expect(isAllowedRedirect("cursor://anysphere.cursor-mcp/oauth/callback")).toBe(true);
    expect(isAllowedRedirect("cursor://anysphere.cursor-mcp/elsewhere")).toBe(false);
    expect(isAllowedRedirect("myapp://callback")).toBe(false);
  });

  it("refuses any other site, including ones that only look like a known one", () => {
    for (const uri of [
      "https://evil.example/callback",
      "https://claude.ai.evil.example/callback",
      "https://evil-claude.ai/callback",
      "https://mcp.claude.ai/callback",
      "https://evil.vscode.dev.example/redirect",
      "https://someone@claude.ai/callback",
      "http://claude.ai/api/mcp/auth_callback",
      "http://chatgpt.com/connector_platform_oauth_redirect",
      "https://127.0.0.1/callback",
      "javascript:alert(1)",
      "not a url",
    ]) {
      expect(isAllowedRedirect(uri)).toBe(false);
    }
  });
});

describe("redirectPlace", () => {
  it("names the site, or an app on this computer", () => {
    expect(redirectPlace("https://claude.ai/api/mcp/auth_callback")).toBe("claude.ai");
    expect(redirectPlace("https://chatgpt.com/connector_platform_oauth_redirect")).toBe("chatgpt.com");
    expect(redirectPlace("http://127.0.0.1:43123/callback")).toBe("an app on this computer");
    expect(redirectPlace("cursor://anysphere.cursor-mcp/oauth/callback")).toBe("an app on this computer");
  });
});
