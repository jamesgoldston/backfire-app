import { MAX_ACTIVE_SESSIONS_PER_USER, MAX_PHONE_NUMBERS_PER_USER, MAX_STORAGE_BYTES_PER_USER } from "./caps";
import { hashPassword, hashToken, randomToken, verifyPassword } from "./crypto";
import {
  clearDashboardCookie,
  readDashboardCookie,
  setDashboardCookie,
} from "./cookies";
import {
  clientIp,
  json,
  jsonError,
  normalizeEmail,
  publicUser,
  readJson,
  readString,
  SESSION_TTL_MS,
  sameOrigin,
  validPassword,
} from "./http";
import type { AppEnv, UserProfile } from "./types";

const LOGIN_LIMIT = 10;
const LOGIN_WINDOW_MS = 60_000;
export const DESIGNATED_ADMIN_EMAIL = "james@goldston.net";

export type AuthedUser = {
  profile: UserProfile;
  tokenHash: string;
};

function directory(env: AppEnv) {
  return env.DIRECTORY.getByName("global");
}

function userAccount(env: AppEnv, userId: string) {
  return env.USER_ACCOUNT.getByName(userId);
}

async function setUserRole(env: AppEnv, userId: string, role: "user" | "admin"): Promise<void> {
  await userAccount(env, userId).setRole(role);
  await directory(env).updateUser(userId, { role });
}

export async function ensureDesignatedAdmin(env: AppEnv): Promise<void> {
  const dir = directory(env);
  const designated = await dir.lookupUserByEmail(DESIGNATED_ADMIN_EMAIL);
  if (designated && designated.role !== "admin") {
    await setUserRole(env, designated.userId, "admin");
    console.log(JSON.stringify({ event: "designated_admin_promoted", userId: designated.userId }));
  }

  const users = await dir.listUsers();
  for (const user of users) {
    if (user.email !== DESIGNATED_ADMIN_EMAIL && user.role === "admin") {
      await setUserRole(env, user.userId, "user");
      console.log(JSON.stringify({ event: "non_designated_admin_demoted", userId: user.userId }));
    }
  }
}

export async function requireUser(request: Request, env: AppEnv): Promise<AuthedUser | Response> {
  const cookie = readDashboardCookie(request);
  if (!cookie) {
    return jsonError("Authentication required", 401);
  }
  const tokenHash = await hashToken(cookie.token);
  const account = userAccount(env, cookie.userId);
  const profile = await account.getProfile();
  if (!profile || profile.status !== "active") {
    return jsonError("Authentication required", 401);
  }
  const session = await account.getAuthSession(tokenHash);
  if (!session) {
    return jsonError("Authentication required", 401);
  }
  return { profile, tokenHash };
}

export async function requireAdmin(request: Request, env: AppEnv): Promise<AuthedUser | Response> {
  const authed = await requireUser(request, env);
  if (authed instanceof Response) {
    return authed;
  }
  if (authed.profile.role !== "admin") {
    return jsonError("Admin access required", 403);
  }
  return authed;
}

async function issueDashboardSession(
  request: Request,
  env: AppEnv,
  profile: UserProfile,
): Promise<Response> {
  const token = randomToken();
  const tokenHash = await hashToken(token);
  const expiresAt = Date.now() + SESSION_TTL_MS;
  await userAccount(env, profile.userId).createAuthSession(tokenHash, expiresAt);
  return json(
    { user: publicUser(profile), expiresAt },
    200,
    { "set-cookie": setDashboardCookie(request, profile.userId, token) },
  );
}

