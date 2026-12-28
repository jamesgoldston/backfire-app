import { exports } from "cloudflare:workers";
import { DESIGNATED_ADMIN_EMAIL } from "../src/auth";

export const DASHBOARD_ORIGIN = "https://backfire.app";
export const PORTAL_ORIGIN = "https://hearthwell.backfire.app";
export const PORTAL_APEX_ORIGIN = "https://hearthwell.backfire.app";
export const PORTAL_WWW_ORIGIN = "https://www.hearthwellcu.com";
export const FUTURE_PORTAL_ORIGIN = "https://hearthwellcu.com";
export const COPPERVALE_ORIGIN = "https://coppervale.backfire.app";
export const WISPWELL_ORIGIN = "https://wispwell.backfire.app";
export const REMOVED_MAIL_HELP_ORIGINS = [
  "https://mail.hearthwell.backfire.app",
  "https://help.hearthwell.backfire.app",
  "https://mail.coppervale.backfire.app",
  "https://help.coppervale.backfire.app",
  "https://mail.wispwell.backfire.app",
  "https://help.wispwell.backfire.app",
  "https://mail.hearthwellcu.com",
  "https://help.hearthwellcu.com",
  "https://mail.coppervalecu.com",
  "https://help.coppervalecu.com",
  "https://mail.wispwellbank.com",
  "https://help.wispwellbank.com",
];
export const TEST_PASSWORD = "password-12";

let ipCounter = 1;

export function nextIp(): string {
  ipCounter += 1;
  return `203.0.113.${ipCounter}`;
}

export function cookieValue(response: Response, name: string): string | null {
  const headers =
    typeof response.headers.getSetCookie === "function"
      ? response.headers.getSetCookie()
      : [response.headers.get("set-cookie") ?? ""];
  for (const header of headers) {
    const match = header.match(new RegExp(`(?:^|,\\s*)${name}=([^;]+)`));
    if (match?.[1]) {
      return decodeURIComponent(match[1]);
    }
  }
  return null;
}

export async function workerFetch(url: string, init?: RequestInit): Promise<Response> {
  return exports.default.fetch(url, init);
}

