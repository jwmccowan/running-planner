// Where an app may send someone back after they allow it access to their plans. Anyone can register an app, so
// this list is what stops one sending that access to a site of its own (#113). Adding an app here lets it ask for
// access, so it goes through review like any other change.

// Sites, over https only: each is the app's own, so any address on it reaches that app
export const ALLOWED_REDIRECT_HOSTS: readonly string[] = [
  "claude.ai", // Claude on the web, desktop and phone
  "claude.com",
  "chatgpt.com", // ChatGPT connectors
  "vscode.dev", // VS Code
  "insiders.vscode.dev",
];

// Desktop apps that are sent back through a link of their own (a custom URL scheme). Like loopback, the code is
// delivered to the user's own machine, so they're listed exactly
export const ALLOWED_APP_REDIRECTS: readonly string[] = [
  "cursor://anysphere.cursor-mcp/oauth/callback", // Cursor (newer versions use loopback)
];

// A loopback redirect delivers the code to the user's own machine (Claude Code and other command-line and desktop
// apps), where no website can receive it
const LOOPBACK_HOSTS: readonly string[] = ["127.0.0.1", "localhost", "[::1]"];

function parse(uri: string): URL | null {
  try {
    return new URL(uri);
  } catch {
    return null;
  }
}

function isOnThisComputer(url: URL): boolean {
  if (url.protocol === "http:") return LOOPBACK_HOSTS.includes(url.hostname);
  return ALLOWED_APP_REDIRECTS.includes(url.href);
}

export function isAllowedRedirect(uri: string): boolean {
  const url = parse(uri);
  if (!url || url.username || url.password) return false;
  if (url.protocol === "https:") return ALLOWED_REDIRECT_HOSTS.includes(url.hostname);
  return isOnThisComputer(url);
}

// Where Allow sends someone, in words for the consent page: the site's host, or "an app on this computer"
export function redirectPlace(uri: string): string {
  const url = parse(uri);
  if (!url) return uri;
  return isOnThisComputer(url) ? "an app on this computer" : url.hostname;
}