export async function handleSignup(request: Request, env: AppEnv): Promise<Response> {
  if (!sameOrigin(request)) {
    return jsonError("Invalid origin", 403);
  }
  const body = await readJson(request);
  if (!body) {
    return jsonError("Expected JSON body", 400);
  }
  const email = normalizeEmail(readString(body, "email") ?? "");
  const password = readString(body, "password") ?? "";
  const inviteCode = (readString(body, "inviteCode") ?? "").trim();
  if (!email || !validPassword(password)) {
    return jsonError("Valid email and password of at least 10 characters are required", 400);
  }

  const allowed = await directory(env).consumeRateLimit(
    `signup:${clientIp(request)}`,
    LOGIN_LIMIT,
    LOGIN_WINDOW_MS,
  );
  if (!allowed) {
    return jsonError("Too many requests", 429);
  }

  if (await directory(env).lookupUserByEmail(email)) {
    return jsonError("Email is already registered", 409);
  }

  if (email !== DESIGNATED_ADMIN_EMAIL) {
    if (!inviteCode) {
      return jsonError("A valid invite code is required", 400);
    }
    const consumed = await directory(env).consumeInvite(await hashToken(inviteCode), email);
    if (!consumed.ok) {
      return jsonError("That invite code is not valid", 400);
    }
  }

  const userId = crypto.randomUUID();
  const createdAt = Date.now();
  const passwordHash = await hashPassword(password);
  const role = email === DESIGNATED_ADMIN_EMAIL ? "admin" : "user";
  const registered = await directory(env).registerUser({
    email,
    userId,
    role,
    status: "active",
    createdAt,
  });
  if (!registered.ok) {
    return jsonError("Email is already registered", 409);
  }

  const profile = await userAccount(env, userId).create({
    userId,
    email,
    passwordHash,
    role,
    createdAt,
  });
  return issueDashboardSession(request, env, profile);
}

export async function handleLogin(request: Request, env: AppEnv): Promise<Response> {
  if (!sameOrigin(request)) {
    return jsonError("Invalid origin", 403);
  }
  const body = await readJson(request);
  if (!body) {
    return jsonError("Expected JSON body", 400);
  }
  const email = normalizeEmail(readString(body, "email") ?? "");
  const password = readString(body, "password") ?? "";
  if (!email || !password) {
    return jsonError("Email and password are required", 400);
  }

  const allowed = await directory(env).consumeRateLimit(
    `login:${clientIp(request)}:${email}`,
    LOGIN_LIMIT,
    LOGIN_WINDOW_MS,
  );
  if (!allowed) {
    return jsonError("Too many requests", 429);
  }

  const record = await directory(env).lookupUserByEmail(email);
  const account = record ? userAccount(env, record.userId) : null;
  const storedHash = account ? await account.getPasswordHash() : null;
  const passwordOk = storedHash
    ? await verifyPassword(password, storedHash)
    : await verifyPassword(password, await hashPassword("invalid-password-placeholder"));
  const profile = account ? await account.getProfile() : null;

  if (!record || !passwordOk || !profile || profile.status !== "active") {
    return jsonError("Invalid email or password", 401);
  }
  return issueDashboardSession(request, env, profile);
}

export async function handleLogout(request: Request, env: AppEnv): Promise<Response> {
  if (!sameOrigin(request)) {
    return jsonError("Invalid origin", 403);
  }
  const cookie = readDashboardCookie(request);
  if (cookie) {
    const tokenHash = await hashToken(cookie.token);
    await userAccount(env, cookie.userId).revokeAuthSession(tokenHash);
  }
  return json({ ok: true }, 200, { "set-cookie": clearDashboardCookie(request) });
}

export async function handleMe(request: Request, env: AppEnv): Promise<Response> {
  const authed = await requireUser(request, env);
  if (authed instanceof Response) {
    return authed;
  }
  const account = userAccount(env, authed.profile.userId);
  const [activeSessions, storageBytes, phoneNumbers] = await Promise.all([
    account.countActiveSessions(),
    account.getStorageBytes(),
    account.countNumbers(),
  ]);
  return json({
    user: publicUser(authed.profile),
    caps: {
      activeSessions,
      maxActiveSessions: MAX_ACTIVE_SESSIONS_PER_USER,
      storageBytes,
      maxStorageBytes: MAX_STORAGE_BYTES_PER_USER,
      phoneNumbers,
      maxPhoneNumbers: MAX_PHONE_NUMBERS_PER_USER,
    },
  });
}
