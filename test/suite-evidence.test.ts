import { afterEach, describe, expect, it } from "vitest";
import {
  DASHBOARD_ORIGIN,
  PORTAL_ORIGIN,
  createSession,
  expectBlank404,
  jsonRequest,
  portalGet,
  revokeSession,
  signInPortal,
  signup,
  uploadEvidence,
  workerFetch,
} from "./helpers";

const PNG_1X1 = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52, 0x00,
  0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89, 0x00,
  0x00, 0x00, 0x0a, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00, 0x05, 0x00, 0x01,
  0x0d, 0x0a, 0x2d, 0xb4, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
]);

const activeSessions: Array<{ cookie: string; sessionId: string }> = [];

afterEach(async () => {
  while (activeSessions.length > 0) {
    const current = activeSessions.pop();
    if (!current) {
      break;
    }
    try {
      await revokeSession(current.cookie, current.sessionId);
    } catch {
      // Session may already be revoked by the test.
    }
  }
});

async function startOwnedSession(email: string) {
  const user = await signup(email);
  const session = await createSession(user.cookie);
  activeSessions.push({ cookie: user.cookie, sessionId: session.sessionId });
  return { user, session };
}

type Workspace = {
  session: { sessionId: string; status: string };
  notes: Array<{ body: string }>;
  timeline: Array<{ kind: string; summary: string }>;
  evidence: Array<{
    evidenceId: string;
    kind: string;
    filename: string;
    contentType: string;
    byteSize: number;
    r2Key?: string;
  }>;
  portalEvents: Array<{ kind: string; path: string; summary: string }>;
};

