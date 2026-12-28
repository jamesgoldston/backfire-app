import { hashToken, randomToken } from "./crypto";
import { readPortalCookie, setPortalCookie } from "./cookies";
import { recordPortalEvent } from "./evidence";
import { syncExpiredSession } from "./expiry";
import { htmlResponse, readForm } from "./html";
import { requestHost } from "./hosts";
import { blankNotFound, clientIp } from "./http";
import {
  baitSiteKind,
  getInstitution,
  HEARTHWELL,
  institutionForHost,
  portalCookieDomain,
  type Institution,
} from "./institutions";
import {
  portalAccountHtml,
  portalAccountsHtml,
  portalActivityHtml,
  portalLoginHtml,
  portalMissingHtml,
  portalTransferHtml,
} from "./ui/portal-view";
import {
  seedMail,
  webmailComposeHtml,
  webmailInboxHtml,
  webmailLoginHtml,
  webmailMissingHtml,
} from "./ui/webmail-view";
import {
  seedTickets,
  supportHomeHtml,
  supportLoginHtml,
  supportMissingHtml,
  supportNewTicketHtml,
  supportTicketHtml,
} from "./ui/support-view";
import type { AppEnv, BaitLedger } from "./types";

const LOGIN_LIMIT = 20;
const LOGIN_WINDOW_MS = 60_000;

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
  if (meta) {
    await syncExpiredSession(env, meta);
  }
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

function institutionFromSession(institutionId: string, host: string): Institution {
  return getInstitution(institutionId) ?? institutionForHost(host) ?? HEARTHWELL;
}

function loginPageForSite(site: "portal" | "mail" | "help" | null, institution: Institution, error?: string, username = ""): string {
  if (site === "mail") {
    return webmailLoginHtml(institution, error, username);
  }
  if (site === "help") {
    return supportLoginHtml(institution, error, username);
  }
  return portalLoginHtml(institution, error, username);
}

async function handleMail(
  request: Request,
  env: AppEnv,
  sessionId: string,
  institution: Institution,
  ledger: BaitLedger,
  signedIn: boolean,
): Promise<Response> {
  const url = new URL(request.url);
  const session = baitSession(env, sessionId);
  const messages = seedMail(institution, ledger, Date.now());

  if (url.pathname === "/login" && request.method === "POST") {
    const form = await readForm(request);
    const username = (form.get("username") ?? "").trim();
    const password = form.get("password") ?? "";
    if (!username || !password) {
      return htmlResponse(webmailLoginHtml(institution, "Enter the username and password."), 400);
    }
    if (!(await session.verifyBankLogin(username, password))) {
      await recordPortalEvent(env, sessionId, {
        kind: "login_failed",
        path: "/login",
        summary: "Inbox login failed",
      });
      return htmlResponse(webmailLoginHtml(institution, "That username or password does not match this session."), 401);
    }
    await session.setPortalSignedIn(true);
    await recordPortalEvent(env, sessionId, {
      kind: "login",
      path: "/login",
      summary: "Inbox login",
    });
    return redirect("/");
  }

  if (url.pathname === "/logout" && request.method === "POST") {
    await session.setPortalSignedIn(false);
    await recordPortalEvent(env, sessionId, {
      kind: "logout",
      path: "/logout",
      summary: "Inbox logout",
    });
    return redirect("/");
  }

  if (!signedIn) {
    if (url.pathname === "/" || url.pathname === "/login") {
      await recordPortalEvent(env, sessionId, {
        kind: "page_view",
        path: url.pathname,
        summary: "Viewed inbox sign-in",
      });
      return htmlResponse(webmailLoginHtml(institution));
    }
    return redirect("/");
  }

  if (url.pathname === "/" || url.pathname === "/inbox") {
    await recordPortalEvent(env, sessionId, {
      kind: "page_view",
      path: url.pathname,
      summary: "Viewed member inbox",
    });
    return htmlResponse(webmailInboxHtml(institution, ledger, messages));
  }

  const messageMatch = url.pathname.match(/^\/messages\/([^/]+)$/);
  if (messageMatch && request.method === "GET") {
    const messageId = decodeURIComponent(messageMatch[1] ?? "");
    const message = messages.find((item) => item.id === messageId);
    if (!message) {
      return htmlResponse(webmailMissingHtml(institution, ledger), 404);
    }
    await recordPortalEvent(env, sessionId, {
      kind: "page_view",
      path: url.pathname,
      summary: `Viewed inbox message ${message.subject}`,
    });
    return htmlResponse(webmailInboxHtml(institution, ledger, messages, message.id));
  }

  if (url.pathname === "/compose" && request.method === "GET") {
    await recordPortalEvent(env, sessionId, {
      kind: "page_view",
      path: "/compose",
      summary: "Viewed inbox compose",
    });
    return htmlResponse(webmailComposeHtml(institution, ledger));
  }

  if (url.pathname === "/compose" && request.method === "POST") {
    const form = await readForm(request);
    const to = (form.get("to") ?? "").trim();
    const subject = (form.get("subject") ?? "").trim();
    const body = (form.get("body") ?? "").trim();
    await recordPortalEvent(env, sessionId, {
      kind: "page_view",
      path: "/compose",
      summary: `Inbox send to ${to || "recipient"} stayed in session`,
    });
    return htmlResponse(
      webmailComposeHtml(
        institution,
        ledger,
        `${institution.shortName} could not send this message. Nothing left the bait session.`,
        { to, subject, body },
      ),
    );
  }

  return htmlResponse(webmailMissingHtml(institution, ledger), 404);
}

