import {
  handleAdminCreateInvite,
  handleAdminGetUser,
  handleAdminListAudit,
  handleAdminListInvites,
  handleAdminListUsers,
  handleAdminRevokeInvite,
  handleAdminSetUserStatus,
} from "./admin";
import { ensureDesignatedAdmin, handleLogin, handleLogout, handleMe, handleSignup } from "./auth";
import {
  handleDownloadEvidence,
  handleExportSession,
  handleUploadEvidence,
} from "./evidence";
import { handleHostsHelper } from "./hosts-helper";
import { isDashboardHost, isPortalHost, requestHost } from "./hosts";
import { htmlResponse } from "./html";
import { blankNotFound, jsonError } from "./http";
import {
  handleGenerateNumber,
  handleInboundSms,
  handleListNumbers,
  handleListSessionSms,
  handleSendSessionSms,
} from "./numbers";
import { handleDownloadDocument, handleGeneratePersona, handleUpdatePersona } from "./persona";
import { handlePortal } from "./portal";
import {
  handleAddNote,
  handleCreateSession,
  handleGetSession,
  handleListInstitutions,
  handleListSessions,
  handleListTools,
  handleRevokeSession,
  handleUpdateBankCredentials,
  handleUpdateLedger,
} from "./sessions";
import { dashboardHtml } from "./ui/dashboard-view";
import type { AppEnv } from "./types";

export { Directory } from "./directory";
export { UserAccount } from "./user-account";
export { BaitSession } from "./bait-session";

function matchAdminUserPath(pathname: string): { userId: string; action: string | null } | null {
  const match = pathname.match(/^\/api\/admin\/users\/([^/]+)(?:\/(disable|enable))?$/);
  if (!match) {
    return null;
  }
  return { userId: decodeURIComponent(match[1] ?? ""), action: match[2] ?? null };
}

function matchAdminInvitePath(pathname: string): { inviteId: string } | null {
  const match = pathname.match(/^\/api\/admin\/invites\/([^/]+)\/revoke$/);
  if (!match) {
    return null;
  }
  return { inviteId: decodeURIComponent(match[1] ?? "") };
}

function matchSessionPath(
  pathname: string,
): { sessionId: string; action: string | null; evidenceId: string | null; documentKind: string | null } | null {
  const evidence = pathname.match(/^\/api\/sessions\/([^/]+)\/evidence\/([^/]+)$/);
  if (evidence) {
    return {
      sessionId: decodeURIComponent(evidence[1] ?? ""),
      action: "evidence-item",
      evidenceId: decodeURIComponent(evidence[2] ?? ""),
      documentKind: null,
    };
  }
  const document = pathname.match(/^\/api\/sessions\/([^/]+)\/documents\/([^/]+)$/);
  if (document) {
    return {
      sessionId: decodeURIComponent(document[1] ?? ""),
      action: "document-item",
      evidenceId: null,
      documentKind: decodeURIComponent(document[2] ?? ""),
    };
  }
  const match = pathname.match(
    /^\/api\/sessions\/([^/]+)(?:\/(revoke|ledger|credentials|notes|evidence|export|persona|sms))?$/,
  );
  if (!match) {
    return null;
  }
  return {
    sessionId: decodeURIComponent(match[1] ?? ""),
    action: match[2] ?? null,
    evidenceId: null,
    documentKind: null,
  };
}

