import { generateBankCredentials, validBankPassword, validBankUsername } from "./bank-credentials";
import { hashPassword, hashToken, randomToken } from "./crypto";
import { json, jsonError, readJson, readString, SESSION_TTL_MS, sameOrigin } from "./http";
import {
  getInstitution,
  listInstitutions,
  publicInstitution,
  seedInstitutionLedger,
} from "./institutions";
import { requireUser } from "./auth";
import { MAX_ACTIVE_SESSIONS_PER_USER } from "./caps";
import { listSessionEvidence } from "./evidence";
import { syncExpiredSession } from "./expiry";
import { loadSessionPersonaKit, parseCreatePersona } from "./persona";
import { assignOwnedNumber } from "./numbers";
import { numberProviderStatus } from "./number-provider";
import { BAIT_TOOL_CATALOG } from "./tools";
import type {
  AppEnv,
  BaitLedger,
  BaitSessionMeta,
  LedgerAccount,
  LedgerTransaction,
  SessionIndexEntry,
} from "./types";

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
    bankUsername: meta.bankUsername,
    ...extra,
  };
}

function asInt(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) ? value : null;
}

function parseLedger(body: Record<string, unknown>): BaitLedger | string {
  const memberRaw = body.member;
  if (!memberRaw || typeof memberRaw !== "object" || Array.isArray(memberRaw)) {
    return "Member name and number are required";
  }
  const member = memberRaw as Record<string, unknown>;
  const displayName = typeof member.displayName === "string" ? member.displayName.trim() : "";
  const memberNumber = typeof member.memberNumber === "string" ? member.memberNumber.trim() : "";
  if (!displayName || displayName.length > 80) {
    return "Member name must be 1 to 80 characters";
  }
  if (!memberNumber || memberNumber.length > 32) {
    return "Member number must be 1 to 32 characters";
  }

  if (!Array.isArray(body.accounts) || body.accounts.length < 1 || body.accounts.length > 8) {
    return "Add between 1 and 8 accounts";
  }
  const accounts: LedgerAccount[] = [];
  const accountIds = new Set<string>();
  for (const item of body.accounts) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return "Each account needs an id, type, nickname, and balance";
    }
    const row = item as Record<string, unknown>;
    const accountId = typeof row.accountId === "string" ? row.accountId.trim() : "";
    const kind = typeof row.kind === "string" ? row.kind.trim() : "";
    const nickname = typeof row.nickname === "string" ? row.nickname.trim() : "";
    const balanceCents = asInt(row.balanceCents);
    if (!accountId || accountId.length > 32 || accountIds.has(accountId)) {
      return "Each account needs a unique id";
    }
    if (!kind || kind.length > 32 || !nickname || nickname.length > 80) {
      return "Each account needs a type and nickname";
    }
    if (balanceCents === null || Math.abs(balanceCents) > 100_000_000_00) {
      return "Account balances must be whole cents";
    }
    accountIds.add(accountId);
    accounts.push({ accountId, kind, nickname, balanceCents });
  }

  if (!Array.isArray(body.transactions) || body.transactions.length > 80) {
    return "Keep the ledger to 80 transactions or fewer";
  }
  const transactions: LedgerTransaction[] = [];
  const txIds = new Set<string>();
  for (const item of body.transactions) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return "Each transaction needs an account, date, description, and amount";
    }
    const row = item as Record<string, unknown>;
    const txId = typeof row.txId === "string" && row.txId.trim() ? row.txId.trim() : crypto.randomUUID();
    const accountId = typeof row.accountId === "string" ? row.accountId.trim() : "";
    const postedAt = asInt(row.postedAt);
    const description = typeof row.description === "string" ? row.description.trim() : "";
    const amountCents = asInt(row.amountCents);
    const balanceAfterCents = asInt(row.balanceAfterCents);
    if (!accountIds.has(accountId)) {
      return "Each transaction must belong to an account on this ledger";
    }
    if (postedAt === null || postedAt < 0) {
      return "Each transaction needs a posted date";
    }
    if (!description || description.length > 120) {
      return "Each transaction needs a description";
    }
    if (amountCents === null || balanceAfterCents === null) {
      return "Transaction amounts must be whole cents";
    }
    if (txIds.has(txId)) {
      return "Each transaction needs a unique id";
    }
    txIds.add(txId);
    transactions.push({ txId, accountId, postedAt, description, amountCents, balanceAfterCents });
  }

  return {
    member: { displayName, memberNumber },
    accounts,
    transactions,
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
  await syncExpiredSession(env, meta);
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

  const activeSessions = await userAccount(env, authed.profile.userId).countActiveSessions();
  if (activeSessions >= MAX_ACTIVE_SESSIONS_PER_USER) {
    return jsonError(
      `You already have ${MAX_ACTIVE_SESSIONS_PER_USER} active bait sessions. Revoke one before starting another.`,
      409,
    );
  }

  for (const hostname of institution.hostnames) {
    const mapped = await directory(env).lookupHostname(hostname);
    if (!mapped) {
      continue;
    }
    const mappedMeta = await baitSession(env, mapped.sessionId).getMeta();
    if (mappedMeta) {
      await syncExpiredSession(env, mappedMeta);
    }
    if (mappedMeta?.status === "active") {
      return jsonError(
        `${institution.name} is already in use by an active session. Open or revoke that session first.`,
        409,
      );
    }
    await directory(env).unregisterSessionHostnames(mapped.sessionId);
  }

  const requestedUsername = readString(body, "bankUsername")?.trim() ?? "";
  const requestedPassword = readString(body, "bankPassword") ?? "";
  const generated = generateBankCredentials(institution.id);
  const bankUsername = requestedUsername || generated.username;
  const bankPassword = requestedPassword || generated.password;
  if (!validBankUsername(bankUsername)) {
    return jsonError("Username must be 3 to 32 letters, numbers, dots, underscores, or hyphens", 400);
  }
  if (!validBankPassword(bankPassword)) {
    return jsonError("Password must be 10 to 64 characters", 400);
  }

  const persona = parseCreatePersona(body, institution.id);
  if (typeof persona === "string") {
    return jsonError(persona, 400);
  }

  const useMachine = body.useMachine === true;
  const requestedNumberId = readString(body, "numberId")?.trim() ?? "";
  const generateNumber = body.generateNumber === true;
  let phoneNumber: { numberId: string; e164: string; displayNumber: string } | undefined;
  if (requestedNumberId || generateNumber) {
    const assigned = await assignOwnedNumber({
      env,
      userId: authed.profile.userId,
      numberId: requestedNumberId || undefined,
      generate: generateNumber && !requestedNumberId,
    });
    if (typeof assigned === "string") {
      return jsonError(assigned, assigned.includes("not assigned") ? 403 : 409);
    }
    phoneNumber = {
      numberId: assigned.numberId,
      e164: assigned.e164,
      displayNumber: assigned.displayNumber,
    };
  }

  const sessionId = crypto.randomUUID();
  const createdAt = Date.now();
  const expiresAt = createdAt + SESSION_TTL_MS;
  const portalToken = randomToken();
  const portalTokenHash = await hashToken(portalToken);
  const bankPasswordHash = await hashPassword(bankPassword);
  const ledger = seedInstitutionLedger(institution.id, createdAt);
  ledger.member = { displayName: persona.displayName, memberNumber: persona.memberNumber };

  const meta = await baitSession(env, sessionId).create({
    sessionId,
    userId: authed.profile.userId,
    institutionId: institution.id,
    hostname: institution.primaryHostname,
    portalTokenHash,
    bankUsername,
    bankPassword,
    bankPasswordHash,
    createdAt,
    expiresAt,
    ledger,
    persona,
    useMachine,
    phoneNumber,
  });

  await userAccount(env, authed.profile.userId).addSession({
    sessionId,
    institutionId: institution.id,
    status: "active",
    createdAt,
    expiresAt,
  });
  if (phoneNumber) {
    await userAccount(env, authed.profile.userId).assignNumberToSession(phoneNumber.numberId, sessionId);
  }

  await directory(env).registerHostnames(
    institution.hostnames.map((hostname) => ({
      hostname,
      institutionId: institution.id,
      sessionId,
      userId: authed.profile.userId,
    })),
  );

  return json(
    publicSession(meta, {
      bankUsername,
      bankPassword,
      institutionName: institution.name,
      hostname: institution.primaryHostname,
      persona,
      useMachine,
      phoneNumber: phoneNumber ?? null,
      provider: numberProviderStatus(env),
    }),
    201,
  );
}

