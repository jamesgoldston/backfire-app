import { requireAdmin } from "./auth";
import { hashToken, randomToken } from "./crypto";
import { json, jsonError, readJson, readString, sameOrigin } from "./http";
import { revokeUserSessions } from "./sessions";
import type { AppEnv, AuditEvent } from "./types";

function directory(env: AppEnv) {
  return env.DIRECTORY.getByName("global");
}

function userAccount(env: AppEnv, userId: string) {
  return env.USER_ACCOUNT.getByName(userId);
}

export async function handleAdminListUsers(request: Request, env: AppEnv): Promise<Response> {
  const authed = await requireAdmin(request, env);
  if (authed instanceof Response) {
    return authed;
  }
  const users = await directory(env).listUsers();
  return json({ users });
}

export async function handleAdminGetUser(
  request: Request,
  env: AppEnv,
  userId: string,
): Promise<Response> {
  const authed = await requireAdmin(request, env);
  if (authed instanceof Response) {
    return authed;
  }
  const user = await directory(env).lookupUserById(userId);
  if (!user) {
    return jsonError("User not found", 404);
  }
  const account = userAccount(env, userId);
  const profile = await account.getProfile();
  const sessions = await account.listSessions();
  const [activeSessions, storageBytes] = await Promise.all([
    account.countActiveSessions(),
    account.getStorageBytes(),
  ]);
  return json({
    user: profile
      ? {
          userId: profile.userId,
          email: profile.email,
          role: profile.role,
          status: profile.status,
          createdAt: profile.createdAt,
        }
      : user,
    sessions,
    usage: { activeSessions, storageBytes },
  });
}

export async function handleAdminSetUserStatus(
  request: Request,
  env: AppEnv,
  userId: string,
  status: "active" | "disabled",
): Promise<Response> {
  if (!sameOrigin(request)) {
    return jsonError("Invalid origin", 403);
  }
  const authed = await requireAdmin(request, env);
  if (authed instanceof Response) {
    return authed;
  }
  if (authed.profile.userId === userId && status === "disabled") {
    return jsonError("Admins cannot disable their own account", 400);
  }
  const user = await directory(env).lookupUserById(userId);
  if (!user) {
    return jsonError("User not found", 404);
  }
  const profile = await userAccount(env, userId).setStatus(status);
  await directory(env).updateUser(userId, { status });
  if (status === "disabled") {
    await revokeUserSessions(env, userId);
  }
  await directory(env).appendAudit({
    eventId: crypto.randomUUID(),
    createdAt: Date.now(),
    actorUserId: authed.profile.userId,
    actorEmail: authed.profile.email,
    action: status === "disabled" ? "user_disabled" : "user_enabled",
    target: user.email,
    detail:
      status === "disabled"
        ? "Disabled the account and revoked active bait sessions"
        : "Re-enabled the account",
  });
  return json({
    user: profile
      ? {
          userId: profile.userId,
          email: profile.email,
          role: profile.role,
          status: profile.status,
          createdAt: profile.createdAt,
        }
      : { ...user, status },
  });
}

async function recordAdminAudit(
  env: AppEnv,
  actor: { userId: string; email: string },
  action: string,
  target: string,
  detail: string,
): Promise<void> {
  const event: AuditEvent = {
    eventId: crypto.randomUUID(),
    createdAt: Date.now(),
    actorUserId: actor.userId,
    actorEmail: actor.email,
    action,
    target,
    detail,
  };
  await directory(env).appendAudit(event);
}

export async function handleAdminListInvites(request: Request, env: AppEnv): Promise<Response> {
  const authed = await requireAdmin(request, env);
  if (authed instanceof Response) {
    return authed;
  }
  return json({ invites: await directory(env).listInvites() });
}

export async function handleAdminCreateInvite(request: Request, env: AppEnv): Promise<Response> {
  if (!sameOrigin(request)) {
    return jsonError("Invalid origin", 403);
  }
  const authed = await requireAdmin(request, env);
  if (authed instanceof Response) {
    return authed;
  }
  const body = (await readJson(request)) ?? {};
  const note = (readString(body, "note") ?? "").trim().slice(0, 120);
  const code = randomToken();
  const invite = await directory(env).createInvite({
    inviteId: crypto.randomUUID(),
    codeHash: await hashToken(code),
    codePrefix: code.slice(0, 6),
    createdAt: Date.now(),
    createdBy: authed.profile.userId,
    note,
  });
  await recordAdminAudit(
    env,
    authed.profile,
    "invite_created",
    invite.codePrefix,
    note ? `Created an invite code (${note})` : "Created an invite code",
  );
  return json({ invite: { ...invite, code } }, 201);
}

export async function handleAdminRevokeInvite(
  request: Request,
  env: AppEnv,
  inviteId: string,
): Promise<Response> {
  if (!sameOrigin(request)) {
    return jsonError("Invalid origin", 403);
  }
  const authed = await requireAdmin(request, env);
  if (authed instanceof Response) {
    return authed;
  }
  const invite = await directory(env).revokeInvite(inviteId);
  if (!invite) {
    return jsonError("Invite not found", 404);
  }
  if (invite.status !== "revoked") {
    return jsonError("Only unused invite codes can be revoked", 409);
  }
  await recordAdminAudit(env, authed.profile, "invite_revoked", invite.codePrefix, "Revoked an unused invite code");
  return json({ invite });
}

export async function handleAdminListAudit(request: Request, env: AppEnv): Promise<Response> {
  const authed = await requireAdmin(request, env);
  if (authed instanceof Response) {
    return authed;
  }
  return json({ events: await directory(env).listAudit() });
}
