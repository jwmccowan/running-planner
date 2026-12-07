// Where an app may send someone back after they allow it access to their plans. Anyone can register an app, so
// this list is what stops one sending that access to a site of its own (#113). Claude only, for now: claude.ai and
// claude.com for Claude on the web and desktop, and loopback for Claude Code on the user's own machine.
// Adding an app here lets it ask for access, so it goes through review like any other change.
export const ALLOWED_REDIRECT_HOSTS: readonly string[] = ["claude.ai", "claude.com"];

// A loopback redirect delivers the code to the user's own machine, where no website can receive it
const LOOPBACK_HOSTS: readonly string[] = ["127.0.0.1", "localhost", "[::1]"];

export function isAllowedRedirect(uri: string): boolean {
  let url: URL;
  try {
    url = new URL(uri);
  } catch {
    return false;
  }
  if (url.protocol === "https:") return ALLOWED_REDIRECT_HOSTS.includes(url.hostname);
  return url.protocol === "http:" && LOOPBACK_HOSTS.includes(url.hostname);
}

// Where Allow sends someone, in words for the consent page: the site's host, or "an app on this computer"
export function redirectPlace(uri: string): string {
  try {
    const { hostname } = new URL(uri);
    return LOOPBACK_HOSTS.includes(hostname) ? "an app on this computer" : hostname;
  } catch {
    return uri;
  }
}

// The domain an app's details come from. A client ID metadata document is fetched from its https client_id;
// an app registered on the fly has a random id and chose its own name
export function clientDomain(clientId: string): string | null {
  try {
    const url = new URL(clientId);
    return url.protocol === "https:" ? url.hostname : null;
  } catch {
    return null;
  }
}
