import { DASHBOARD_COOKIE, PORTAL_COOKIE, SESSION_TTL_MS } from "./http";

export function parseCookies(request: Request): Map<string, string> {
  const header = request.headers.get("cookie") ?? "";
  const cookies = new Map<string, string>();
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    if (!trimmed) {
      continue;
    }
    const eq = trimmed.indexOf("=");
    if (eq <= 0) {
      continue;
    }
    const name = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    cookies.set(name, decodeURIComponent(value));
  }
  return cookies;
}

function cookieSecure(request: Request): boolean {
  return new URL(request.url).protocol === "https:";
}

function dashboardDomain(request: Request): string | undefined {
  const host = new URL(request.url).hostname.toLowerCase();
  if (host === "backfire.app" || host === "www.backfire.app") {
    return "backfire.app";
  }
  return undefined;
}

function serializeCookie(
  name: string,
  value: string,
  request: Request,
  options: { maxAge: number; domain?: string },
): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${options.maxAge}`,
  ];
  if (cookieSecure(request)) {
    parts.push("Secure");
  }
  if (options.domain) {
    parts.push(`Domain=${options.domain}`);
  }
  return parts.join("; ");
}

export function dashboardCookieValue(userId: string, token: string): string {
  return `${userId}.${token}`;
}

export function parseDashboardCookie(value: string | undefined): { userId: string; token: string } | null {
  if (!value) {
    return null;
  }
  const split = value.indexOf(".");
  if (split <= 0 || split === value.length - 1) {
    return null;
  }
  return {
    userId: value.slice(0, split),
    token: value.slice(split + 1),
  };
}

export function setDashboardCookie(request: Request, userId: string, token: string): string {
  return serializeCookie(DASHBOARD_COOKIE, dashboardCookieValue(userId, token), request, {
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
    domain: dashboardDomain(request),
  });
}

export function clearDashboardCookie(request: Request): string {
  return serializeCookie(DASHBOARD_COOKIE, "", request, {
    maxAge: 0,
    domain: dashboardDomain(request),
  });
}

export function setPortalCookie(
  request: Request,
  token: string,
  maxAgeSeconds: number,
  domain?: string,
): string {
  return serializeCookie(PORTAL_COOKIE, token, request, {
    maxAge: Math.max(0, maxAgeSeconds),
    domain,
  });
}

export function readDashboardCookie(request: Request): { userId: string; token: string } | null {
  return parseDashboardCookie(parseCookies(request).get(DASHBOARD_COOKIE));
}

export function readPortalCookie(request: Request): string | null {
  return parseCookies(request).get(PORTAL_COOKIE) ?? null;
}