async function handleSupport(
  request: Request,
  env: AppEnv,
  sessionId: string,
  institution: Institution,
  ledger: BaitLedger,
  signedIn: boolean,
): Promise<Response> {
  const url = new URL(request.url);
  const session = baitSession(env, sessionId);
  const tickets = seedTickets(institution, ledger, Date.now());

  if (url.pathname === "/login" && request.method === "POST") {
    const form = await readForm(request);
    const username = (form.get("username") ?? "").trim();
    const password = form.get("password") ?? "";
    if (!username || !password) {
      return htmlResponse(supportLoginHtml(institution, "Enter the username and password."), 400);
    }
    if (!(await session.verifyBankLogin(username, password))) {
      await recordPortalEvent(env, sessionId, {
        kind: "login_failed",
        path: "/login",
        summary: "Support desk login failed",
      });
      return htmlResponse(
        supportLoginHtml(institution, "That username or password does not match this session."),
        401,
      );
    }
    await session.setPortalSignedIn(true);
    await recordPortalEvent(env, sessionId, {
      kind: "login",
      path: "/login",
      summary: "Support desk login",
    });
    return redirect("/");
  }

  if (url.pathname === "/logout" && request.method === "POST") {
    await session.setPortalSignedIn(false);
    await recordPortalEvent(env, sessionId, {
      kind: "logout",
      path: "/logout",
      summary: "Support desk logout",
    });
    return redirect("/");
  }

  if (!signedIn) {
    if (url.pathname === "/" || url.pathname === "/login") {
      await recordPortalEvent(env, sessionId, {
        kind: "page_view",
        path: url.pathname,
        summary: "Viewed support desk sign-in",
      });
      return htmlResponse(supportLoginHtml(institution));
    }
    return redirect("/");
  }

  if (url.pathname === "/") {
    await recordPortalEvent(env, sessionId, {
      kind: "page_view",
      path: "/",
      summary: "Viewed support tickets",
    });
    return htmlResponse(supportHomeHtml(institution, ledger, tickets));
  }

  if (url.pathname === "/tickets/new" && request.method === "GET") {
    await recordPortalEvent(env, sessionId, {
      kind: "page_view",
      path: "/tickets/new",
      summary: "Viewed new support ticket",
    });
    return htmlResponse(supportNewTicketHtml(institution, ledger));
  }

  if (url.pathname === "/tickets/new" && request.method === "POST") {
    const form = await readForm(request);
    const subject = (form.get("subject") ?? "").trim();
    const body = (form.get("body") ?? "").trim();
    await recordPortalEvent(env, sessionId, {
      kind: "page_view",
      path: "/tickets/new",
      summary: `Support ticket stayed in session: ${subject || "untitled"}`,
    });
    return htmlResponse(
      supportNewTicketHtml(
        institution,
        ledger,
        `${institution.shortName} kept this ticket in the bait session. No outside desk was contacted.`,
        { subject, body },
      ),
    );
  }

  const ticketMatch = url.pathname.match(/^\/tickets\/([^/]+)$/);
  if (ticketMatch && request.method === "GET") {
    const ticketId = decodeURIComponent(ticketMatch[1] ?? "");
    const ticket = tickets.find((item) => item.id === ticketId);
    if (!ticket) {
      return htmlResponse(supportMissingHtml(institution, ledger), 404);
    }
    await recordPortalEvent(env, sessionId, {
      kind: "page_view",
      path: url.pathname,
      summary: `Viewed support ticket ${ticket.id}`,
    });
    return htmlResponse(supportTicketHtml(institution, ledger, ticket));
  }

  return htmlResponse(supportMissingHtml(institution, ledger), 404);
}