async function handleDashboard(request: Request, env: AppEnv): Promise<Response> {
  await ensureDesignatedAdmin(env);
  const url = new URL(request.url);
  const { pathname } = url;

  if (request.method === "GET" && pathname === "/favicon.ico") {
    return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
  }

  if (request.method === "GET" && pathname === "/") {
    return htmlResponse(dashboardHtml());
  }

  if (request.method === "GET" && pathname === "/helpers/hosts") {
    return handleHostsHelper(request, env);
  }

  if (request.method === "POST" && pathname === "/api/signup") {
    return handleSignup(request, env);
  }
  if (request.method === "POST" && pathname === "/api/login") {
    return handleLogin(request, env);
  }
  if (request.method === "POST" && pathname === "/api/logout") {
    return handleLogout(request, env);
  }
  if (request.method === "GET" && pathname === "/api/me") {
    return handleMe(request, env);
  }
  if (request.method === "GET" && pathname === "/api/institutions") {
    return handleListInstitutions(request, env);
  }
  if (request.method === "GET" && pathname === "/api/tools") {
    return handleListTools(request, env);
  }
  if (request.method === "GET" && pathname === "/api/persona/generate") {
    return handleGeneratePersona(request, env);
  }
  if (request.method === "GET" && pathname === "/api/numbers") {
    return handleListNumbers(request, env);
  }
  if (request.method === "POST" && pathname === "/api/numbers") {
    return handleGenerateNumber(request, env);
  }
  if (request.method === "POST" && pathname === "/api/provider/sms") {
    return handleInboundSms(request, env);
  }
  if (request.method === "POST" && pathname === "/api/sessions") {
    return handleCreateSession(request, env);
  }
  if (request.method === "GET" && pathname === "/api/sessions") {
    return handleListSessions(request, env);
  }

  const sessionPath = matchSessionPath(pathname);
  if (sessionPath) {
    if (request.method === "GET" && !sessionPath.action) {
      return handleGetSession(request, env, sessionPath.sessionId);
    }
    if (request.method === "POST" && sessionPath.action === "revoke") {
      return handleRevokeSession(request, env, sessionPath.sessionId);
    }
    if (request.method === "PUT" && sessionPath.action === "ledger") {
      return handleUpdateLedger(request, env, sessionPath.sessionId);
    }
    if (request.method === "POST" && sessionPath.action === "credentials") {
      return handleUpdateBankCredentials(request, env, sessionPath.sessionId);
    }
    if (request.method === "POST" && sessionPath.action === "notes") {
      return handleAddNote(request, env, sessionPath.sessionId);
    }
    if (request.method === "POST" && sessionPath.action === "evidence") {
      return handleUploadEvidence(request, env, sessionPath.sessionId);
    }
    if (request.method === "GET" && sessionPath.action === "evidence-item" && sessionPath.evidenceId) {
      return handleDownloadEvidence(request, env, sessionPath.sessionId, sessionPath.evidenceId);
    }
    if (request.method === "GET" && sessionPath.action === "export") {
      return handleExportSession(request, env, sessionPath.sessionId);
    }
    if (request.method === "PUT" && sessionPath.action === "persona") {
      return handleUpdatePersona(request, env, sessionPath.sessionId);
    }
    if (request.method === "GET" && sessionPath.action === "sms") {
      return handleListSessionSms(request, env, sessionPath.sessionId);
    }
    if (request.method === "POST" && sessionPath.action === "sms") {
      return handleSendSessionSms(request, env, sessionPath.sessionId);
    }
    if (request.method === "GET" && sessionPath.action === "document-item" && sessionPath.documentKind) {
      return handleDownloadDocument(request, env, sessionPath.sessionId, sessionPath.documentKind);
    }
  }

  if (pathname === "/api/admin/users" && request.method === "GET") {
    return handleAdminListUsers(request, env);
  }
  if (pathname === "/api/admin/invites" && request.method === "GET") {
    return handleAdminListInvites(request, env);
  }
  if (pathname === "/api/admin/invites" && request.method === "POST") {
    return handleAdminCreateInvite(request, env);
  }
  if (pathname === "/api/admin/audit" && request.method === "GET") {
    return handleAdminListAudit(request, env);
  }
  const adminInvite = matchAdminInvitePath(pathname);
  if (adminInvite && request.method === "POST") {
    return handleAdminRevokeInvite(request, env, adminInvite.inviteId);
  }
  const adminUser = matchAdminUserPath(pathname);
  if (adminUser) {
    if (request.method === "GET" && !adminUser.action) {
      return handleAdminGetUser(request, env, adminUser.userId);
    }
    if (request.method === "POST" && adminUser.action === "disable") {
      return handleAdminSetUserStatus(request, env, adminUser.userId, "disabled");
    }
    if (request.method === "POST" && adminUser.action === "enable") {
      return handleAdminSetUserStatus(request, env, adminUser.userId, "active");
    }
  }

  if (pathname.startsWith("/api/")) {
    return jsonError("Not found", 404);
  }
  return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
}

export default {
  async fetch(request: Request, env: AppEnv): Promise<Response> {
    const host = requestHost(request);
    if (isPortalHost(host)) {
      return handlePortal(request, env);
    }
    if (isDashboardHost(host)) {
      return handleDashboard(request, env);
    }
    return blankNotFound();
  },
} satisfies ExportedHandler<AppEnv>;
