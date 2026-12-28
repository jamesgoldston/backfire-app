import { hashToken, randomToken } from "./crypto";
import { readPortalCookie, setPortalCookie } from "./cookies";
import { recordPortalEvent } from "./evidence";
import { htmlResponse, readForm } from "./html";
import { requestHost } from "./hosts";
import { blankNotFound, clientIp } from "./http";
import {
  portalAccountHtml,
  portalAccountsHtml,
  portalLoginHtml,
  portalMissingHtml,
  portalTransferHtml,
} from "./ui/portal-view";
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

function redirect(location: string, headers?: HeadersInit): Response {
  const out = new Headers(headers);
  out.set("location", location);
  out.set("cache-control", "no-store");
  out.set("x-robots-tag", "noindex");
  return new Response(null, { status: 303, headers: out });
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
    await recordPortalEvent(env, mapped.record.sessionId, {
      kind: "unlock",
      path: "/unlock",
      summary: "Unlock link used",
    });
    const portalToken = randomToken();
    await baitSession(env, mapped.record.sessionId).setPortalTokenHash(await hashToken(portalToken));
    await baitSession(env, mapped.record.sessionId).setPortalSignedIn(false);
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

  const session = baitSession(env, mapped.record.sessionId);
  const signedIn = await session.isPortalSignedIn();
  const ledger = await session.getLedger();
  if (!ledger) {
    return blankNotFound();
  }

  if (url.pathname === "/login" && request.method === "POST") {
    const form = await readForm(request);
    const memberNumber = (form.get("memberNumber") ?? "").trim();
    const password = form.get("password") ?? "";
    if (!memberNumber || !password) {
      return htmlResponse(portalLoginHtml("Enter the member number and password."), 400);
    }
    if (memberNumber !== ledger.member.memberNumber) {
      await recordPortalEvent(env, mapped.record.sessionId, {
        kind: "login_failed",
        path: "/login",
        summary: "Portal login failed",
      });
      return htmlResponse(portalLoginHtml("That member number does not match this session."), 401);
    }
    await session.setPortalSignedIn(true);
    await recordPortalEvent(env, mapped.record.sessionId, {
      kind: "login",
      path: "/login",
      summary: "Portal login",
    });
    return redirect("/accounts");
  }

  if (url.pathname === "/logout" && request.method === "POST") {
    await session.setPortalSignedIn(false);
    await recordPortalEvent(env, mapped.record.sessionId, {
      kind: "logout",
      path: "/logout",
      summary: "Portal logout",
    });
    return redirect("/");
  }

  if (!signedIn) {
    if (url.pathname === "/" || url.pathname === "/login") {
      await recordPortalEvent(env, mapped.record.sessionId, {
        kind: "page_view",
        path: url.pathname,
        summary: "Viewed portal sign-in",
      });
      return htmlResponse(portalLoginHtml());
    }
    return redirect("/");
  }

  if (url.pathname === "/" || url.pathname === "/accounts") {
    await recordPortalEvent(env, mapped.record.sessionId, {
      kind: "page_view",
      path: url.pathname,
      summary: "Viewed accounts",
    });
    return htmlResponse(portalAccountsHtml(ledger));
  }

  const accountMatch = url.pathname.match(/^\/accounts\/([^/]+)$/);
  if (accountMatch && request.method === "GET") {
    const accountId = decodeURIComponent(accountMatch[1] ?? "");
    const account = ledger.accounts.find((item) => item.accountId === accountId);
    if (!account) {
      return htmlResponse(portalMissingHtml(), 404);
    }
    await recordPortalEvent(env, mapped.record.sessionId, {
      kind: "page_view",
      path: url.pathname,
      summary: `Viewed account ${account.nickname}`,
    });
    return htmlResponse(portalAccountHtml(ledger, account));
  }

  if (url.pathname === "/transfer" && request.method === "GET") {
    await recordPortalEvent(env, mapped.record.sessionId, {
      kind: "page_view",
      path: "/transfer",
      summary: "Viewed transfer screen",
    });
    return htmlResponse(portalTransferHtml(ledger));
  }

  if (url.pathname === "/transfer" && request.method === "POST") {
    const form = await readForm(request);
    const accountId = (form.get("accountId") ?? "").trim();
    const amount = (form.get("amount") ?? "").trim();
    const recipient = (form.get("recipient") ?? "").trim() || "outside recipient";
    await session.recordFailedTransfer(accountId, `Transfer to ${recipient} could not be completed`);
    await recordPortalEvent(env, mapped.record.sessionId, {
      kind: "transfer_failed",
      path: "/transfer",
      summary: `Failed transfer to ${recipient}`,
    });
    return htmlResponse(
      portalTransferHtml(
        ledger,
        "Hearthwell could not send this transfer. No money left the account. Try again later or call member services.",
        { accountId, amount, recipient },
      ),
    );
  }

  return htmlResponse(portalMissingHtml(), 404);
}
