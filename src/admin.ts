import { requireAdmin } from "./auth";
import { json, jsonError, sameOrigin } from "./http";
import { revokeUserSessions } from "./sessions";
import type { AppEnv } from "./types";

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
  const profile = await userAccount(env, userId).getProfile();
  const sessions = await userAccount(env, userId).listSessions();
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
