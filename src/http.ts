export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
export const DASHBOARD_COOKIE = "bf_session";
export const PORTAL_COOKIE = "bf_portal";

export function json(data: unknown, status = 200, headers?: HeadersInit): Response {
  const responseHeaders = new Headers(headers);
  responseHeaders.set("content-type", "application/json; charset=utf-8");
  responseHeaders.set("cache-control", "no-store");
  return new Response(JSON.stringify(data), { status, headers: responseHeaders });
}

export function jsonError(message: string, status: number, headers?: HeadersInit): Response {
  return json({ error: message }, status, headers);
}

export function blankNotFound(): Response {
  return new Response(null, {
    status: 404,
    headers: {
      "cache-control": "no-store",
      "x-robots-tag": "noindex",
    },
  });
}

export function clientIp(request: Request): string {
  return (
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

export async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return null;
  }
  try {
    const value: unknown = await request.json();
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return null;
    }
    return value as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function readString(body: Record<string, unknown>, key: string): string | null {
  const value = body[key];
  return typeof value === "string" ? value : null;
}

export function normalizeEmail(email: string): string | null {
  const normalized = email.trim().toLowerCase();
  if (normalized.length < 3 || normalized.length > 254) {
    return null;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return null;
  }
  return normalized;
}

export function validPassword(password: string): boolean {
  return password.length >= 10 && password.length <= 200;
}

export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) {
    return true;
  }
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

export function publicUser(profile: {
  userId: string;
  email: string;
  role: string;
  status: string;
  createdAt: number;
}): {
  userId: string;
  email: string;
  role: string;
  status: string;
  createdAt: number;
} {
  return {
    userId: profile.userId,
    email: profile.email,
    role: profile.role,
    status: profile.status,
    createdAt: profile.createdAt,
  };
}
