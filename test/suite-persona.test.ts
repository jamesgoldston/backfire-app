import { afterEach, describe, expect, it } from "vitest";
import {
  DASHBOARD_ORIGIN,
  createSession,
  jsonRequest,
  portalGet,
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

type Persona = {
  displayName: string;
  address: string;
  occupation: string;
  memberNumber: string;
  phoneAlias: string;
};

type Workspace = {
  session: { sessionId: string; status: string };
  ledger: { member: { displayName: string; memberNumber: string } } | null;
  persona: Persona | null;
  documents: Array<{ kind: string; title: string; filename: string; fictional: boolean }>;
  timeline: Array<{ kind: string; summary: string }>;
};

async function getWorkspace(cookie: string, sessionId: string): Promise<Workspace> {
  const response = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${sessionId}`, { cookie });
  expect(response.status).toBe(200);
  return (await response.json()) as Workspace;
}

const UPDATED_PERSONA: Persona = {
  displayName: "Jordan Hale",
  address: "22 Cedar Lane, Millhaven, OR 97000",
  occupation: "Night baker",
  memberNumber: "HW-22019",
  phoneAlias: "555-0199",
};

describe("Persona kits and fictional bait documents", () => {
  it("seeds a session persona from the Hearthwell ledger", async () => {
    const { user, session } = await startOwnedSession("persona-seed@example.com");
    const workspace = await getWorkspace(user.cookie, session.sessionId);
    expect(workspace.persona).toEqual({
      displayName: "Avery Chen",
      address: "418 Willow Court, Millhaven, OR 97000",
      occupation: "Library clerk",
      memberNumber: "HW-10482",
      phoneAlias: "555-0148",
    });
    expect(workspace.ledger?.member).toEqual({
      displayName: "Avery Chen",
      memberNumber: "HW-10482",
    });
    expect(workspace.documents.map((item) => item.kind)).toEqual([
      "welcome",
      "statement",
      "invoice",
      "shipping",
    ]);
    expect(workspace.documents.every((item) => item.fictional)).toBe(true);
  });

  it("saves a persona and reuses the name and member number on the Hearthwell ledger", async () => {
    const { user, session } = await startOwnedSession("persona-save@example.com");
    const saved = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${session.sessionId}/persona`, {
      method: "PUT",
      cookie: user.cookie,
      body: UPDATED_PERSONA,
    });
    expect(saved.status).toBe(200);
    const body = (await saved.json()) as {
      persona: Persona;
      ledger: { member: { displayName: string; memberNumber: string } };
    };
    expect(body.persona).toEqual(UPDATED_PERSONA);
    expect(body.ledger.member).toEqual({
      displayName: "Jordan Hale",
      memberNumber: "HW-22019",
    });

    const workspace = await getWorkspace(user.cookie, session.sessionId);
    expect(workspace.persona).toEqual(UPDATED_PERSONA);
    expect(workspace.ledger?.member.memberNumber).toBe("HW-22019");
    expect(workspace.timeline.map((event) => event.kind)).toContain("persona_edit");

    const portalCookie = await signInPortal(session.bankUsername, session.bankPassword);
    const accounts = await portalGet("/accounts", portalCookie);
    expect(accounts.status).toBe(200);
    expect(await accounts.text()).toContain("Jordan Hale");
  });

  it("keeps persona identity in sync when the ledger member is edited", async () => {
    const { user, session } = await startOwnedSession("persona-ledger-sync@example.com");
    const ledgerSave = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${session.sessionId}/ledger`, {
      method: "PUT",
      cookie: user.cookie,
      body: {
        member: { displayName: "Riley Moss", memberNumber: "HW-33001" },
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
    const workspace = await getWorkspace(user.cookie, session.sessionId);
    expect(workspace.persona).toMatchObject({
      displayName: "Riley Moss",
      memberNumber: "HW-33001",
      address: "418 Willow Court, Millhaven, OR 97000",
      occupation: "Library clerk",
      phoneAlias: "555-0148",
    });
  });

  it("downloads original fictional PDFs that stay inside the session", async () => {
    const { user, session } = await startOwnedSession("persona-docs@example.com");
    await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${session.sessionId}/persona`, {
      method: "PUT",
      cookie: user.cookie,
      body: UPDATED_PERSONA,
    });

    for (const kind of ["welcome", "statement", "invoice", "shipping"] as const) {
      const download = await workerFetch(
        `${DASHBOARD_ORIGIN}/api/sessions/${session.sessionId}/documents/${kind}`,
        { headers: { cookie: user.cookie, "cf-connecting-ip": "203.0.113.90" } },
      );
      expect(download.status).toBe(200);
      expect(download.headers.get("content-type")).toBe("application/pdf");
      expect(download.headers.get("cache-control")).toBe("no-store");
      expect(download.headers.get("content-disposition")).toContain("fictional-");
      const bytes = new Uint8Array(await download.arrayBuffer());
      const text = new TextDecoder().decode(bytes);
      expect(text.startsWith("%PDF-1.4")).toBe(true);
      expect(text).toContain("FICTIONAL BAIT DOCUMENT");
      expect(text).toContain("Not a valid identity document");
      expect(text).toContain("Jordan Hale");
      expect(text).toContain("HW-22019");
      expect(text).not.toContain("?");
      expect(text).not.toMatch(/Chase|Wells Fargo|Bank of America|Social Security|Internal Revenue/i);
    }
  });

  it("rejects unauthenticated persona writes and document downloads", async () => {
    const { session } = await startOwnedSession("persona-unauth@example.com");
    const unauthSave = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${session.sessionId}/persona`, {
      method: "PUT",
      body: UPDATED_PERSONA,
    });
    expect(unauthSave.status).toBe(401);

    const unauthDownload = await workerFetch(
      `${DASHBOARD_ORIGIN}/api/sessions/${session.sessionId}/documents/welcome`,
    );
    expect(unauthDownload.status).toBe(401);
  });

  it("keeps personas and documents isolated to the owning user", async () => {
    const owner = await startOwnedSession("persona-owner@example.com");
    const stranger = await signup("persona-stranger@example.com");

    const stolenSave = await jsonRequest(
      `${DASHBOARD_ORIGIN}/api/sessions/${owner.session.sessionId}/persona`,
      {
        method: "PUT",
        cookie: stranger.cookie,
        body: UPDATED_PERSONA,
      },
    );
    expect(stolenSave.status).toBe(404);

    const stolenDownload = await workerFetch(
      `${DASHBOARD_ORIGIN}/api/sessions/${owner.session.sessionId}/documents/statement`,
      { headers: { cookie: stranger.cookie, "cf-connecting-ip": "203.0.113.91" } },
    );
    expect(stolenDownload.status).toBe(404);

    const ownerView = await getWorkspace(owner.user.cookie, owner.session.sessionId);
    expect(ownerView.persona?.displayName).toBe("Avery Chen");
  });

  it("does not serve persona documents on the portal host", async () => {
    const { session } = await startOwnedSession("persona-portal-host@example.com");
    const documentOnPortal = await portalGet(`/api/sessions/${session.sessionId}/documents/welcome`);
    expect(documentOnPortal.status).toBe(303);
    expect(documentOnPortal.headers.get("location")).toBe("/");
    expect(await documentOnPortal.text()).not.toContain("FICTIONAL BAIT DOCUMENT");
    const personaOnPortal = await portalGet(`/api/sessions/${session.sessionId}/persona`);
    expect(personaOnPortal.status).toBe(303);
    expect(personaOnPortal.headers.get("location")).toBe("/");
  });

  it("keeps persona and documents readable after revoke and rejects further edits", async () => {
    const { user, session } = await startOwnedSession("persona-closed@example.com");
    await revokeSession(user.cookie, session.sessionId);
    activeSessions.pop();

    const workspace = await getWorkspace(user.cookie, session.sessionId);
    expect(workspace.session.status).toBe("revoked");
    expect(workspace.ledger).toBeNull();
    expect(workspace.persona?.displayName).toBe("Avery Chen");
    expect(workspace.documents).toHaveLength(4);

    const download = await workerFetch(
      `${DASHBOARD_ORIGIN}/api/sessions/${session.sessionId}/documents/invoice`,
      { headers: { cookie: user.cookie, "cf-connecting-ip": "203.0.113.92" } },
    );
    expect(download.status).toBe(200);

    const blocked = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${session.sessionId}/persona`, {
      method: "PUT",
      cookie: user.cookie,
      body: UPDATED_PERSONA,
    });
    expect(blocked.status).toBe(409);
  });

  it("rejects incomplete persona fields", async () => {
    const { user, session } = await startOwnedSession("persona-invalid@example.com");
    const rejected = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${session.sessionId}/persona`, {
      method: "PUT",
      cookie: user.cookie,
      body: { displayName: "Jordan Hale" },
    });
    expect(rejected.status).toBe(400);
    expect(await rejected.json()).toEqual({ error: "Address must be 1 to 160 characters" });
  });
});
