import { afterEach, describe, expect, it } from "vitest";
import {
  COPPERVALE_ORIGIN,
  DASHBOARD_ORIGIN,
  REMOVED_MAIL_HELP_ORIGINS,
  WISPWELL_ORIGIN,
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

async function startOwnedSession(email: string, institutionId = "hearthwell") {
  const user = await signup(email);
  const session = await createSession(user.cookie, institutionId);
  activeSessions.push({ cookie: user.cookie, sessionId: session.sessionId });
  return { user, session };
}

function expectWhiteLabelBankHtml(html: string, institutionName: string) {
  expect(html).toContain(institutionName);
  expect(html).not.toContain("Backfire");
  expect(html).not.toContain("Operator console");
  expect(html).not.toContain("fictional");
  expect(html).not.toContain("bait session");
  expect(html).not.toContain("Inbox");
  expect(html).not.toContain("mail.");
  expect(html).not.toContain("help.");
  expect(html).not.toMatch(/href="[^"]*(mail|help)\./);
}

describe("Institution catalog", () => {
  it("lists Hearthwell, Coppervale, and Wispwell bank hosts only", async () => {
    const user = await signup("institutions@example.com");
    const response = await jsonRequest(`${DASHBOARD_ORIGIN}/api/institutions`, { cookie: user.cookie });
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      institutions: Array<{ id: string; name: string; hostname: string; hostnames?: string[] }>;
    };
    expect(body.institutions.map((item) => item.id)).toEqual(["hearthwell", "coppervale", "wispwell"]);
    expect(body.institutions.map((item) => item.name)).toEqual([
      "Hearthwell Credit Union",
      "Coppervale Credit Union",
      "Wispwell Bank",
    ]);
    expect(body.institutions.map((item) => item.hostname)).toEqual([
      "hearthwell.backfire.app",
      "coppervale.backfire.app",
      "wispwell.backfire.app",
    ]);
    expect(body.institutions.flatMap((item) => item.hostnames ?? [])).toEqual([
      "hearthwell.backfire.app",
      "coppervale.backfire.app",
      "wispwell.backfire.app",
    ]);
    expect(JSON.stringify(body)).not.toContain("hearthwellcu.com");
    expect(JSON.stringify(body)).not.toContain("coppervalecu.com");
    expect(JSON.stringify(body)).not.toContain("wispwellbank.com");
    expect(JSON.stringify(body)).not.toContain("mail.");
    expect(JSON.stringify(body)).not.toContain("help.");
  });
});

