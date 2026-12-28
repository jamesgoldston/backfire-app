import type { AppEnv, BaitSessionMeta } from "./types";

function directory(env: AppEnv) {
  return env.DIRECTORY.getByName("global");
}

function userAccount(env: AppEnv, userId: string) {
  return env.USER_ACCOUNT.getByName(userId);
}

export async function syncExpiredSession(env: AppEnv, meta: BaitSessionMeta): Promise<void> {
  if (meta.status !== "expired") {
    return;
  }
  await userAccount(env, meta.userId).setSessionStatus(meta.sessionId, "expired");
  await directory(env).unregisterSessionHostnames(meta.sessionId);
  await userAccount(env, meta.userId).releaseNumberFromSession(meta.sessionId);
}
