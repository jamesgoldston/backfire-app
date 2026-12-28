import { requireUser } from "./auth";
import { MAX_STORAGE_BYTES_PER_USER } from "./caps";
import { syncExpiredSession } from "./expiry";
import { clientIp, json, jsonError, sameOrigin } from "./http";
import type {
  AppEnv,
  BaitSessionMeta,
  EvidenceItem,
  PortalEvent,
  PortalEventKind,
  SessionIndexEntry,
} from "./types";

export const EVIDENCE_MAX_BYTES = 8 * 1024 * 1024;
const UPLOAD_LIMIT = 20;
const UPLOAD_WINDOW_MS = 60_000;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const ALLOWED_TYPES: Record<string, string[]> = {
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/webp": [".webp"],
  "image/gif": [".gif"],
  "application/pdf": [".pdf"],
  "text/plain": [".txt", ".log", ".csv"],
  "text/csv": [".csv"],
  "application/json": [".json"],
};

const BLOCKED_EXTENSIONS = new Set([
  ".exe",
  ".dll",
  ".msi",
  ".bat",
  ".cmd",
  ".com",
  ".scr",
  ".ps1",
  ".sh",
  ".apk",
  ".dmg",
  ".iso",
  ".bin",
  ".js",
  ".mjs",
  ".wasm",
  ".jar",
  ".zip",
  ".7z",
  ".rar",
]);

function directory(env: AppEnv) {
  return env.DIRECTORY.getByName("global");
}

function userAccount(env: AppEnv, userId: string) {
  return env.USER_ACCOUNT.getByName(userId);
}

function baitSession(env: AppEnv, sessionId: string) {
  return env.BAIT_SESSION.getByName(sessionId);
}

export function evidenceBucket(env: AppEnv): R2Bucket | null {
  const bucket = env.ASSETS;
  if (!bucket || typeof bucket.put !== "function" || typeof bucket.get !== "function") {
    return null;
  }
  return bucket;
}

function storageUnavailable(): Response {
  return jsonError(
    "Evidence storage is not available. Uploads and downloads stay closed until the assets bucket is bound.",
    503,
  );
}

export function publicEvidence(item: EvidenceItem): EvidenceItem {
  return {
    evidenceId: item.evidenceId,
    kind: item.kind,
    createdAt: item.createdAt,
    contentType: item.contentType,
    byteSize: item.byteSize,
    filename: item.filename,
    summary: item.summary,
  };
}

function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

export function evidencePrefix(userId: string, sessionId: string): string | null {
  if (!isUuid(userId) || !isUuid(sessionId)) {
    return null;
  }
  return `users/${userId}/sessions/${sessionId}/`;
}

function safeFilename(name: string): string {
  const base = name.split(/[/\\]/).pop()?.trim() || "upload";
  const cleaned = base.replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^\.+/, "").slice(0, 80);
  return cleaned || "upload";
}

function extensionOf(filename: string): string {
  const index = filename.lastIndexOf(".");
  return index >= 0 ? filename.slice(index).toLowerCase() : "";
}

function startsWith(bytes: Uint8Array, signature: number[]): boolean {
  if (bytes.length < signature.length) {
    return false;
  }
  return signature.every((value, index) => bytes[index] === value);
}

function looksLikeText(bytes: Uint8Array): boolean {
  const sample = bytes.subarray(0, Math.min(bytes.length, 8192));
  return !sample.includes(0);
}

function detectKind(bytes: Uint8Array, declaredType: string, filename: string): string | null {
  const ext = extensionOf(filename);
  if (BLOCKED_EXTENSIONS.has(ext)) {
    return null;
  }
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47])) {
    return "image/png";
  }
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) {
    return "image/jpeg";
  }
  if (startsWith(bytes, [0x47, 0x49, 0x46, 0x38])) {
    return "image/gif";
  }
  if (
    bytes.length >= 12 &&
    startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46])) {
    return "application/pdf";
  }
  const normalized = declaredType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (
    (normalized === "text/plain" ||
      normalized === "text/csv" ||
      normalized === "application/json" ||
      normalized === "" ||
      normalized === "application/octet-stream") &&
    looksLikeText(bytes)
  ) {
    if (ext === ".json" || normalized === "application/json") {
      return "application/json";
    }
    if (ext === ".csv" || normalized === "text/csv") {
      return "text/csv";
    }
    if (ext === ".txt" || ext === ".log" || ext === ".csv" || normalized === "text/plain") {
      return "text/plain";
    }
  }
  return null;
}

