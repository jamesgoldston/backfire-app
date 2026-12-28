import { requireUser } from "./auth";
import { json, jsonError, readJson, readString, sameOrigin } from "./http";
import { buildBaitDocumentPdf, documentFilename } from "./documents";
import { getInstitution, HEARTHWELL } from "./institutions";
import { generateSessionPersona } from "./persona-generate";
import type {
  AppEnv,
  BaitDocumentItem,
  BaitDocumentKind,
  BaitSessionMeta,
  LedgerMember,
  SessionIndexEntry,
  SessionPersona,
} from "./types";

export const DEFAULT_PERSONA_ADDRESS = "418 Willow Court, Millhaven, OR 97000";
export const DEFAULT_PERSONA_OCCUPATION = "Library clerk";
export const DEFAULT_PERSONA_PHONE_ALIAS = "555-0148";

export const BAIT_DOCUMENTS: BaitDocumentItem[] = [
  {
    kind: "welcome",
    title: "Welcome letter",
    filename: "fictional-welcome-letter.pdf",
    contentType: "application/pdf",
    fictional: true,
  },
  {
    kind: "statement",
    title: "Statement PDF",
    filename: "fictional-statement.pdf",
    contentType: "application/pdf",
    fictional: true,
  },
  {
    kind: "invoice",
    title: "Invoice",
    filename: "fictional-invoice.pdf",
    contentType: "application/pdf",
    fictional: true,
  },
  {
    kind: "shipping",
    title: "Shipping notice",
    filename: "fictional-shipping-notice.pdf",
    contentType: "application/pdf",
    fictional: true,
  },
];

const DOCUMENT_KINDS = new Set<BaitDocumentKind>(["welcome", "statement", "invoice", "shipping"]);

function userAccount(env: AppEnv, userId: string) {
  return env.USER_ACCOUNT.getByName(userId);
}

function baitSession(env: AppEnv, sessionId: string) {
  return env.BAIT_SESSION.getByName(sessionId);
}

export function seedSessionPersona(member: LedgerMember): SessionPersona {
  return {
    displayName: member.displayName,
    address: DEFAULT_PERSONA_ADDRESS,
    occupation: DEFAULT_PERSONA_OCCUPATION,
    memberNumber: member.memberNumber,
    phoneAlias: DEFAULT_PERSONA_PHONE_ALIAS,
  };
}

export function isBaitDocumentKind(value: string): value is BaitDocumentKind {
  return DOCUMENT_KINDS.has(value as BaitDocumentKind);
}

export function parseCreatePersona(
  body: Record<string, unknown>,
  institutionId: string,
): SessionPersona | string {
  const generated = generateSessionPersona(institutionId);
  const nested =
    body.persona && typeof body.persona === "object" && !Array.isArray(body.persona)
      ? (body.persona as Record<string, unknown>)
      : body;
  const displayName = typeof nested.displayName === "string" ? nested.displayName.trim() : "";
  const address = typeof nested.address === "string" ? nested.address.trim() : "";
  const occupation = typeof nested.occupation === "string" ? nested.occupation.trim() : "";
  const memberNumber = typeof nested.memberNumber === "string" ? nested.memberNumber.trim() : "";
  const phoneAlias = typeof nested.phoneAlias === "string" ? nested.phoneAlias.trim() : "";
  const parsed = parsePersona({
    displayName: displayName || generated.displayName,
    address: address || generated.address,
    occupation: occupation || generated.occupation,
    memberNumber: memberNumber || generated.memberNumber,
    phoneAlias: phoneAlias || generated.phoneAlias,
  });
  return parsed;
}

export function parsePersona(body: Record<string, unknown>): SessionPersona | string {
  const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
  const address = typeof body.address === "string" ? body.address.trim() : "";
  const occupation = typeof body.occupation === "string" ? body.occupation.trim() : "";
  const memberNumber = typeof body.memberNumber === "string" ? body.memberNumber.trim() : "";
  const phoneAlias = typeof body.phoneAlias === "string" ? body.phoneAlias.trim() : "";
  if (!displayName || displayName.length > 80) {
    return "Display name must be 1 to 80 characters";
  }
  if (!address || address.length > 160) {
    return "Address must be 1 to 160 characters";
  }
  if (!occupation || occupation.length > 80) {
    return "Occupation must be 1 to 80 characters";
  }
  if (!memberNumber || memberNumber.length > 32) {
    return "Member number must be 1 to 32 characters";
  }
  if (!phoneAlias || phoneAlias.length > 32) {
    return "Phone alias must be 1 to 32 characters";
  }
  if (!/^[0-9+().\-\s]+$/.test(phoneAlias)) {
    return "Phone alias can use digits, spaces, and + ( ) . - only";
  }
  return { displayName, address, occupation, memberNumber, phoneAlias };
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
  return { index, meta };
}

function downloadHeaders(filename: string, byteSize: number): Headers {
  const headers = new Headers();
  headers.set("content-type", "application/pdf");
  headers.set("content-length", String(byteSize));
  headers.set("content-disposition", `attachment; filename="${filename.replaceAll('"', "")}"`);
  headers.set("cache-control", "no-store");
  headers.set("x-content-type-options", "nosniff");
  headers.set("x-robots-tag", "noindex");
  return headers;
}

export async function handleGeneratePersona(request: Request, env: AppEnv): Promise<Response> {
  const authed = await requireUser(request, env);
  if (authed instanceof Response) {
    return authed;
  }
  const url = new URL(request.url);
  const institutionId = url.searchParams.get("institutionId")?.trim() || "hearthwell";
  if (!getInstitution(institutionId)) {
    return jsonError("Unknown institution", 400);
  }
  return json({ persona: generateSessionPersona(institutionId) });
}

export async function handleUpdatePersona(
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
  const parsed = parsePersona(body);
  if (typeof parsed === "string") {
    return jsonError(parsed, 400);
  }
  const persona = await baitSession(env, sessionId).updatePersona(parsed);
  if (!persona) {
    return jsonError("Could not save the persona", 409);
  }
  const ledger = await baitSession(env, sessionId).getLedger();
  return json({ persona, ledger });
}

export async function handleDownloadDocument(
  request: Request,
  env: AppEnv,
  sessionId: string,
  kind: string,
): Promise<Response> {
  const authed = await requireUser(request, env);
  if (authed instanceof Response) {
    return authed;
  }
  const owned = await ownedSession(env, authed.profile.userId, sessionId);
  if (owned instanceof Response) {
    return owned;
  }
  if (!isBaitDocumentKind(kind)) {
    return jsonError("Unknown bait document", 404);
  }
  const sessionDo = baitSession(env, sessionId);
  const [persona, ledger] = await Promise.all([sessionDo.getPersona(), sessionDo.getLedger()]);
  if (!persona) {
    return jsonError("Persona not found", 404);
  }
  const institution = getInstitution(owned.meta.institutionId) ?? HEARTHWELL;
  const pdf = buildBaitDocumentPdf(kind, {
    persona,
    ledger,
    institutionName: institution.name,
    sessionId: owned.meta.sessionId,
    generatedAt: Date.now(),
  });
  return new Response(pdf, {
    headers: downloadHeaders(documentFilename(kind), pdf.byteLength),
  });
}

export async function loadSessionPersonaKit(
  env: AppEnv,
  sessionId: string,
): Promise<{ persona: SessionPersona | null; documents: BaitDocumentItem[] }> {
  const persona = await baitSession(env, sessionId).getPersona();
  return { persona, documents: BAIT_DOCUMENTS };
}
