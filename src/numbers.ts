import { requireUser } from "./auth";
import { MAX_PHONE_NUMBERS_PER_USER } from "./caps";
import { json, jsonError, readJson, readString, sameOrigin } from "./http";
import { getNumberProvider, NUMBER_PROVIDER_DISCONNECTED_MESSAGE, numberProviderStatus } from "./number-provider";
import { generateConsolePhoneNumber } from "./persona-generate";
import type { AppEnv, OwnedPhoneNumber } from "./types";

function directory(env: AppEnv) {
  return env.DIRECTORY.getByName("global");
}

function userAccount(env: AppEnv, userId: string) {
  return env.USER_ACCOUNT.getByName(userId);
}

function baitSession(env: AppEnv, sessionId: string) {
  return env.BAIT_SESSION.getByName(sessionId);
}

function publicNumber(number: OwnedPhoneNumber) {
  return {
    numberId: number.numberId,
    e164: number.e164,
    displayNumber: number.displayNumber,
    status: number.status,
    sessionId: number.sessionId,
    createdAt: number.createdAt,
    live: false,
  };
}

export async function assignOwnedNumber(input: {
  env: AppEnv;
  userId: string;
  numberId?: string;
  generate?: boolean;
}): Promise<OwnedPhoneNumber | string> {
  const account = userAccount(input.env, input.userId);
  if (input.numberId) {
    const owned = await account.getNumber(input.numberId);
    const mapped = await directory(input.env).lookupNumberById(input.numberId);
    if (!owned || !mapped || mapped.userId !== input.userId) {
      return "That number is not assigned to this account";
    }
    if (owned.sessionId) {
      const current = await baitSession(input.env, owned.sessionId).getMeta();
      if (current?.status === "active") {
        return "That number is already in use by an active session";
      }
      await account.releaseNumberFromSession(owned.sessionId);
    }
    return owned;
  }
  if (!input.generate) {
    return "Choose a number to reuse, or generate a new number";
  }
  const count = await account.countNumbers();
  if (count >= MAX_PHONE_NUMBERS_PER_USER) {
    return `You already have ${MAX_PHONE_NUMBERS_PER_USER} phone numbers. Reuse one of those numbers.`;
  }

  const provider = getNumberProvider(input.env);
  if (provider.connected) {
    return NUMBER_PROVIDER_DISCONNECTED_MESSAGE;
  }

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const generated = generateConsolePhoneNumber();
    const taken = await directory(input.env).lookupNumberByE164(generated.e164);
    if (taken) {
      continue;
    }
    const numberId = crypto.randomUUID();
    const createdAt = Date.now();
    const registered = await directory(input.env).registerNumber({
      numberId,
      e164: generated.e164,
      userId: input.userId,
      createdAt,
    });
    if (!registered.ok) {
      continue;
    }
    return account.addNumber({
      numberId,
      e164: generated.e164,
      displayNumber: generated.displayNumber,
      status: "assigned",
      sessionId: null,
      createdAt,
    });
  }
  return "Could not assign a new number";
}

export async function handleListNumbers(request: Request, env: AppEnv): Promise<Response> {
  const authed = await requireUser(request, env);
  if (authed instanceof Response) {
    return authed;
  }
  const numbers = await userAccount(env, authed.profile.userId).listNumbers();
  return json({
    numbers: numbers.map(publicNumber),
    provider: numberProviderStatus(env),
  });
}

export async function handleGenerateNumber(request: Request, env: AppEnv): Promise<Response> {
  if (!sameOrigin(request)) {
    return jsonError("Invalid origin", 403);
  }
  const authed = await requireUser(request, env);
  if (authed instanceof Response) {
    return authed;
  }
  const assigned = await assignOwnedNumber({
    env,
    userId: authed.profile.userId,
    generate: true,
  });
  if (typeof assigned === "string") {
    return jsonError(assigned, assigned.includes("already have") ? 409 : 400);
  }
  return json({ number: publicNumber(assigned), provider: numberProviderStatus(env) }, 201);
}

export async function handleListSessionSms(
  request: Request,
  env: AppEnv,
  sessionId: string,
): Promise<Response> {
  const authed = await requireUser(request, env);
  if (authed instanceof Response) {
    return authed;
  }
  const index = await userAccount(env, authed.profile.userId).getSession(sessionId);
  const meta = await baitSession(env, sessionId).getMeta();
  if (!index || !meta || meta.userId !== authed.profile.userId) {
    return jsonError("Session not found", 404);
  }
  const phone = await baitSession(env, sessionId).assignedPhone();
  if (phone) {
    const owned = await userAccount(env, authed.profile.userId).getNumber(phone.numberId);
    const mapped = await directory(env).lookupNumberById(phone.numberId);
    if (!owned || !mapped || mapped.userId !== authed.profile.userId) {
      return jsonError("Session not found", 404);
    }
  }
  return json({
    messages: await baitSession(env, sessionId).listSms(),
    phone,
    provider: numberProviderStatus(env),
  });
}

export async function handleSendSessionSms(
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
  const index = await userAccount(env, authed.profile.userId).getSession(sessionId);
  const meta = await baitSession(env, sessionId).getMeta();
  if (!index || !meta || meta.userId !== authed.profile.userId) {
    return jsonError("Session not found", 404);
  }
  if (meta.status !== "active") {
    return jsonError("This session is no longer active", 409);
  }
  const phone = await baitSession(env, sessionId).assignedPhone();
  if (!phone) {
    return jsonError("This session does not have a phone number", 409);
  }
  const owned = await userAccount(env, authed.profile.userId).getNumber(phone.numberId);
  const mapped = await directory(env).lookupNumberById(phone.numberId);
  if (!owned || !mapped || mapped.userId !== authed.profile.userId) {
    return jsonError("That number is not assigned to this account", 403);
  }
  const body = await readJson(request);
  if (!body) {
    return jsonError("Expected JSON body", 400);
  }
  const toNumber = readString(body, "to")?.trim() ?? "";
  const text = readString(body, "body")?.trim() ?? "";
  if (!toNumber || toNumber.length > 32) {
    return jsonError("Enter a destination number", 400);
  }
  if (!text || text.length > 480) {
    return jsonError("Message must be 1 to 480 characters", 400);
  }

  const provider = getNumberProvider(env);
  const sent = await provider.sendSms({ fromE164: phone.e164, toE164: toNumber, body: text });
  const message = await baitSession(env, sessionId).addSms({
    direction: "outbound",
    fromNumber: phone.displayNumber,
    toNumber,
    body: text,
    status: sent.ok ? "sent" : "blocked",
  });
  if (!sent.ok) {
    return json(
      {
        error: sent.message,
        message,
        provider: numberProviderStatus(env),
      },
      503,
    );
  }
  return json({ message, provider: numberProviderStatus(env) }, 201);
}

export async function handleInboundSms(request: Request, env: AppEnv): Promise<Response> {
  const provider = getNumberProvider(env);
  if (!provider.connected) {
    return jsonError(NUMBER_PROVIDER_DISCONNECTED_MESSAGE, 503);
  }
  return jsonError(NUMBER_PROVIDER_DISCONNECTED_MESSAGE, 503);
}
