import { afterEach, describe, expect, it } from "vitest";
import {
  DASHBOARD_ORIGIN,
  ensureAdmin,
  jsonRequest,
  revokeSession,
  signup,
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

async function startOwnedSession(email: string, body: Record<string, unknown> = {}) {
  const user = await signup(email);
  const response = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions`, {
    method: "POST",
    cookie: user.cookie,
    body: { institutionId: "hearthwell", ...body },
  });
  expect(response.status).toBe(201);
  const session = (await response.json()) as {
    sessionId: string;
    bankUsername: string;
    bankPassword: string;
    persona: { displayName: string };
    phoneNumber: { numberId: string; displayNumber: string } | null;
  };
  activeSessions.push({ cookie: user.cookie, sessionId: session.sessionId });
  return { user, session };
}

describe("Session create names, machine option, and phone numbers", () => {
  it("generates a persona when the operator does not type a name", async () => {
    const { user, session } = await startOwnedSession("generated-name@example.com");
    expect(session.persona.displayName.length).toBeGreaterThan(1);
    const workspace = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${session.sessionId}`, {
      cookie: user.cookie,
    });
    const body = (await workspace.json()) as {
      persona: { displayName: string };
      session: { bankUsername: string; bankPassword: string };
    };
    expect(body.persona.displayName).toBe(session.persona.displayName);
    expect(body.session.bankUsername).toBeTruthy();
    expect(body.session.bankPassword.length).toBeGreaterThanOrEqual(10);
  });

  it("saves a typed persona name on the session", async () => {
    const { user, session } = await startOwnedSession("typed-name@example.com", {
      persona: {
        displayName: "Morgan Ellis",
        address: "19 Pine Terrace, Redfern, WA 98000",
        occupation: "Print shop clerk",
        memberNumber: "HW-44110",
        phoneAlias: "555-0177",
      },
    });
    expect(session.persona.displayName).toBe("Morgan Ellis");
    const workspace = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${session.sessionId}`, {
      cookie: user.cookie,
    });
    const body = (await workspace.json()) as {
      persona: { displayName: string };
      ledger: { member: { displayName: string } };
    };
    expect(body.persona.displayName).toBe("Morgan Ellis");
    expect(body.ledger.member.displayName).toBe("Morgan Ellis");
  });

  it("records the Windows machine option without claiming a machine is running", async () => {
    const { user, session } = await startOwnedSession("machine-option@example.com", { useMachine: true });
    const workspace = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${session.sessionId}`, {
      cookie: user.cookie,
    });
    const body = (await workspace.json()) as {
      tools: Array<{ kind: string; status: string; config: { running?: boolean; setup?: string } }>;
    };
    const machine = body.tools.find((tool) => tool.kind === "machine");
    expect(machine).toMatchObject({
      status: "not_setup",
      config: { running: false, setup: "not_configured" },
    });
  });

  it("assigns a generated number, blocks live SMS, and keeps reuse on the owning account", async () => {
    const owner = await startOwnedSession("number-owner@example.com", { generateNumber: true });
    expect(owner.session.phoneNumber?.displayNumber).toMatch(/^555-01/);

    const listed = await jsonRequest(`${DASHBOARD_ORIGIN}/api/numbers`, { cookie: owner.user.cookie });
    expect(listed.status).toBe(200);
    const listedBody = (await listed.json()) as {
      numbers: Array<{ numberId: string }>;
      provider: { connected: boolean; message: string };
    };
    expect(listedBody.provider).toMatchObject({
      connected: false,
      message: "A number provider is not connected.",
    });
    expect(listedBody.numbers.map((item) => item.numberId)).toContain(owner.session.phoneNumber?.numberId);

    const send = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${owner.session.sessionId}/sms`, {
      method: "POST",
      cookie: owner.user.cookie,
      body: { to: "555-0199", body: "Checking in" },
    });
    expect(send.status).toBe(503);
    expect(await send.json()).toMatchObject({ error: "A number provider is not connected." });

    const history = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${owner.session.sessionId}/sms`, {
      cookie: owner.user.cookie,
    });
    const historyBody = (await history.json()) as { messages: Array<{ status: string; body: string }> };
    expect(historyBody.messages).toEqual(
      expect.arrayContaining([expect.objectContaining({ status: "blocked", body: "Checking in" })]),
    );

    await revokeSession(owner.user.cookie, owner.session.sessionId);
    activeSessions.pop();

    const reused = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions`, {
      method: "POST",
      cookie: owner.user.cookie,
      body: { institutionId: "coppervale", numberId: owner.session.phoneNumber?.numberId },
    });
    expect(reused.status).toBe(201);
    const reusedBody = (await reused.json()) as { sessionId: string; phoneNumber: { numberId: string } };
    activeSessions.push({ cookie: owner.user.cookie, sessionId: reusedBody.sessionId });
    expect(reusedBody.phoneNumber.numberId).toBe(owner.session.phoneNumber?.numberId);
  });

  it("does not let a second user see or send from the first user's number", async () => {
    const owner = await startOwnedSession("number-a@example.com", { generateNumber: true });
    const stranger = await signup("number-b@example.com");

    const strangerList = await jsonRequest(`${DASHBOARD_ORIGIN}/api/numbers`, { cookie: stranger.cookie });
    const strangerBody = (await strangerList.json()) as { numbers: Array<{ numberId: string }> };
    expect(strangerBody.numbers.map((item) => item.numberId)).not.toContain(owner.session.phoneNumber?.numberId);

    const stolenCreate = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions`, {
      method: "POST",
      cookie: stranger.cookie,
      body: { institutionId: "wispwell", numberId: owner.session.phoneNumber?.numberId },
    });
    expect(stolenCreate.status).toBe(403);

    const stolenSend = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${owner.session.sessionId}/sms`, {
      method: "POST",
      cookie: stranger.cookie,
      body: { to: "555-0100", body: "Should not send" },
    });
    expect(stolenSend.status).toBe(404);

    const stolenRead = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${owner.session.sessionId}/sms`, {
      cookie: stranger.cookie,
    });
    expect(stolenRead.status).toBe(404);
  });

  it("does not let the admin use another user's number", async () => {
    const owner = await startOwnedSession("number-admin-owner@example.com", { generateNumber: true });
    const admin = await ensureAdmin();
    const adminList = await jsonRequest(`${DASHBOARD_ORIGIN}/api/numbers`, { cookie: admin.cookie });
    const adminBody = (await adminList.json()) as { numbers: Array<{ numberId: string }> };
    expect(adminBody.numbers.map((item) => item.numberId)).not.toContain(owner.session.phoneNumber?.numberId);

    const adminUse = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions`, {
      method: "POST",
      cookie: admin.cookie,
      body: { institutionId: "coppervale", numberId: owner.session.phoneNumber?.numberId },
    });
    expect(adminUse.status).toBe(403);
  });

  it("blocks inbound SMS while no provider is connected", async () => {
    const inbound = await jsonRequest(`${DASHBOARD_ORIGIN}/api/provider/sms`, {
      method: "POST",
      body: { to: "+1555010000", from: "+1555010001", body: "hello" },
    });
    expect(inbound.status).toBe(503);
    expect(await inbound.json()).toEqual({ error: "A number provider is not connected." });
  });
});
