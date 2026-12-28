import { hashToken, randomToken } from "./crypto";
import { readPortalCookie, setPortalCookie } from "./cookies";
import { blankNotFound, clientIp } from "./http";
import { requestHost } from "./hosts";
import type { AppEnv } from "./types";

const UNLOCK_LIMIT = 20;
const UNLOCK_WINDOW_MS = 60_000;

function directory(env: AppEnv) {
  return env.DIRECTORY.getByName("global");
}

function baitSession(env: AppEnv, sessionId: string) {
  return env.BAIT_SESSION.getByName(sessionId);
}

async function activeHostnameSession(env: AppEnv, host: string) {
  const record = await directory(env).lookupHostname(host);
  if (!record) {
    return null;
  }
  const meta = await baitSession(env, record.sessionId).getMeta();
  if (!meta || meta.status !== "active") {
    return null;
  }
  return { record, meta };
}

export async function handlePortal(request: Request, env: AppEnv): Promise<Response> {
  const url = new URL(request.url);
  const host = requestHost(request);

  if (url.pathname === "/unlock") {
    const allowed = await directory(env).consumeRateLimit(
      `unlock:${clientIp(request)}:${host}`,
      UNLOCK_LIMIT,
      UNLOCK_WINDOW_MS,
    );
    if (!allowed) {
      return new Response(null, {
        status: 429,
        headers: { "cache-control": "no-store", "x-robots-tag": "noindex" },
      });
    }
    const token = url.searchParams.get("token") ?? "";
    const mapped = await activeHostnameSession(env, host);
    if (!token || !mapped) {
      return blankNotFound();
    }
    const consumed = await baitSession(env, mapped.record.sessionId).consumeUnlockToken(token);
    if (!consumed) {
      return blankNotFound();
    }
    const portalToken = randomToken();
    await baitSession(env, mapped.record.sessionId).setPortalTokenHash(await hashToken(portalToken));
    const maxAge = Math.max(0, Math.floor((consumed.expiresAt - Date.now()) / 1000));
    return new Response(null, {
      status: 302,
      headers: {
        location: "/",
        "set-cookie": setPortalCookie(request, portalToken, maxAge),
        "cache-control": "no-store",
        "x-robots-tag": "noindex",
      },
    });
  }

  if (url.searchParams.has("token")) {
    return blankNotFound();
  }

  const mapped = await activeHostnameSession(env, host);
  const cookie = readPortalCookie(request);
  if (!mapped || !cookie) {
    return blankNotFound();
  }
  const valid = await baitSession(env, mapped.record.sessionId).validatePortalToken(cookie);
  if (!valid) {
    return blankNotFound();
  }

  // Portal UI is a later task. A valid cookie proves the gate without serving bank pages.
  return new Response(JSON.stringify({ ok: true, institutionId: valid.institutionId }), {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex",
    },
  });
}