async function getWorkspace(cookie: string, sessionId: string): Promise<Workspace> {
  const response = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${sessionId}`, { cookie });
  expect(response.status).toBe(200);
  return (await response.json()) as Workspace;
}

describe("Evidence capture, portal log, and export", () => {
  it("starts with empty evidence and portal-event states", async () => {
    const { user, session } = await startOwnedSession("evidence-empty@example.com");
    const workspace = await getWorkspace(user.cookie, session.sessionId);
    expect(workspace.evidence).toEqual([]);
    expect(workspace.portalEvents).toEqual([]);
  });

  it("uploads a screenshot, lists it for the owner, and downloads it with the dashboard cookie", async () => {
    const { user, session } = await startOwnedSession("evidence-upload@example.com");
    const uploaded = await uploadEvidence(user.cookie, session.sessionId, "bait-screen.png", PNG_1X1, "image/png");
    expect(uploaded.status).toBe(201);
    const body = (await uploaded.json()) as {
      evidence: { evidenceId: string; filename: string; kind: string; r2Key?: string };
    };
    expect(body.evidence).toMatchObject({ filename: "bait-screen.png", kind: "upload" });
    expect(body.evidence.r2Key).toBeUndefined();
    expect(JSON.stringify(body)).not.toMatch(/r2\.dev|backfire-assets|users\//);

    const workspace = await getWorkspace(user.cookie, session.sessionId);
    expect(workspace.evidence.filter((item) => item.kind === "upload")).toEqual([
      expect.objectContaining({ filename: "bait-screen.png", contentType: "image/png" }),
    ]);
    expect(workspace.timeline.map((event) => event.kind)).toContain("evidence_added");
    expect(JSON.stringify(workspace)).not.toMatch(/r2\.dev|users\//);

    const download = await workerFetch(
      `${DASHBOARD_ORIGIN}/api/sessions/${session.sessionId}/evidence/${body.evidence.evidenceId}`,
      { headers: { cookie: user.cookie, "cf-connecting-ip": "203.0.113.80" } },
    );
    expect(download.status).toBe(200);
    expect(download.headers.get("content-type")).toBe("image/png");
    expect(download.headers.get("content-disposition")).toContain("bait-screen.png");
    expect(download.headers.get("cache-control")).toBe("no-store");
    expect(new Uint8Array(await download.arrayBuffer())).toEqual(PNG_1X1);
  });

  it("rejects unauthenticated uploads and downloads", async () => {
    const { user, session } = await startOwnedSession("evidence-unauth@example.com");
    const uploaded = await uploadEvidence(user.cookie, session.sessionId, "note.txt", new TextEncoder().encode("chat log"), "text/plain");
    expect(uploaded.status).toBe(201);
    const evidenceId = ((await uploaded.json()) as { evidence: { evidenceId: string } }).evidence.evidenceId;

    const unauthUpload = await uploadEvidence("", session.sessionId, "note.txt", new TextEncoder().encode("nope"), "text/plain");
    expect(unauthUpload.status).toBe(401);

    const unauthDownload = await workerFetch(
      `${DASHBOARD_ORIGIN}/api/sessions/${session.sessionId}/evidence/${evidenceId}`,
    );
    expect(unauthDownload.status).toBe(401);

    const unauthExport = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${session.sessionId}/export`);
    expect(unauthExport.status).toBe(401);
  });

  it("keeps evidence isolated to the owning user", async () => {
    const owner = await startOwnedSession("evidence-owner@example.com");
    const uploaded = await uploadEvidence(
      owner.user.cookie,
      owner.session.sessionId,
      "owner-chat.txt",
      new TextEncoder().encode("private chat export"),
      "text/plain",
    );
    expect(uploaded.status).toBe(201);
    const evidenceId = ((await uploaded.json()) as { evidence: { evidenceId: string } }).evidence.evidenceId;

    const stranger = await signup("evidence-stranger@example.com");
    const stolenList = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${owner.session.sessionId}`, {
      cookie: stranger.cookie,
    });
    expect(stolenList.status).toBe(404);

    const stolenUpload = await uploadEvidence(
      stranger.cookie,
      owner.session.sessionId,
      "stolen.txt",
      new TextEncoder().encode("stolen"),
      "text/plain",
    );
    expect(stolenUpload.status).toBe(404);

    const stolenDownload = await workerFetch(
      `${DASHBOARD_ORIGIN}/api/sessions/${owner.session.sessionId}/evidence/${evidenceId}`,
      { headers: { cookie: stranger.cookie, "cf-connecting-ip": "203.0.113.81" } },
    );
    expect(stolenDownload.status).toBe(404);

    const stolenExport = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${owner.session.sessionId}/export`, {
      cookie: stranger.cookie,
    });
    expect(stolenExport.status).toBe(404);
  });

  it("records portal login, page views, and failed transfers", async () => {
    const { user, session } = await startOwnedSession("evidence-portal@example.com");
    const loginPage = await portalGet("/");
    expect(loginPage.status).toBe(200);
    const portalCookie = await signInPortal(session.bankUsername, session.bankPassword);
    const accounts = await portalGet("/accounts", portalCookie);
    expect(accounts.status).toBe(200);
    const transferPage = await portalGet("/transfer", portalCookie);
    expect(transferPage.status).toBe(200);
    const failed = await workerFetch(`${PORTAL_ORIGIN}/transfer`, {
      method: "POST",
      redirect: "manual",
      headers: {
        cookie: portalCookie,
        "content-type": "application/x-www-form-urlencoded",
        "cf-connecting-ip": "203.0.113.82",
      },
      body: new URLSearchParams({
        accountId: "chk-1001",
        amount: "25.00",
        recipient: "outside recipient",
      }).toString(),
    });
    expect(failed.status).toBe(200);

    const workspace = await getWorkspace(user.cookie, session.sessionId);
    expect(workspace.portalEvents.map((event) => event.kind)).toEqual([
      "page_view",
      "login",
      "page_view",
      "page_view",
      "transfer_failed",
    ]);
    expect(workspace.evidence.some((item) => item.kind === "portal_event")).toBe(true);
  });

  it("exports notes, timeline, and evidence metadata without public URLs", async () => {
    const { user, session } = await startOwnedSession("evidence-export@example.com");
    await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${session.sessionId}/notes`, {
      method: "POST",
      cookie: user.cookie,
      body: { body: "Saved a screenshot after the held transfer." },
    });
    const uploaded = await uploadEvidence(
      user.cookie,
      session.sessionId,
      "held-transfer.pdf",
      new TextEncoder().encode("%PDF-1.4 evidence"),
      "application/pdf",
    );
    expect(uploaded.status).toBe(201);

    const exported = await workerFetch(`${DASHBOARD_ORIGIN}/api/sessions/${session.sessionId}/export`, {
      headers: { cookie: user.cookie, "cf-connecting-ip": "203.0.113.83" },
    });
    expect(exported.status).toBe(200);
    expect(exported.headers.get("content-disposition")).toContain("backfire-session-");
    expect(exported.headers.get("cache-control")).toBe("no-store");
    const bundle = (await exported.json()) as {
      notes: Array<{ body: string }>;
      timeline: Array<{ kind: string }>;
      evidence: Array<{ filename: string; kind: string; r2Key?: string }>;
      portalEvents: unknown[];
    };
    expect(bundle.notes.map((note) => note.body)).toEqual(["Saved a screenshot after the held transfer."]);
    expect(bundle.timeline.map((event) => event.kind)).toContain("evidence_added");
    expect(bundle.evidence).toEqual([
      expect.objectContaining({ filename: "held-transfer.pdf", kind: "upload" }),
    ]);
    expect(bundle.evidence[0]?.r2Key).toBeUndefined();
    expect(JSON.stringify(bundle)).not.toMatch(/r2\.dev|https?:\/\/[^"]*evidence/);
  });

  it("rejects executable uploads and does not serve evidence on the portal host", async () => {
    const { user, session } = await startOwnedSession("evidence-reject@example.com");
    const rejected = await uploadEvidence(
      user.cookie,
      session.sessionId,
      "toolkit.exe",
      Uint8Array.from([0x4d, 0x5a, 0x90, 0x00]),
      "application/octet-stream",
    );
    expect(rejected.status).toBe(400);
    expect(await rejected.json()).toEqual({
      error: "That file type is not allowed. Upload a PNG, JPEG, WebP, GIF, PDF, text, CSV, or JSON file.",
    });

    const evidenceOnPortal = await portalGet(`/api/sessions/${session.sessionId}/evidence`);
    expect(evidenceOnPortal.status).toBe(303);
    expect(evidenceOnPortal.headers.get("location")).toBe("/");
    expect(await evidenceOnPortal.text()).not.toContain("held-transfer");
    const exportOnPortal = await portalGet(`/api/sessions/${session.sessionId}/export`);
    expect(exportOnPortal.status).toBe(303);
    expect(exportOnPortal.headers.get("location")).toBe("/");
  });
});