export async function jsonRequest(
  url: string,
  options: {
    method?: string;
    cookie?: string;
    body?: unknown;
    ip?: string;
  } = {},
): Promise<Response> {
  const headers = new Headers({
    "content-type": "application/json",
    "cf-connecting-ip": options.ip ?? nextIp(),
  });
  if (options.cookie) {
    headers.set("cookie", options.cookie);
  }
  return workerFetch(url, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

async function login(email: string, password = TEST_PASSWORD, ip = nextIp()): Promise<Response> {
  return jsonRequest(`${DASHBOARD_ORIGIN}/api/login`, {
    method: "POST",
    ip,
    body: { email, password },
  });
}

export async function ensureAdmin(): Promise<{ cookie: string; userId: string }> {
  const existing = await login(DESIGNATED_ADMIN_EMAIL);
  if (existing.status === 200) {
    const data = (await existing.json()) as { user: { userId: string } };
    const token = cookieValue(existing, "bf_session");
    if (!token) {
      throw new Error("admin login did not set a dashboard cookie");
    }
    return { cookie: `bf_session=${token}`, userId: data.user.userId };
  }

  const created = await jsonRequest(`${DASHBOARD_ORIGIN}/api/signup`, {
    method: "POST",
    body: { email: DESIGNATED_ADMIN_EMAIL, password: TEST_PASSWORD },
  });
  if (created.status === 200) {
    const data = (await created.json()) as { user: { userId: string } };
    const token = cookieValue(created, "bf_session");
    if (!token) {
      throw new Error("admin signup did not set a dashboard cookie");
    }
    return { cookie: `bf_session=${token}`, userId: data.user.userId };
  }

  const retry = await login(DESIGNATED_ADMIN_EMAIL);
  if (retry.status !== 200) {
    throw new Error(`admin login failed: ${retry.status} ${await retry.text()}`);
  }
  const data = (await retry.json()) as { user: { userId: string } };
  const token = cookieValue(retry, "bf_session");
  if (!token) {
    throw new Error("admin login did not set a dashboard cookie");
  }
  return { cookie: `bf_session=${token}`, userId: data.user.userId };
}

export async function createInvite(adminCookie?: string): Promise<{ inviteId: string; code: string }> {
  const admin = adminCookie ? { cookie: adminCookie } : await ensureAdmin();
  const response = await jsonRequest(`${DASHBOARD_ORIGIN}/api/admin/invites`, {
    method: "POST",
    cookie: admin.cookie,
    body: {},
  });
  if (response.status !== 201) {
    throw new Error(`create invite failed: ${response.status} ${await response.text()}`);
  }
  const data = (await response.json()) as { invite: { inviteId: string; code: string } };
  return { inviteId: data.invite.inviteId, code: data.invite.code };
}

export async function signup(
  email: string,
  ip = nextIp(),
  inviteCode?: string,
): Promise<{ cookie: string; userId: string }> {
  const body: { email: string; password: string; inviteCode?: string } = {
    email,
    password: TEST_PASSWORD,
  };
  if (email.trim().toLowerCase() !== DESIGNATED_ADMIN_EMAIL) {
    body.inviteCode = inviteCode ?? (await createInvite()).code;
  }
  const response = await jsonRequest(`${DASHBOARD_ORIGIN}/api/signup`, {
    method: "POST",
    ip,
    body,
  });
  if (response.status !== 200) {
    throw new Error(`signup failed: ${response.status} ${await response.text()}`);
  }
  const data = (await response.json()) as { user: { userId: string } };
  const token = cookieValue(response, "bf_session");
  if (!token) {
    throw new Error("signup did not set a dashboard cookie");
  }
  return { cookie: `bf_session=${token}`, userId: data.user.userId };
}

export async function createSession(
  cookie: string,
  institutionId = "hearthwell",
): Promise<{
  sessionId: string;
  bankUsername: string;
  bankPassword: string;
  hostname: string;
}> {
  const response = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions`, {
    method: "POST",
    cookie,
    body: { institutionId },
  });
  if (response.status !== 201) {
    throw new Error(`create session failed: ${response.status} ${await response.text()}`);
  }
  return (await response.json()) as {
    sessionId: string;
    bankUsername: string;
    bankPassword: string;
    hostname: string;
    persona?: { displayName: string; memberNumber: string };
  };
}

export async function revokeSession(cookie: string, sessionId: string): Promise<void> {
  const response = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${sessionId}/revoke`, {
    method: "POST",
    cookie,
    body: {},
  });
  if (!response.ok) {
    throw new Error(`revoke failed: ${response.status} ${await response.text()}`);
  }
}

export async function signInPortal(
  username: string,
  password: string,
  origin = PORTAL_ORIGIN,
): Promise<string> {
  const response = await workerFetch(`${origin}/login`, {
    method: "POST",
    redirect: "manual",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      "cf-connecting-ip": nextIp(),
    },
    body: new URLSearchParams({ username, password }).toString(),
  });
  if (response.status !== 303) {
    throw new Error(`portal sign-in failed: ${response.status} ${await response.text()}`);
  }
  const token = cookieValue(response, "bf_portal");
  if (!token) {
    throw new Error("portal sign-in did not set a portal cookie");
  }
  return `bf_portal=${token}`;
}

export async function portalGet(path: string, cookie?: string, origin = PORTAL_ORIGIN): Promise<Response> {
  const headers = new Headers({ "cf-connecting-ip": nextIp() });
  if (cookie) {
    headers.set("cookie", cookie);
  }
  return workerFetch(`${origin}${path}`, { headers, redirect: "manual" });
}

export async function portalLogin(
  username: string,
  password: string,
  origin = PORTAL_ORIGIN,
): Promise<Response> {
  return workerFetch(`${origin}/login`, {
    method: "POST",
    redirect: "manual",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      "cf-connecting-ip": nextIp(),
    },
    body: new URLSearchParams({ username, password }).toString(),
  });
}

export async function uploadEvidence(
  cookie: string,
  sessionId: string,
  filename: string,
  bytes: Uint8Array,
  type: string,
): Promise<Response> {
  const form = new FormData();
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  form.set("file", new File([copy], filename, { type }));
  const headers = new Headers({
    cookie,
    origin: DASHBOARD_ORIGIN,
    "cf-connecting-ip": nextIp(),
  });
  return workerFetch(`${DASHBOARD_ORIGIN}/api/sessions/${sessionId}/evidence`, {
    method: "POST",
    headers,
    body: form,
  });
}

export async function expectBlank404(response: Response): Promise<void> {
  const body = await response.text();
  if (response.status !== 404) {
    throw new Error(`expected 404, got ${response.status}: ${body}`);
  }
  if (body !== "") {
    throw new Error(`expected empty 404 body, got: ${body}`);
  }
  if (response.headers.get("cache-control") !== "no-store") {
    throw new Error("expected Cache-Control: no-store");
  }
  if (response.headers.get("x-robots-tag") !== "noindex") {
    throw new Error("expected X-Robots-Tag: noindex");
  }
  if (/hearthwell|coppervale|wispwell|backfire|sign in|inbox/i.test(body)) {
    throw new Error("blank 404 leaked institution or dashboard branding");
  }
}