export async function handleListInstitutions(request: Request, env: AppEnv): Promise<Response> {
  const authed = await requireUser(request, env);
  if (authed instanceof Response) {
    return authed;
  }
  return json({
    institutions: listInstitutions().map(publicInstitution),
  });
}

export async function handleListTools(request: Request, env: AppEnv): Promise<Response> {
  const authed = await requireUser(request, env);
  if (authed instanceof Response) {
    return authed;
  }
  return json({ tools: BAIT_TOOL_CATALOG });
}

export async function handleListSessions(request: Request, env: AppEnv): Promise<Response> {
  const authed = await requireUser(request, env);
  if (authed instanceof Response) {
    return authed;
  }
  const sessions = await userAccount(env, authed.profile.userId).listSessions();
  return json({
    sessions: sessions.map((session) => {
      const institution = getInstitution(session.institutionId);
      return {
        ...session,
        institutionName: institution?.name ?? session.institutionId,
        hostname: institution?.primaryHostname ?? "",
      };
    }),
  });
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
  const sessionDo = baitSession(env, sessionId);
  const ledger = owned.meta.status === "active" ? await sessionDo.getLedger() : null;
  const credentials = owned.meta.status === "active" ? await sessionDo.getBankCredentials() : null;
  const institution = getInstitution(owned.meta.institutionId);
  const [notes, timeline, tools, captured, kit, messages, phone] = await Promise.all([
    sessionDo.listNotes(),
    sessionDo.listTimeline(),
    sessionDo.listTools(),
    listSessionEvidence(env, sessionId),
    loadSessionPersonaKit(env, sessionId),
    sessionDo.listSms(),
    sessionDo.assignedPhone(),
  ]);
  return json({
    session: publicSession(owned.meta, {
      institutionName: institution?.name ?? owned.meta.institutionId,
      hostname: institution?.primaryHostname ?? owned.meta.hostname,
      hostnames: institution?.currentHostnames ?? [owned.meta.hostname],
      bankUsername: credentials?.username ?? owned.meta.bankUsername,
      bankPassword: credentials?.password ?? "",
    }),
    ledger,
    persona: kit.persona,
    documents: kit.documents,
    notes,
    timeline,
    tools,
    evidence: captured.evidence,
    portalEvents: captured.portalEvents,
    phone,
    messages,
    provider: numberProviderStatus(env),
  });
}

