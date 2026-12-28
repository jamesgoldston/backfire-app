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
      institutions: Array<{ id: string; name: string; hostname: string }>;
    };
    expect(body.institutions.map((item) => item.id)).toEqual(["hearthwell", "coppervale", "wispwell"]);
    expect(body.institutions.map((item) => item.name)).toEqual([
      "Hearthwell Credit Union",
      "Coppervale Credit Union",
      "Wispwell Bank",
    ]);
    expect(body.institutions.map((item) => item.hostname)).toEqual([
      "hearthwellcu.com",
      "coppervalecu.com",
      "wispwellbank.com",
    ]);
  });
});

describe("Coppervale and Wispwell token gates", () => {
  it("returns a blank 404 on Coppervale and Wispwell without a valid token", async () => {
    await expectBlank404(await portalGet("/", undefined, COPPERVALE_ORIGIN));
    await expectBlank404(await portalGet("/accounts", undefined, WISPWELL_ORIGIN));
    await expectBlank404(await portalGet("/", undefined, COPPERVALE_MAIL_ORIGIN));
    await expectBlank404(await portalGet("/", undefined, WISPWELL_HELP_ORIGIN));
    await expectBlank404(await workerFetch("https://online.coppervalecu.com/"));
    await expectBlank404(await workerFetch("https://online.wispwellbank.com/"));
  });

  it("shows Coppervale after a valid unlock and keeps the dashboard off that host", async () => {
    const { session } = await startOwnedSession("coppervale@example.com", "coppervale");
    expect(session.unlockUrl).toContain("https://coppervalecu.com/unlock");
    expect(session.unlockUrl).not.toContain("online.coppervalecu.com");

    await expectBlank404(
      await workerFetch(`${COPPERVALE_ORIGIN}/unlock?token=not-the-real-token`, { redirect: "manual" }),
    );

    const portalCookie = await unlockPortal(session.unlockToken, COPPERVALE_ORIGIN);
    const loginPage = await portalGet("/", portalCookie, COPPERVALE_ORIGIN);
    expect(loginPage.status).toBe(200);
    const loginHtml = await loginPage.text();
    expect(loginHtml).toContain("Coppervale Credit Union");
    expect(loginHtml).toContain("Member sign in");
    expect(loginHtml).not.toContain("Hearthwell Credit Union");
    expect(loginHtml).not.toContain("Operator console");

    const login = await portalLogin(portalCookie, "CV-22017", COPPERVALE_ORIGIN);
    expect(login.status).toBe(303);
    const accounts = await portalGet("/accounts", portalCookie, COPPERVALE_ORIGIN);
    expect(accounts.status).toBe(200);
    const accountsHtml = await accounts.text();
    expect(accountsHtml).toContain("Jordan Hale");
    expect(accountsHtml).toContain("Copper Checking");
    expect(accountsHtml).not.toContain("Everyday Checking");

    const wwwLogin = await portalGet("/", portalCookie, "https://www.coppervalecu.com");
    expect(wwwLogin.status).toBe(200);
    expect(await wwwLogin.text()).toContain("Coppervale Credit Union");
  });

  it("shows Wispwell Bank after a valid unlock", async () => {
    const { session } = await startOwnedSession("wispwell@example.com", "wispwell");
    expect(session.unlockUrl).toContain("https://wispwellbank.com/unlock");
    expect(session.unlockUrl).not.toContain("online.wispwellbank.com");
    const portalCookie = await unlockPortal(session.unlockToken, WISPWELL_ORIGIN);
    const loginPage = await portalGet("/", portalCookie, WISPWELL_ORIGIN);
    expect(loginPage.status).toBe(200);
    const loginHtml = await loginPage.text();
    expect(loginHtml).toContain("Wispwell Bank");
    expect(loginHtml).toContain("Customer sign in");

    const login = await portalLogin(portalCookie, "WB-44190", WISPWELL_ORIGIN);
    expect(login.status).toBe(303);
    const accounts = await portalGet("/accounts", portalCookie, WISPWELL_ORIGIN);
    expect(accounts.status).toBe(200);
    const accountsHtml = await accounts.text();
    expect(accountsHtml).toContain("Morgan Ellis");
    expect(accountsHtml).toContain("Primary Checking");
  });
});

describe("Token-gated bait sites", () => {
  it("returns a blank 404 on inbox and help hosts without a valid token", async () => {
    await startOwnedSession("bait-gate@example.com");
    await expectBlank404(await portalGet("/", undefined, HEARTHWELL_MAIL_ORIGIN));
    await expectBlank404(await portalGet("/", undefined, HEARTHWELL_HELP_ORIGIN));
    await expectBlank404(await portalGet("/", "bf_portal=totally-wrong-token", HEARTHWELL_MAIL_ORIGIN));
  });

  it("opens the member inbox and support desk with the same portal cookie", async () => {
    const { session } = await startOwnedSession("bait-sites@example.com");
    const portalCookie = await unlockPortal(session.unlockToken);

    const mailLogin = await portalGet("/", portalCookie, HEARTHWELL_MAIL_ORIGIN);
    expect(mailLogin.status).toBe(200);
    expect(await mailLogin.text()).toContain("Hearthwell Inbox");

    const mailSignIn = await portalLogin(portalCookie, "HW-10482", HEARTHWELL_MAIL_ORIGIN);
    expect(mailSignIn.status).toBe(303);
    const inbox = await portalGet("/", portalCookie, HEARTHWELL_MAIL_ORIGIN);
    expect(inbox.status).toBe(200);
    const inboxHtml = await inbox.text();
    expect(inboxHtml).toContain("Hearthwell Inbox");
    expect(inboxHtml).toContain("Welcome to Hearthwell online access");
    expect(inboxHtml).not.toContain("Operator console");

    const helpLogin = await portalGet("/", portalCookie, HEARTHWELL_HELP_ORIGIN);
    expect(helpLogin.status).toBe(200);
    const tickets = await portalGet("/", portalCookie, HEARTHWELL_HELP_ORIGIN);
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

    const hwCookie = await unlockPortal(hearthwell.session.unlockToken);
    await portalLogin(hwCookie, "HW-10482");
    const hwAccounts = await portalGet("/accounts", hwCookie);
    expect(await hwAccounts.text()).toContain("Avery Chen");

    const cvCookie = await unlockPortal(coppervale.session.unlockToken, COPPERVALE_ORIGIN);
    await portalLogin(cvCookie, "CV-22017", COPPERVALE_ORIGIN);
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
