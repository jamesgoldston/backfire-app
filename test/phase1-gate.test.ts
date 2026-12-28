import { afterEach, describe, expect, it } from "vitest";
import {
  DASHBOARD_ORIGIN,
  PORTAL_APEX_ORIGIN,
  PORTAL_ORIGIN,
  PORTAL_WWW_ORIGIN,
  createSession,
  expectBlank404,
  jsonRequest,
  portalGet,
  portalLogin,
  revokeSession,
  signup,
  unlockPortal,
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

describe("Phase 1 portal gate", () => {
  it("returns a blank 404 for an unauthenticated portal request", async () => {
    await expectBlank404(await portalGet("/"));
    await expectBlank404(await portalGet("/accounts"));
    await expectBlank404(await portalGet("/", undefined, PORTAL_APEX_ORIGIN));
    await expectBlank404(await portalGet("/", undefined, PORTAL_WWW_ORIGIN));
    await expectBlank404(await workerFetch("https://online.hearthwellcu.com/"));
  });

  it("returns a blank 404 for a wrong unlock or portal token", async () => {
    const { session } = await startOwnedSession("wrong-token@example.com");

    await expectBlank404(
      await workerFetch(`${PORTAL_ORIGIN}/unlock?token=not-the-real-token`, {
        redirect: "manual",
      }),
    );
    await expectBlank404(await portalGet("/", "bf_portal=totally-wrong-token"));
    await expectBlank404(
      await workerFetch(`${PORTAL_ORIGIN}/?token=${encodeURIComponent(session.unlockToken)}`, {
        redirect: "manual",
      }),
    );
  });

  it("shows Hearthwell after a valid unlock token", async () => {
    const { session } = await startOwnedSession("valid-token@example.com");
    expect(session.unlockUrl).toContain("https://hearthwellcu.com/unlock");
    expect(session.unlockUrl).not.toContain("online.hearthwellcu.com");
    const portalCookie = await unlockPortal(session.unlockToken);

    const loginPage = await portalGet("/", portalCookie);
    expect(loginPage.status).toBe(200);
    const loginHtml = await loginPage.text();
    expect(loginHtml).toContain("Hearthwell Credit Union");
    expect(loginHtml).toContain("Member sign in");

    const login = await portalLogin(portalCookie, "HW-10482");
    expect(login.status).toBe(303);
    expect(login.headers.get("location")).toBe("/accounts");

    const accounts = await portalGet("/accounts", portalCookie);
    expect(accounts.status).toBe(200);
    const accountsHtml = await accounts.text();
    expect(accountsHtml).toContain("Hearthwell Credit Union");
    expect(accountsHtml).toContain("Avery Chen");
    expect(accountsHtml).toContain("Everyday Checking");

    const wwwLogin = await portalGet("/", portalCookie, PORTAL_WWW_ORIGIN);
    expect(wwwLogin.status).toBe(200);
    expect(await wwwLogin.text()).toContain("Hearthwell Credit Union");
  });
});

describe("Phase 1 session isolation", () => {
  it("does not let session A read session B ledger", async () => {
    const sessionA = await startOwnedSession("session-a@example.com");
    const ledgerA = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${sessionA.session.sessionId}`, {
      cookie: sessionA.user.cookie,
    });
    expect(ledgerA.status).toBe(200);
    const bodyA = (await ledgerA.json()) as {
      ledger: { member: { displayName: string; memberNumber: string } };
    };
    expect(bodyA.ledger.member.displayName).toBe("Avery Chen");

    const userB = await signup("session-b@example.com");
    const stolen = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${sessionA.session.sessionId}`, {
      cookie: userB.cookie,
    });
    expect(stolen.status).toBe(404);
    expect(await stolen.json()).toEqual({ error: "Session not found" });

    const stolenWrite = await jsonRequest(
      `${DASHBOARD_ORIGIN}/api/sessions/${sessionA.session.sessionId}/ledger`,
      {
        method: "PUT",
        cookie: userB.cookie,
        body: {
          member: { displayName: "Stolen Member", memberNumber: "HW-00000" },
          accounts: [
            {
              accountId: "chk-1001",
              kind: "checking",
              nickname: "Stolen Checking",
              balanceCents: 1,
            },
          ],
          transactions: [],
        },
      },
    );
    expect(stolenWrite.status).toBe(404);

    const portalCookieA = await unlockPortal(sessionA.session.unlockToken);
    await portalLogin(portalCookieA, "HW-10482");

    await revokeSession(sessionA.user.cookie, sessionA.session.sessionId);
    activeSessions.pop();

    const sessionB = await createSession(userB.cookie);
    activeSessions.push({ cookie: userB.cookie, sessionId: sessionB.sessionId });

    const updateB = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${sessionB.sessionId}/ledger`, {
      method: "PUT",
      cookie: userB.cookie,
      body: {
        member: { displayName: "Blair Ortiz", memberNumber: "HW-20991" },
        accounts: [
          {
            accountId: "chk-9001",
            kind: "checking",
            nickname: "Session B Checking",
            balanceCents: 555_00,
          },
        ],
        transactions: [],
      },
    });
    expect(updateB.status).toBe(200);

    await expectBlank404(await portalGet("/accounts", portalCookieA));

    const portalCookieB = await unlockPortal(sessionB.unlockToken);
    await portalLogin(portalCookieB, "HW-20991");
    const accountsB = await portalGet("/accounts", portalCookieB);
    expect(accountsB.status).toBe(200);
    const htmlB = await accountsB.text();
    expect(htmlB).toContain("Blair Ortiz");
    expect(htmlB).toContain("Session B Checking");
    expect(htmlB).not.toContain("Avery Chen");
    expect(htmlB).not.toContain("Everyday Checking");

    const stillStolen = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${sessionB.sessionId}`, {
      cookie: sessionA.user.cookie,
    });
    expect(stillStolen.status).toBe(404);
  });
});

describe("Phase 1 host isolation", () => {
  it("does not serve the dashboard on the institution host", async () => {
    const dashboard = await workerFetch(`${DASHBOARD_ORIGIN}/`);
    expect(dashboard.status).toBe(200);
    expect(await dashboard.text()).toContain("Sign in to Backfire");

    await expectBlank404(await portalGet("/"));
    await expectBlank404(await portalGet("/admin"));
    await expectBlank404(await portalGet("/api/me"));
    await expectBlank404(await portalGet("/api/sessions"));
    await expectBlank404(await portalGet("/api/tools"));
    await expectBlank404(await portalGet("/helpers/hosts?os=linux"));

    const { session } = await startOwnedSession("host-isolation@example.com");
    const portalCookie = await unlockPortal(session.unlockToken);
    const gatedHome = await portalGet("/", portalCookie);
    expect(gatedHome.status).toBe(200);
    const html = await gatedHome.text();
    expect(html).toContain("Hearthwell Credit Union");
    expect(html).not.toContain("Sign in to Backfire");
    expect(html).not.toContain("Operator console");
  });
});
