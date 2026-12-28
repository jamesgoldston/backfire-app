import { afterEach, describe, expect, it } from "vitest";
import {
  COPPERVALE_MAIL_ORIGIN,
  COPPERVALE_ORIGIN,
  DASHBOARD_ORIGIN,
  HEARTHWELL_HELP_ORIGIN,
  HEARTHWELL_MAIL_ORIGIN,
  WISPWELL_HELP_ORIGIN,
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

describe("Institution catalog", () => {
  it("lists Hearthwell, Coppervale, and Wispwell", async () => {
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
      "mail.hearthwell.backfire.app",
      "help.hearthwell.backfire.app",
      "coppervale.backfire.app",
      "mail.coppervale.backfire.app",
      "help.coppervale.backfire.app",
      "wispwell.backfire.app",
      "mail.wispwell.backfire.app",
      "help.wispwell.backfire.app",
    ]);
    expect(JSON.stringify(body)).not.toContain("hearthwellcu.com");
    expect(JSON.stringify(body)).not.toContain("coppervalecu.com");
    expect(JSON.stringify(body)).not.toContain("wispwellbank.com");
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

    const coppervaleMail = await portalGet("/", undefined, COPPERVALE_MAIL_ORIGIN);
    expect(coppervaleMail.status).toBe(200);
    expect(await coppervaleMail.text()).toContain("Coppervale Inbox");

    const wispwellHelp = await portalGet("/", undefined, WISPWELL_HELP_ORIGIN);
    expect(wispwellHelp.status).toBe(200);
    expect(await wispwellHelp.text()).toContain("Wispwell Help");

    await expectBlank404(await workerFetch("https://online.coppervalecu.com/"));
    await expectBlank404(await workerFetch("https://online.wispwellbank.com/"));
  });

  it("shows Coppervale after a correct username and password and keeps the dashboard off that host", async () => {
    const { session } = await startOwnedSession("coppervale@example.com", "coppervale");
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
    expect(loginHtml).not.toContain("Operator console");

    const failed = await portalLogin(session.bankUsername, "wrong-password", COPPERVALE_ORIGIN);
    expect(failed.status).toBe(401);

    const portalCookie = await signInPortal(session.bankUsername, session.bankPassword, COPPERVALE_ORIGIN);
    const accounts = await portalGet("/accounts", portalCookie, COPPERVALE_ORIGIN);
    expect(accounts.status).toBe(200);
    const accountsHtml = await accounts.text();
    expect(accountsHtml).toContain("Jordan Hale");
    expect(accountsHtml).toContain("Copper Checking");
    expect(accountsHtml).not.toContain("Everyday Checking");

    const mailLogin = await portalGet("/", portalCookie, COPPERVALE_MAIL_ORIGIN);
    expect(mailLogin.status).toBe(200);
    expect(await mailLogin.text()).toContain("Coppervale Inbox");
    const futureLogin = await portalGet("/", undefined, "https://www.coppervalecu.com");
    expect(futureLogin.status).toBe(200);
    expect(await futureLogin.text()).toContain("Coppervale Credit Union");
  });

  it("shows Wispwell Bank after a correct username and password", async () => {
    const { session } = await startOwnedSession("wispwell@example.com", "wispwell");
    expect(session.hostname).toBe("wispwell.backfire.app");
    const loginPage = await portalGet("/", undefined, WISPWELL_ORIGIN);
    expect(loginPage.status).toBe(200);
    const loginHtml = await loginPage.text();
    expect(loginHtml).toContain("Wispwell Bank");
    expect(loginHtml).toContain("Customer sign in");
    expect(loginHtml).toContain("Username");

    const portalCookie = await signInPortal(session.bankUsername, session.bankPassword, WISPWELL_ORIGIN);
    const accounts = await portalGet("/accounts", portalCookie, WISPWELL_ORIGIN);
    expect(accounts.status).toBe(200);
    const accountsHtml = await accounts.text();
    expect(accountsHtml).toContain("Morgan Ellis");
    expect(accountsHtml).toContain("Primary Checking");
  });
});

describe("Credential-gated bait sites", () => {
  it("shows inbox and help sign-in without a portal cookie", async () => {
    await startOwnedSession("bait-gate@example.com");
    const mailLogin = await portalGet("/", undefined, HEARTHWELL_MAIL_ORIGIN);
    expect(mailLogin.status).toBe(200);
    expect(await mailLogin.text()).toContain("Hearthwell Inbox");
    const helpLogin = await portalGet("/", undefined, HEARTHWELL_HELP_ORIGIN);
    expect(helpLogin.status).toBe(200);
    expect(await helpLogin.text()).toContain("Hearthwell Help");
  });

  it("opens the member inbox and support desk with the same username and password", async () => {
    const { session } = await startOwnedSession("bait-sites@example.com");
    const mailCookie = await signInPortal(session.bankUsername, session.bankPassword, HEARTHWELL_MAIL_ORIGIN);
    const inbox = await portalGet("/", mailCookie, HEARTHWELL_MAIL_ORIGIN);
    expect(inbox.status).toBe(200);
    const inboxHtml = await inbox.text();
    expect(inboxHtml).toContain("Hearthwell Inbox");
    expect(inboxHtml).toContain("Welcome to Hearthwell online access");
    expect(inboxHtml).not.toContain("Operator console");

    const helpCookie = await signInPortal(session.bankUsername, session.bankPassword, HEARTHWELL_HELP_ORIGIN);
    const tickets = await portalGet("/", helpCookie, HEARTHWELL_HELP_ORIGIN);
    expect(tickets.status).toBe(200);
    const ticketsHtml = await tickets.text();
    expect(ticketsHtml).toContain("Hearthwell Help");
    expect(ticketsHtml).toContain("Question about a held transfer");
  });

  it("does not serve bait-site HTML on backfire.app", async () => {
    const dashboard = await workerFetch(`${DASHBOARD_ORIGIN}/`);
    expect(dashboard.status).toBe(200);
    const html = await dashboard.text();
    expect(html).toContain("Sign in to Backfire");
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

    const hwCookie = await signInPortal(hearthwell.session.bankUsername, hearthwell.session.bankPassword);
    const hwAccounts = await portalGet("/accounts", hwCookie);
    expect(await hwAccounts.text()).toContain("Avery Chen");

    const cvCookie = await signInPortal(
      coppervale.session.bankUsername,
      coppervale.session.bankPassword,
      COPPERVALE_ORIGIN,
    );
    const cvAccounts = await portalGet("/accounts", cvCookie, COPPERVALE_ORIGIN);
    const cvHtml = await cvAccounts.text();
    expect(cvHtml).toContain("Jordan Hale");
    expect(cvHtml).not.toContain("Avery Chen");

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
