import { afterEach, describe, expect, it } from "vitest";
import {
  DASHBOARD_ORIGIN,
  FUTURE_PORTAL_ORIGIN,
  HEARTHWELL_MAIL_ORIGIN,
  PORTAL_APEX_ORIGIN,
  PORTAL_ORIGIN,
  PORTAL_WWW_ORIGIN,
  createSession,
  expectBlank404,
  jsonRequest,
  portalGet,
  portalLogin,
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

describe("Phase 1 portal gate", () => {
  it("shows the Hearthwell sign-in page when no session is mapped", async () => {
    const loginPage = await portalGet("/");
    expect(loginPage.status).toBe(200);
    const loginHtml = await loginPage.text();
    expect(loginHtml).toContain("Hearthwell Credit Union");
    expect(loginHtml).toContain("Username");
    expect(loginHtml).toContain("Member sign in");
    expect(loginHtml).not.toContain("Sign in to Backfire");

    const accounts = await portalGet("/accounts");
    expect(accounts.status).toBe(303);
    expect(accounts.headers.get("location")).toBe("/");

    const failed = await portalLogin("nobody", "wrong-password");
    expect(failed.status).toBe(401);
    const failedHtml = await failed.text();
    expect(failedHtml).toContain("does not match this session");
    expect(failedHtml).toContain('value="nobody"');

    const futureLogin = await portalGet("/", undefined, FUTURE_PORTAL_ORIGIN);
    expect(futureLogin.status).toBe(200);
    expect(await futureLogin.text()).toContain("Hearthwell Credit Union");

    await expectBlank404(await workerFetch("https://online.hearthwellcu.com/"));
  });

  it("shows the Hearthwell sign-in form and rejects a wrong password", async () => {
    const { session } = await startOwnedSession("wrong-password@example.com");

    const loginPage = await portalGet("/");
    expect(loginPage.status).toBe(200);
    const loginHtml = await loginPage.text();
    expect(loginHtml).toContain("Hearthwell Credit Union");
    expect(loginHtml).toContain("Username");
    expect(loginHtml).toContain("Member sign in");
    expect(loginHtml).not.toContain("unlock");

    const failed = await portalLogin(session.bankUsername, "wrong-password");
    expect(failed.status).toBe(401);
    expect(await failed.text()).toContain("does not match this session");

    await expectBlank404(
      await workerFetch(`${PORTAL_ORIGIN}/unlock?token=not-the-real-token`, {
        redirect: "manual",
      }),
    );
    await expectBlank404(
      await workerFetch(`${PORTAL_ORIGIN}/?password=${encodeURIComponent(session.bankPassword)}`, {
        redirect: "manual",
      }),
    );
    const accounts = await portalGet("/accounts");
    expect(accounts.status).toBe(303);
    expect(accounts.headers.get("location")).toBe("/");
  });

  it("shows Hearthwell after a correct username and password", async () => {
    const { user, session } = await startOwnedSession("valid-login@example.com");
    expect(session.hostname).toBe("hearthwell.backfire.app");
    expect(session.bankUsername).toBeTruthy();
    expect(session.bankPassword.length).toBeGreaterThanOrEqual(10);
    expect(JSON.stringify(session)).not.toContain("unlock");

    const workspace = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${session.sessionId}`, {
      cookie: user.cookie,
    });
    const workspaceBody = (await workspace.json()) as {
      session: { bankUsername: string; bankPassword: string; hostname: string };
    };
    expect(workspaceBody.session.bankUsername).toBe(session.bankUsername);
    expect(workspaceBody.session.bankPassword).toBe(session.bankPassword);
    expect(workspaceBody.session.hostname).toBe("hearthwell.backfire.app");

    const login = await portalLogin(session.bankUsername, session.bankPassword);
    expect(login.status).toBe(303);
    expect(login.headers.get("location")).toBe("/accounts");
    const portalCookie = await signInPortal(session.bankUsername, session.bankPassword);

    const accounts = await portalGet("/accounts", portalCookie);
    expect(accounts.status).toBe(200);
    const accountsHtml = await accounts.text();
    expect(accountsHtml).toContain("Hearthwell Credit Union");
    expect(accountsHtml).toContain("Avery Chen");
    expect(accountsHtml).toContain("Everyday Checking");

    const activity = await portalGet("/activity", portalCookie);
    expect(activity.status).toBe(200);
    expect(await activity.text()).toContain("Recent activity");

    const mailLogin = await portalGet("/", portalCookie, HEARTHWELL_MAIL_ORIGIN);
    expect(mailLogin.status).toBe(200);
    expect(await mailLogin.text()).toContain("Hearthwell Inbox");

    const futureLogin = await portalGet("/", undefined, FUTURE_PORTAL_ORIGIN);
    expect(futureLogin.status).toBe(200);
    expect(await futureLogin.text()).toContain("Hearthwell Credit Union");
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

    const portalCookieA = await signInPortal(sessionA.session.bankUsername, sessionA.session.bankPassword);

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

    const staleAccounts = await portalGet("/accounts", portalCookieA);
    expect(staleAccounts.status).toBe(303);
    expect(staleAccounts.headers.get("location")).toBe("/");
    const staleHome = await portalGet("/", portalCookieA);
    expect(staleHome.status).toBe(200);
    const staleHtml = await staleHome.text();
    expect(staleHtml).toContain("Member sign in");
    expect(staleHtml).not.toContain("Avery Chen");
    expect(staleHtml).not.toContain("Blair Ortiz");

    const portalCookieB = await signInPortal(sessionB.bankUsername, sessionB.bankPassword);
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

    const unauthenticatedHome = await portalGet("/");
    expect(unauthenticatedHome.status).toBe(200);
    const unauthenticatedHtml = await unauthenticatedHome.text();
    expect(unauthenticatedHtml).toContain("Hearthwell Credit Union");
    expect(unauthenticatedHtml).not.toContain("Sign in to Backfire");
    expect(unauthenticatedHtml).not.toContain("Operator console");

    for (const path of ["/admin", "/api/me", "/api/sessions", "/api/tools", "/helpers/hosts?os=linux"]) {
      const response = await portalGet(path);
      expect(response.status).toBe(303);
      expect(response.headers.get("location")).toBe("/");
    }

    const { session } = await startOwnedSession("host-isolation@example.com");
    const portalCookie = await signInPortal(session.bankUsername, session.bankPassword);
    const gatedHome = await portalGet("/", portalCookie);
    expect(gatedHome.status).toBe(200);
    const html = await gatedHome.text();
    expect(html).toContain("Hearthwell Credit Union");
    expect(html).not.toContain("Sign in to Backfire");
    expect(html).not.toContain("Operator console");
  });
});