function typeMatchesFilename(contentType: string, filename: string): boolean {
  const allowed = ALLOWED_TYPES[contentType];
  if (!allowed) {
    return false;
  }
  const ext = extensionOf(filename);
  if (!ext) {
    return contentType === "text/plain" || contentType === "application/json";
  }
  return allowed.includes(ext);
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
  await syncExpiredSession(env, meta);
  return { index, meta };
}

function downloadHeaders(filename: string, contentType: string, byteSize: number): Headers {
  const headers = new Headers();
  headers.set("content-type", contentType);
  headers.set("content-length", String(byteSize));
  headers.set("content-disposition", `attachment; filename="${filename.replaceAll('"', "")}"`);
  headers.set("cache-control", "no-store");
  headers.set("x-content-type-options", "nosniff");
  headers.set("x-robots-tag", "noindex");
  return headers;
}

export async function recordPortalEvent(
  env: AppEnv,
  sessionId: string,
  input: { kind: PortalEventKind; path: string; summary: string },
): Promise<void> {
  const meta = await baitSession(env, sessionId).getMeta();
  if (!meta) {
    return;
  }
  await syncExpiredSession(env, meta);
  const eventId = crypto.randomUUID();
  const createdAt = Date.now();
  const event = await baitSession(env, sessionId).recordPortalEvent({
    eventId,
    createdAt,
    kind: input.kind,
    path: input.path,
    summary: input.summary,
  });
  if (!event) {
    return;
  }

  const prefix = evidencePrefix(meta.userId, meta.sessionId);
  const bucket = evidenceBucket(env);
  const payload = JSON.stringify({
    eventId,
    createdAt,
    kind: input.kind,
    path: input.path,
    summary: input.summary,
  });
  const bytes = new TextEncoder().encode(payload);
  let r2Key = "";
  if (bucket && prefix) {
    r2Key = `${prefix}portal-events/${eventId}.json`;
    try {
      await bucket.put(r2Key, bytes, {
        httpMetadata: { contentType: "application/json" },
      });
    } catch {
      r2Key = "";
    }
  }

  await baitSession(env, sessionId).addEvidence({
    evidenceId: eventId,
    kind: "portal_event",
    r2Key,
    createdAt,
    contentType: "application/json",
    byteSize: bytes.byteLength,
    filename: `${input.kind}-${eventId.slice(0, 8)}.json`,
    summary: input.summary,
  });
  await userAccount(env, meta.userId).addStorageBytes(bytes.byteLength);
}

export async function handleUploadEvidence(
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

  const allowed = await directory(env).consumeRateLimit(
    `upload:${authed.profile.userId}:${clientIp(request)}`,
    UPLOAD_LIMIT,
    UPLOAD_WINDOW_MS,
  );
  if (!allowed) {
    return jsonError("Too many uploads. Wait a minute and try again.", 429);
  }

  const bucket = evidenceBucket(env);
  const prefix = evidencePrefix(owned.meta.userId, owned.meta.sessionId);
  if (!bucket || !prefix) {
    return storageUnavailable();
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > EVIDENCE_MAX_BYTES + 64_000) {
    return jsonError("Evidence files must be 8 MB or smaller.", 413);
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("multipart/form-data")) {
    return jsonError("Upload a file using the evidence form.", 400);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError("Could not read the uploaded file.", 400);
  }
  const file = form.get("file");
  if (!(file instanceof File)) {
    return jsonError("Choose a screenshot, chat log, or PDF to upload.", 400);
  }
  if (file.size <= 0) {
    return jsonError("The selected file is empty.", 400);
  }
  if (file.size > EVIDENCE_MAX_BYTES) {
    return jsonError("Evidence files must be 8 MB or smaller.", 413);
  }
  const usedBytes = await userAccount(env, authed.profile.userId).getStorageBytes();
  if (usedBytes + file.size > MAX_STORAGE_BYTES_PER_USER) {
    return jsonError(
      "This account has reached its evidence storage cap. Export or stop uploading until space is free.",
      413,
    );
  }

  const filename = safeFilename(file.name);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const detected = detectKind(bytes, file.type, filename);
  if (!detected || !typeMatchesFilename(detected, filename)) {
    return jsonError(
      "That file type is not allowed. Upload a PNG, JPEG, WebP, GIF, PDF, text, CSV, or JSON file.",
      400,
    );
  }

  const evidenceId = crypto.randomUUID();
  const createdAt = Date.now();
  const r2Key = `${prefix}uploads/${evidenceId}/${filename}`;
  try {
    await bucket.put(r2Key, bytes, {
      httpMetadata: { contentType: detected },
    });
  } catch {
    return storageUnavailable();
  }

  const stored = await baitSession(env, sessionId).addEvidence({
    evidenceId,
    kind: "upload",
    r2Key,
    createdAt,
    contentType: detected,
    byteSize: bytes.byteLength,
    filename,
    summary: `Uploaded ${filename}`,
    timelineSummary: `Evidence added: ${filename}`,
  });
  if (!stored) {
    await bucket.delete(r2Key);
    return jsonError("Could not save the evidence record.", 409);
  }
  await userAccount(env, authed.profile.userId).addStorageBytes(bytes.byteLength);
  return json({ evidence: publicEvidence(stored) }, 201);
}

