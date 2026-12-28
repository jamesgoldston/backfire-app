import { hashToken, randomToken } from "./crypto";
import { json, jsonError, readJson, readString, SESSION_TTL_MS, sameOrigin } from "./http";
import { getInstitution, seedHearthwellLedger } from "./institutions";
import { requireUser } from "./auth";
import type { AppEnv, BaitSessionMeta, SessionIndexEntry } from "./types";

function directory(env: AppEnv) {
  return env.DIRECTORY.getByName("global");
}

function userAccount(env: AppEnv, userId: string) {
  return env.USER_ACCOUNT.getByName(userId);
}

function baitSession(env: AppEnv, sessionId: string) {
  return env.BAIT_SESSION.getByName(sessionId);
}

function publicSession(meta: BaitSessionMeta, extra?: Record<string, unknown>) {
  return {
    sessionId: meta.sessionId,
    institutionId: meta.institutionId,
    hostname: meta.hostname,
    status: meta.status,
    createdAt: meta.createdAt,
    expiresAt: meta.expiresAt,
    ...extra,
  };
}

async function ownedSession(
  env: AppEnv,
  userId: string,
  sessionId: string,
): Promise<{ index: SessionIndexEntry; meta: BaitSessionMeta } | Response> {
  const index = await userAccount(env, userId).getSession(sessionId);
  if (!index) {
    return jsonError("Session not found", 404);
  }
  const meta = await baitSession(env, sessionId).getMeta();
  if (!meta || meta.userId !== userId) {
    return jsonError("Session not found", 404);
  }
  if (index.status === "active" && meta.status !== "active") {
    await userAccount(env, userId).setSessionStatus(sessionId, meta.status);
  }
  return { index: { ...index, status: meta.status }, meta };
}

export async function handleCreateSession(request: Request, env: AppEnv): Promise<Response> {
  if (!sameOrigin(request)) {
    return jsonError("Invalid origin", 403);
  }
  const authed = await requireUser(request, env);
  if (authed instanceof Response) {
    return authed;
  }

  const body = (await readJson(request)) ?? {};
  const institutionId = readString(body, "institutionId") ?? "hearthwell";
  const institution = getInstitution(institutionId);
  if (!institution) {
    return jsonError("Unknown institution", 400);
  }

  for (const hostname of institution.hostnames) {
    const mapped = await directory(env).lookupHostname(hostname);
    if (!mapped) {
      continue;
    }
    const mappedMeta = await baitSession(env, mapped.sessionId).getMeta();
    if (mappedMeta?.status === "active") {
      return jsonError("Institution hostnames are already in use by another active session", 409);
    }
    await directory(env).unregisterSessionHostnames(mapped.sessionId);
  }

  const sessionId = crypto.randomUUID();
  const createdAt = Date.now();
  const expiresAt = createdAt + SESSION_TTL_MS;
  const portalToken = randomToken();
  const unlockToken = randomToken();
  const portalTokenHash = await hashToken(portalToken);
  const unlockTokenHash = await hashToken(unlockToken);

  const meta = await baitSession(env, sessionId).create({
    sessionId,
    userId: authed.profile.userId,
    institutionId: institution.id,
    hostname: institution.primaryHostname,
    portalTokenHash,
    unlockTokenHash,
    createdAt,
    expiresAt,
    ledger: seedHearthwellLedger(createdAt),
  });

  await userAccount(env, authed.profile.userId).addSession({
    sessionId,
    institutionId: institution.id,
    status: "active",
    createdAt,
    expiresAt,
  });

  await directory(env).registerHostnames(
    institution.hostnames.map((hostname) => ({
      hostname,
      institutionId: institution.id,
      sessionId,
      userId: authed.profile.userId,
    })),
  );

  const unlockUrl = `https://${institution.primaryHostname}/unlock?token=${encodeURIComponent(unlockToken)}`;
  return json(
    publicSession(meta, {
      unlockUrl,
      unlockToken,
    }),
    201,
  );
}

export async function handleListSessions(request: Request, env: AppEnv): Promise<Response> {
  const authed = await requireUser(request, env);
  if (authed instanceof Response) {
    return authed;
  }
  const sessions = await userAccount(env, authed.profile.userId).listSessions();
  return json({ sessions });
}

export async function handleGetSession(
  request: Request,
  env: AppEnv,
  sessionId: string,
): Promise<Response> {
  const authed = await requireUser(request, env);
  if (authed instanceof Response) {
    return authed;
  }
  const owned = await ownedSession(env, authed.profile.userId, sessionId);
  if (owned instanceof Response) {
    return owned;
  }
  const ledger = owned.meta.status === "active" ? await baitSession(env, sessionId).getLedger() : null;
  return json({
    session: publicSession(owned.meta),
    ledger,
  });
}

export async function handleRevokeSession(
  request: Request,
  env: AppEnv,
  sessionId: string,
): Promise<Response> {
  if (!sameOrigin(request)) {
    return jsonError("Invalid origin", 403);
  }
  const authed = await requireUser(request, env);
  if (authed instanceof Response) {
    return authed;
  }
  const owned = await ownedSession(env, authed.profile.userId, sessionId);
  if (owned instanceof Response) {
    return owned;
  }
  const meta = await baitSession(env, sessionId).revoke();
  await userAccount(env, authed.profile.userId).setSessionStatus(sessionId, "revoked");
  await directory(env).unregisterSessionHostnames(sessionId);
  return json({ session: meta ? publicSession(meta) : publicSession({ ...owned.meta, status: "revoked" }) });
}

export async function revokeUserSessions(env: AppEnv, userId: string): Promise<void> {
  const sessions = await userAccount(env, userId).listSessions();
  for (const session of sessions) {
    if (session.status === "active") {
      await baitSession(env, session.sessionId).revoke();
      await userAccount(env, userId).setSessionStatus(session.sessionId, "revoked");
      await directory(env).unregisterSessionHostnames(session.sessionId);
    }
  }
}