async function handleInstitutionPortal(
  request: Request,
  env: AppEnv,
  sessionId: string,
  institution: Institution,
  ledger: BaitLedger,
  signedIn: boolean,
): Promise<Response> {
  const url = new URL(request.url);
  const session = baitSession(env, sessionId);

  if (url.pathname === "/login" && request.method === "POST") {
    const form = await readForm(request);
    const username = (form.get("username") ?? "").trim();
    const password = form.get("password") ?? "";
    if (!username || !password) {
      return htmlResponse(portalLoginHtml(institution, "Enter the username and password."), 400);
    }
    if (!(await session.verifyBankLogin(username, password))) {
      await recordPortalEvent(env, sessionId, {
        kind: "login_failed",
        path: "/login",
        summary: "Portal login failed",
      });
      return htmlResponse(
        portalLoginHtml(institution, "That username or password does not match this session."),
        401,
      );
    }
    await session.setPortalSignedIn(true);
    await recordPortalEvent(env, sessionId, {
      kind: "login",
      path: "/login",
      summary: "Portal login",
    });
    return redirect("/accounts");
  }

  if (url.pathname === "/logout" && request.method === "POST") {
    await session.setPortalSignedIn(false);
    await recordPortalEvent(env, sessionId, {
      kind: "logout",
      path: "/logout",
      summary: "Portal logout",
    });
    return redirect("/");
  }

  if (!signedIn) {
    if (url.pathname === "/" || url.pathname === "/login") {
      await recordPortalEvent(env, sessionId, {
        kind: "page_view",
        path: url.pathname,
        summary: "Viewed portal sign-in",
      });
      return htmlResponse(portalLoginHtml(institution));
    }
    return redirect("/");
  }

  if (url.pathname === "/" || url.pathname === "/accounts") {
    await recordPortalEvent(env, sessionId, {
      kind: "page_view",
      path: url.pathname,
      summary: "Viewed accounts",
    });
    return htmlResponse(portalAccountsHtml(institution, ledger));
  }

  if (url.pathname === "/activity") {
    await recordPortalEvent(env, sessionId, {
      kind: "page_view",
      path: "/activity",
      summary: "Viewed activity",
    });
    return htmlResponse(portalActivityHtml(institution, ledger));
  }

  const accountMatch = url.pathname.match(/^\/accounts\/([^/]+)$/);
  if (accountMatch && request.method === "GET") {
    const accountId = decodeURIComponent(accountMatch[1] ?? "");
    const account = ledger.accounts.find((item) => item.accountId === accountId);
    if (!account) {
      return htmlResponse(portalMissingHtml(institution), 404);
    }
    await recordPortalEvent(env, sessionId, {
      kind: "page_view",
      path: url.pathname,
      summary: `Viewed account ${account.nickname}`,
    });
    return htmlResponse(portalAccountHtml(institution, ledger, account));
  }

  if (url.pathname === "/transfer" && request.method === "GET") {
    await recordPortalEvent(env, sessionId, {
      kind: "page_view",
      path: "/transfer",
      summary: "Viewed transfer screen",
    });
    return htmlResponse(portalTransferHtml(institution, ledger));
  }

  if (url.pathname === "/transfer" && request.method === "POST") {
    const form = await readForm(request);
    const accountId = (form.get("accountId") ?? "").trim();
    const amount = (form.get("amount") ?? "").trim();
    const recipient = (form.get("recipient") ?? "").trim() || "outside recipient";
    await session.recordFailedTransfer(accountId, `Transfer to ${recipient} could not be completed`);
    await recordPortalEvent(env, sessionId, {
      kind: "transfer_failed",
      path: "/transfer",
      summary: `Failed transfer to ${recipient}`,
    });
    return htmlResponse(
      portalTransferHtml(
        institution,
        ledger,
        `${institution.shortName} could not send this transfer. No money left the account. Try again later or call ${institution.memberNoun} services.`,
        { accountId, amount, recipient },
      ),
    );
  }

  return htmlResponse(portalMissingHtml(institution), 404);
}