export async function handleDownloadEvidence(
  request: Request,
  env: AppEnv,
  sessionId: string,
  evidenceId: string,
): Promise<Response> {
  const authed = await requireUser(request, env);
  if (authed instanceof Response) {
    return authed;
  }
  const owned = await ownedSession(env, authed.profile.userId, sessionId);
  if (owned instanceof Response) {
    return owned;
  }
  const item = await baitSession(env, sessionId).getEvidence(evidenceId);
  if (!item) {
    return jsonError("Evidence not found", 404);
  }
  const prefix = evidencePrefix(owned.meta.userId, owned.meta.sessionId);
  if (!prefix || (item.r2Key && !item.r2Key.startsWith(prefix))) {
    return jsonError("Evidence not found", 404);
  }

  if (item.kind === "portal_event" && !item.r2Key) {
    const events = await baitSession(env, sessionId).listPortalEvents();
    const event = events.find((entry) => entry.eventId === evidenceId);
    if (!event) {
      return jsonError("Evidence not found", 404);
    }
    const body = JSON.stringify(event);
    return new Response(body, {
      headers: downloadHeaders(item.filename, "application/json", new TextEncoder().encode(body).byteLength),
    });
  }

  const bucket = evidenceBucket(env);
  if (!bucket) {
    return storageUnavailable();
  }
  if (!item.r2Key) {
    return jsonError("Evidence file is missing", 404);
  }
  const object = await bucket.get(item.r2Key);
  if (!object) {
    return jsonError("Evidence file is missing", 404);
  }
  return new Response(object.body, {
    headers: downloadHeaders(item.filename, item.contentType, object.size),
  });
}

export async function handleExportSession(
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
  const [notes, timeline, evidence, portalEvents, persona] = await Promise.all([
    sessionDo.listNotes(),
    sessionDo.listTimeline(),
    sessionDo.listEvidence(),
    sessionDo.listPortalEvents(),
    sessionDo.getPersona(),
  ]);
  const bundle = {
    exportedAt: Date.now(),
    session: {
      sessionId: owned.meta.sessionId,
      institutionId: owned.meta.institutionId,
      hostname: owned.meta.hostname,
      status: owned.meta.status,
      createdAt: owned.meta.createdAt,
      expiresAt: owned.meta.expiresAt,
    },
    persona,
    notes,
    timeline,
    evidence: evidence.map(publicEvidence),
    portalEvents,
  };
  const body = JSON.stringify(bundle, null, 2);
  const filename = `backfire-session-${sessionId.slice(0, 8)}.json`;
  return new Response(body, {
    headers: downloadHeaders(filename, "application/json; charset=utf-8", new TextEncoder().encode(body).byteLength),
  });
}

export async function listSessionEvidence(
  env: AppEnv,
  sessionId: string,
): Promise<{ evidence: EvidenceItem[]; portalEvents: PortalEvent[] }> {
  const sessionDo = baitSession(env, sessionId);
  const [stored, portalEvents] = await Promise.all([sessionDo.listEvidence(), sessionDo.listPortalEvents()]);
  return {
    evidence: stored.map(publicEvidence),
    portalEvents,
  };
}