describe("Coppervale and Wispwell sign-in", () => {
  it("shows Coppervale and Wispwell sign-in pages when no session is mapped", async () => {
    const coppervale = await portalGet("/", undefined, COPPERVALE_ORIGIN);
    expect(coppervale.status).toBe(200);
    expect(await coppervale.text()).toContain("Coppervale Credit Union");

    const wispwellAccounts = await portalGet("/accounts", undefined, WISPWELL_ORIGIN);
    expect(wispwellAccounts.status).toBe(303);
    expect(wispwellAccounts.headers.get("location")).toBe("/");

    await expectBlank404(await workerFetch("https://online.coppervalecu.com/"));
    await expectBlank404(await workerFetch("https://online.wispwellbank.com/"));
  });

  it("shows Coppervale after a correct username and password and keeps the dashboard off that host", async () => {
    const { user, session } = await startOwnedSession("coppervale@example.com", "coppervale");
    expect(session.hostname).toBe("coppervale.backfire.app");
    expect(session.bankUsername).toBeTruthy();
    expect(JSON.stringify(session)).not.toContain("unlock");

    const loginPage = await portalGet("/", undefined, COPPERVALE_ORIGIN);
    expect(loginPage.status).toBe(200);
    const loginHtml = await loginPage.text();
    expect(loginHtml).toContain("Coppervale Credit Union");
    expect(loginHtml).toContain("Member sign in");
    expect(loginHtml).toContain("Username");
    expect(loginHtml).not.toContain("Hearthwell Credit Union");
    expectWhiteLabelBankHtml(loginHtml, "Coppervale Credit Union");
    expect(loginHtml).toContain(
      "By signing in you acknowledge that Coppervale Credit Union is not a licensed financial institution.",
    );

    const failed = await portalLogin(session.bankUsername, "wrong-password", COPPERVALE_ORIGIN);
    expect(failed.status).toBe(401);

    const portalCookie = await signInPortal(session.bankUsername, session.bankPassword, COPPERVALE_ORIGIN);
    const accounts = await portalGet("/accounts", portalCookie, COPPERVALE_ORIGIN);
    expect(accounts.status).toBe(200);
    const accountsHtml = await accounts.text();
    const coppervaleWorkspace = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${session.sessionId}`, {
      cookie: user.cookie,
    });
    const coppervaleBody = (await coppervaleWorkspace.json()) as { persona: { displayName: string } };
    expect(accountsHtml).toContain(coppervaleBody.persona.displayName);
    expect(accountsHtml).toContain("Copper Checking");
    expect(accountsHtml).not.toContain("Everyday Checking");
    expectWhiteLabelBankHtml(accountsHtml, "Coppervale Credit Union");
    expect(accountsHtml).toContain(
      "Coppervale Credit Union is not a licensed credit union. Balances shown here are not deposits and cannot be withdrawn.",
    );

    const futureLogin = await portalGet("/", undefined, "https://www.coppervalecu.com");
    expect(futureLogin.status).toBe(200);
    expect(await futureLogin.text()).toContain("Coppervale Credit Union");
  });

  it("shows Wispwell Bank after a correct username and password", async () => {
    const { user, session } = await startOwnedSession("wispwell@example.com", "wispwell");
    expect(session.hostname).toBe("wispwell.backfire.app");
    const loginPage = await portalGet("/", undefined, WISPWELL_ORIGIN);
    expect(loginPage.status).toBe(200);
    const loginHtml = await loginPage.text();
    expect(loginHtml).toContain("Wispwell Bank");
    expect(loginHtml).toContain("Customer sign in");
    expect(loginHtml).toContain("Username");
    expectWhiteLabelBankHtml(loginHtml, "Wispwell Bank");

    const portalCookie = await signInPortal(session.bankUsername, session.bankPassword, WISPWELL_ORIGIN);
    const accounts = await portalGet("/accounts", portalCookie, WISPWELL_ORIGIN);
    expect(accounts.status).toBe(200);
    const accountsHtml = await accounts.text();
    const wispwellWorkspace = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${session.sessionId}`, {
      cookie: user.cookie,
    });
    const wispwellBody = (await wispwellWorkspace.json()) as { persona: { displayName: string } };
    expect(accountsHtml).toContain(wispwellBody.persona.displayName);
    expect(accountsHtml).toContain("Primary Checking");
    expect(accountsHtml).toContain(
      "Wispwell Bank is not a licensed bank. Balances shown here are not deposits and cannot be withdrawn.",
    );
  });
});