export async function handleAddNote(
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
  const body = await readJson(request);
  if (!body) {
    return jsonError("Expected JSON body", 400);
  }
  const noteBody = readString(body, "body")?.trim() ?? "";
  if (!noteBody || noteBody.length > 2000) {
    return jsonError("Note must be 1 to 2000 characters", 400);
  }
  const note = await baitSession(env, sessionId).addNote(noteBody);
  if (!note) {
    return jsonError("Could not save the note", 409);
  }
  return json({ note }, 201);
}

export async function handleUpdateLedger(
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
  if (owned.meta.status !== "active") {
    return jsonError("This session is no longer active", 409);
  }
  const body = await readJson(request);
  if (!body) {
    return jsonError("Expected JSON body", 400);
  }
  const parsed = parseLedger(body);
  if (typeof parsed === "string") {
    return jsonError(parsed, 400);
  }
  const ledger = await baitSession(env, sessionId).updateLedger(parsed);
  if (!ledger) {
    return jsonError("Could not save the ledger", 409);
  }
  return json({ session: publicSession(owned.meta), ledger });
}

export async function handleUpdateBankCredentials(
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
  if (owned.meta.status !== "active") {
    return jsonError("This session is no longer active", 409);
  }
  const body = (await readJson(request)) ?? {};
  const generate = body.generate === true;
  const requestedUsername = readString(body, "bankUsername")?.trim() ?? "";
  const requestedPassword = readString(body, "bankPassword") ?? "";
  const generated = generateBankCredentials(owned.meta.institutionId);
  const bankUsername = generate || !requestedUsername ? generated.username : requestedUsername;
  const bankPassword = generate || !requestedPassword ? generated.password : requestedPassword;
  if (!validBankUsername(bankUsername)) {
    return jsonError("Username must be 3 to 32 letters, numbers, dots, underscores, or hyphens", 400);
  }
  if (!validBankPassword(bankPassword)) {
    return jsonError("Password must be 10 to 64 characters", 400);
  }
  const meta = await baitSession(env, sessionId).setBankCredentials(
    bankUsername,
    bankPassword,
    await hashPassword(bankPassword),
  );
  if (!meta) {
    return jsonError("Could not update the bank username and password", 409);
  }
  return json(
    publicSession(meta, {
      bankUsername,
      bankPassword,
    }),
  );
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
  await userAccount(env, authed.profile.userId).releaseNumberFromSession(sessionId);
  return json({ session: meta ? publicSession(meta) : publicSession({ ...owned.meta, status: "revoked" }) });
}

export async function revokeUserSessions(env: AppEnv, userId: string): Promise<void> {
  const sessions = await userAccount(env, userId).listSessions();
  for (const session of sessions) {
    if (session.status === "active") {
      await baitSession(env, session.sessionId).revoke();
      await userAccount(env, userId).setSessionStatus(session.sessionId, "revoked");
      await directory(env).unregisterSessionHostnames(session.sessionId);
      await userAccount(env, userId).releaseNumberFromSession(session.sessionId);
    }
  }
}
