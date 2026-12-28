const DASHBOARD_HOSTS = new Set(["backfire.app", "www.backfire.app", "localhost", "127.0.0.1"]);

const PORTAL_HOSTS = new Set([
  "hearthwellcu.com",
  "www.hearthwellcu.com",
  "online.hearthwellcu.com",
]);

export function requestHost(request: Request): string {
  return new URL(request.url).hostname.toLowerCase();
}

export function isPortalHost(host: string): boolean {
  return PORTAL_HOSTS.has(host);
}

export function isDashboardHost(host: string): boolean {
  return DASHBOARD_HOSTS.has(host) || host.endsWith(".workers.dev");
}
