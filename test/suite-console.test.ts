import { afterEach, describe, expect, it } from "vitest";
import {
  DASHBOARD_ORIGIN,
  createSession,
  jsonRequest,
  revokeSession,
  signInPortal,
  signup,
  workerFetch,
} from "./helpers";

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
  ledger: { member: { displayName: string; memberNumber: string } } | null;
  notes: Array<{ noteId: string; body: string }>;
  timeline: Array<{ kind: string; summary: string }>;
  tools: Array<{ toolId: string; kind: string; status: string }>;
};

async function getWorkspace(cookie: string, sessionId: string): Promise<{ status: number; body: Workspace | { error: string } }> {
  const response = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${sessionId}`, { cookie });
  return { status: response.status, body: (await response.json()) as Workspace | { error: string } };
}

describe("Operator console catalog and workspace", () => {
  it("serves the operator console shell on the dashboard host", async () => {
    const dashboard = await workerFetch(`${DASHBOARD_ORIGIN}/`);
    expect(dashboard.status).toBe(200);
    const html = await dashboard.text();
    expect(html).toContain("Sign in to Backfire");
    expect(html).toContain("Operator console");
    expect(html).toContain("Bait-tool catalog");
    expect(html).toContain("Fake institution");
    expect(html).toContain("Evidence capture");
    expect(html).toContain("Persona kit");
    expect(html).toContain("Bait documents");
    expect(html).toContain("not valid identity documents");
    expect(html).toContain("persona kits, and phone numbers are available");
    expect(html).toContain("Portal event log");
    expect(html).toContain("Bank sign-in");
    expect(html).not.toContain("Unlock link");
    expect(html).toContain("Export session");
    expect(html).toContain("User management");
    expect(html).toContain("Invite codes");
    expect(html).toContain("Audit log");
    expect(html).toContain("Signup is invite-only");
    expect(html).toContain("Generate persona");
    expect(html).toContain("Type a name or generate one");
    expect(html).toContain("Windows bait machine");
    expect(html).toContain("A number provider is not connected.");
    expect(html).toContain('class="session-table"');
    expect(html).toContain(".user-table { min-width: 0; }");
    expect(html).toContain(".session-table, .session-table tbody, .session-table tr, .session-table td { display: block; width: 100%; }");
  });

  it("lists Fake institution as the first available bait tool", async () => {
    const user = await signup("catalog@example.com");
    const response = await jsonRequest(`${DASHBOARD_ORIGIN}/api/tools`, { cookie: user.cookie });
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      tools: Array<{ id: string; name: string; availability: string }>;
    };
    expect(body.tools[0]).toMatchObject({
      id: "fake-institution",
      name: "Fake institution",
      availability: "available",
    });
    expect(body.tools.find((tool) => tool.id === "bait-sites")).toBeUndefined();
    expect(body.tools.find((tool) => tool.id === "evidence")).toMatchObject({
      name: "Evidence capture",
      availability: "available",
    });
    expect(body.tools.find((tool) => tool.id === "persona")).toMatchObject({
      name: "Persona kit",
      availability: "available",
    });
    expect(body.tools.find((tool) => tool.id === "phone-line")).toMatchObject({
      name: "Phone number",
      availability: "available",
    });
    expect(body.tools.filter((tool) => tool.availability === "available")).toHaveLength(4);
  });

  it("rejects unauthenticated catalog, notes, and workspace reads", async () => {
    const tools = await jsonRequest(`${DASHBOARD_ORIGIN}/api/tools`);
    expect(tools.status).toBe(401);

    const { session } = await startOwnedSession("unauth-workspace@example.com");
    const workspace = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${session.sessionId}`);
    expect(workspace.status).toBe(401);
    const notes = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${session.sessionId}/notes`, {
      method: "POST",
      body: { body: "should not save" },
    });
    expect(notes.status).toBe(401);
  });
});

describe("Session notes, timeline, and tenant isolation", () => {
  it("records create, portal login, ledger edit, and revoke", async () => {
    const { user, session } = await startOwnedSession("timeline@example.com");

    const created = await getWorkspace(user.cookie, session.sessionId);
    expect(created.status).toBe(200);
    const createdBody = created.body as Workspace;
    expect(createdBody.tools).toEqual([
      expect.objectContaining({ toolId: "fake-institution", kind: "fake-institution", status: "attached" }),
    ]);
    expect(createdBody.tools).toHaveLength(1);
    expect(createdBody.timeline.map((event) => event.kind)).toEqual(["session_created"]);
    expect(createdBody.notes).toEqual([]);

    await signInPortal(session.bankUsername, session.bankPassword);

    const ledgerSave = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${session.sessionId}/ledger`, {
      method: "PUT",
      cookie: user.cookie,
      body: {
        member: { displayName: "Avery Chen", memberNumber: "HW-10482" },
        accounts: [
          {
            accountId: "chk-1001",
            kind: "checking",
            nickname: "Everyday Checking",
            balanceCents: 248_317,
          },
        ],
        transactions: [],
      },
    });
    expect(ledgerSave.status).toBe(200);

    const afterWork = (await getWorkspace(user.cookie, session.sessionId)).body as Workspace;
    expect(afterWork.timeline.map((event) => event.kind)).toEqual([
      "session_created",
      "portal_login",
      "ledger_edit",
    ]);

    await revokeSession(user.cookie, session.sessionId);
    activeSessions.pop();

    const revoked = (await getWorkspace(user.cookie, session.sessionId)).body as Workspace;
    expect(revoked.session.status).toBe("revoked");
    expect(revoked.ledger).toBeNull();
    expect(revoked.tools.every((tool) => tool.status === "revoked")).toBe(true);
    expect(revoked.timeline.map((event) => event.kind)).toEqual([
      "session_created",
      "portal_login",
      "ledger_edit",
      "session_revoked",
    ]);
  });

  it("keeps notes private to the owning user", async () => {
    const owner = await startOwnedSession("notes-owner@example.com");
    const saved = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${owner.session.sessionId}/notes`, {
      method: "POST",
      cookie: owner.user.cookie,
      body: { body: "Caller asked about a held transfer." },
    });
    expect(saved.status).toBe(201);

    const ownerView = (await getWorkspace(owner.user.cookie, owner.session.sessionId)).body as Workspace;
    expect(ownerView.notes.map((note) => note.body)).toEqual(["Caller asked about a held transfer."]);

    const stranger = await signup("notes-stranger@example.com");
    const stolen = await getWorkspace(stranger.cookie, owner.session.sessionId);
    expect(stolen.status).toBe(404);
    expect(stolen.body).toEqual({ error: "Session not found" });

    const stolenWrite = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${owner.session.sessionId}/notes`, {
      method: "POST",
      cookie: stranger.cookie,
      body: { body: "Stolen note" },
    });
    expect(stolenWrite.status).toBe(404);

    const stillOwner = (await getWorkspace(owner.user.cookie, owner.session.sessionId)).body as Workspace;
    expect(stillOwner.notes.map((note) => note.body)).toEqual(["Caller asked about a held transfer."]);
  });

  it("does not expose another user's notes through admin session metadata", async () => {
    const owner = await startOwnedSession("notes-admin-owner@example.com");
    await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${owner.session.sessionId}/notes`, {
      method: "POST",
      cookie: owner.user.cookie,
      body: { body: "Private operator note" },
    });

    const admin = await signup("notes-admin@example.com");
    const adminRead = await jsonRequest(`${DASHBOARD_ORIGIN}/api/admin/users/${owner.user.userId}`, {
      cookie: admin.cookie,
    });
    expect(adminRead.status).toBe(403);

    const ownerAdminPath = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${owner.session.sessionId}`, {
      cookie: admin.cookie,
    });
    expect(ownerAdminPath.status).toBe(404);
  });
});