async function completeBankLogin(
  request: Request,
  env: AppEnv,
  host: string,
  sessionId: string,
  expiresAt: number,
  redirectTo: string,
): Promise<Response> {
  const portalToken = randomToken();
  const session = baitSession(env, sessionId);
  await session.setPortalTokenHash(await hashToken(portalToken));
  await session.setPortalSignedIn(true);
  const maxAge = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
  return new Response(null, {
    status: 303,
    headers: {
      location: redirectTo,
      "set-cookie": setPortalCookie(request, portalToken, maxAge, portalCookieDomain(host)),
      "cache-control": "no-store",
      "x-robots-tag": "noindex",
    },
  });
}

export async function handlePortal(request: Request, env: AppEnv): Promise<Response> {
  const url = new URL(request.url);
  const host = requestHost(request);

  if (url.searchParams.has("token") || url.searchParams.has("password")) {
    return blankNotFound();
  }

  const hostInstitution = institutionForHost(host);
  if (!hostInstitution) {
    return blankNotFound();
  }

  const mapped = await activeHostnameSession(env, host);
  const institution = mapped
    ? institutionFromSession(mapped.meta.institutionId, host)
    : hostInstitution;
  const site = baitSiteKind(host);

  if (url.pathname === "/login" && request.method === "POST") {
    const allowed = await directory(env).consumeRateLimit(
      `portal-login:${clientIp(request)}:${host}`,
      LOGIN_LIMIT,
      LOGIN_WINDOW_MS,
    );
    if (!allowed) {
      return new Response(null, {
        status: 429,
        headers: { "cache-control": "no-store", "x-robots-tag": "noindex" },
      });
    }
    const form = await readForm(request);
    const username = (form.get("username") ?? "").trim();
    const password = form.get("password") ?? "";
    if (!username || !password) {
      return htmlResponse(loginPageForSite(site, institution, "Enter the username and password.", username), 400);
    }
    const session = mapped ? baitSession(env, mapped.record.sessionId) : null;
    if (!mapped || !session || !(await session.verifyBankLogin(username, password))) {
      if (mapped) {
        await recordPortalEvent(env, mapped.record.sessionId, {
          kind: "login_failed",
          path: "/login",
          summary: "Portal login failed",
        });
      }
      return htmlResponse(
        loginPageForSite(site, institution, "That username or password does not match this session.", username),
        401,
      );
    }
    await recordPortalEvent(env, mapped.record.sessionId, {
      kind: "login",
      path: "/login",
      summary: "Portal login",
    });
    return completeBankLogin(
      request,
      env,
      host,
      mapped.record.sessionId,
      mapped.meta.expiresAt,
      site === "portal" || !site ? "/accounts" : "/",
    );
  }

  if (!mapped) {
    if (url.pathname === "/" || url.pathname === "/login") {
      return htmlResponse(loginPageForSite(site, institution));
    }
    return redirect("/");
  }

  const session = baitSession(env, mapped.record.sessionId);
  const ledger = await session.getLedger();
  if (!ledger) {
    return blankNotFound();
  }

  const cookie = readPortalCookie(request);
  const validCookie = cookie ? await session.validatePortalToken(cookie) : null;
  const signedIn = Boolean(validCookie) && (await session.isPortalSignedIn());

  if (!signedIn) {
    if (url.pathname === "/" || url.pathname === "/login") {
      await recordPortalEvent(env, mapped.record.sessionId, {
        kind: "page_view",
        path: url.pathname,
        summary: site === "mail" ? "Viewed inbox sign-in" : site === "help" ? "Viewed support desk sign-in" : "Viewed portal sign-in",
      });
      return htmlResponse(loginPageForSite(site, institution));
    }
    return redirect("/");
  }

  if (site === "mail") {
    return handleMail(request, env, mapped.record.sessionId, institution, ledger, true);
  }
  if (site === "help") {
    return handleSupport(request, env, mapped.record.sessionId, institution, ledger, true);
  }
  return handleInstitutionPortal(request, env, mapped.record.sessionId, institution, ledger, true);
}