describe("White-label bank pages", () => {
  it("keeps quiet not-a-real-bank wording and no Backfire branding on Hearthwell", async () => {
    const { session } = await startOwnedSession("white-label@example.com");
    const loginPage = await portalGet("/");
    expect(loginPage.status).toBe(200);
    const loginHtml = await loginPage.text();
    expectWhiteLabelBankHtml(loginHtml, "Hearthwell Credit Union");
    expect(loginHtml).toContain(
      "By signing in you acknowledge that Hearthwell Credit Union is not a licensed financial institution.",
    );
    expect(loginHtml).not.toContain("this is fake");

    const portalCookie = await signInPortal(session.bankUsername, session.bankPassword);
    const accounts = await portalGet("/accounts", portalCookie);
    const accountsHtml = await accounts.text();
    expectWhiteLabelBankHtml(accountsHtml, "Hearthwell Credit Union");
    expect(accountsHtml).toContain(
      "This available balance is a display figure. It is not a deposit at a licensed financial institution.",
    );
    expect(accountsHtml).toContain(
      "Hearthwell Credit Union is not a licensed credit union. Balances shown here are not deposits and cannot be withdrawn.",
    );

    const account = await portalGet("/accounts/chk-1001", portalCookie);
    const accountHtml = await account.text();
    expectWhiteLabelBankHtml(accountHtml, "Hearthwell Credit Union");
    expect(accountHtml).toContain(
      "This available balance is a display figure. It is not a deposit at a licensed financial institution.",
    );

    const transfer = await portalGet("/transfer", portalCookie);
    const transferHtml = await transfer.text();
    expectWhiteLabelBankHtml(transferHtml, "Hearthwell Credit Union");
    expect(transferHtml).toContain(
      "Transfers on this site do not move funds at a licensed bank or credit union.",
    );
  });

  it("does not serve mail or help hosts", async () => {
    await startOwnedSession("removed-mail-help@example.com");
    for (const origin of REMOVED_MAIL_HELP_ORIGINS) {
      await expectBlank404(await workerFetch(`${origin}/`));
    }
  });

  it("does not serve bank HTML on backfire.app", async () => {
    const dashboard = await workerFetch(`${DASHBOARD_ORIGIN}/`);
    expect(dashboard.status).toBe(200);
    const html = await dashboard.text();
    expect(html).toContain("Sign in to Backfire");
    expect(html).toContain("fictional institution");
    expect(html).not.toContain("Hearthwell Inbox");
    expect(html).not.toContain("Coppervale Credit Union");
    expect(html).not.toContain("Wispwell Bank");

    const mailOnDashboard = await workerFetch(`${DASHBOARD_ORIGIN}/inbox`);
    expect(mailOnDashboard.status).toBe(404);
    expect(await mailOnDashboard.text()).not.toContain("Inbox");

    const coppervaleOnDashboard = await workerFetch(`${DASHBOARD_ORIGIN}/accounts`);
    expect(coppervaleOnDashboard.status).toBe(404);
  });
});

describe("Institution session isolation", () => {
  it("lets Hearthwell and Coppervale sessions run at the same time", async () => {
    const hearthwell = await startOwnedSession("parallel-hw@example.com", "hearthwell");
    const coppervale = await startOwnedSession("parallel-cv@example.com", "coppervale");

    const hwWorkspace = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${hearthwell.session.sessionId}`, {
      cookie: hearthwell.user.cookie,
    });
    const hwBody = (await hwWorkspace.json()) as { persona: { displayName: string } };
    const hwCookie = await signInPortal(hearthwell.session.bankUsername, hearthwell.session.bankPassword);
    const hwAccounts = await portalGet("/accounts", hwCookie);
    expect(await hwAccounts.text()).toContain(hwBody.persona.displayName);

    const cvCookie = await signInPortal(
      coppervale.session.bankUsername,
      coppervale.session.bankPassword,
      COPPERVALE_ORIGIN,
    );
    const cvAccounts = await portalGet("/accounts", cvCookie, COPPERVALE_ORIGIN);
    const cvWorkspace = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${coppervale.session.sessionId}`, {
      cookie: coppervale.user.cookie,
    });
    const cvBody = (await cvWorkspace.json()) as { persona: { displayName: string } };
    const cvHtml = await cvAccounts.text();
    expect(cvHtml).toContain(cvBody.persona.displayName);
    expect(cvHtml).not.toContain(hwBody.persona.displayName);

    const welcome = await workerFetch(
      `${DASHBOARD_ORIGIN}/api/sessions/${coppervale.session.sessionId}/documents/welcome`,
      { headers: { cookie: coppervale.user.cookie, "cf-connecting-ip": "203.0.113.91" } },
    );
    expect(welcome.status).toBe(200);
    const pdf = new TextDecoder().decode(new Uint8Array(await welcome.arrayBuffer()));
    expect(pdf).toContain("Coppervale Credit Union");
    expect(pdf).not.toContain("Hearthwell Credit Union");
  });
});
