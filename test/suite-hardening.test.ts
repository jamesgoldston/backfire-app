import { env } from "cloudflare:workers";
import { runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { afterEach, describe, expect, it } from "vitest";
import { MAX_ACTIVE_SESSIONS_PER_USER, MAX_STORAGE_BYTES_PER_USER } from "../src/caps";
import {
  DASHBOARD_ORIGIN,
  cookieValue,
  createInvite,
  createSession,
  ensureAdmin,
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

describe("Invite-only signup, caps, audit, and tenancy", () => {
  it("rejects member signup without a valid invite and allows the designated admin", async () => {
    const missing = await jsonRequest(`${DASHBOARD_ORIGIN}/api/signup`, {
      method: "POST",
      body: { email: "no-invite@example.com", password: "password-12" },
    });
    expect(missing.status).toBe(400);
    expect(await missing.json()).toEqual({ error: "A valid invite code is required" });

    const invalid = await jsonRequest(`${DASHBOARD_ORIGIN}/api/signup`, {
      method: "POST",
      body: { email: "bad-invite@example.com", password: "password-12", inviteCode: "not-a-real-code" },
    });
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toEqual({ error: "That invite code is not valid" });

    const admin = await ensureAdmin();
    const me = await jsonRequest(`${DASHBOARD_ORIGIN}/api/me`, { cookie: admin.cookie });
    expect(me.status).toBe(200);
    expect(((await me.json()) as { user: { role: string } }).user.role).toBe("admin");
  });

  it("lets an invited member sign up once, then rejects reuse of that code", async () => {
    const invite = await createInvite();
    const member = await signup("invited-member@example.com", undefined, invite.code);
    expect(member.userId).toBeTruthy();

    const reused = await jsonRequest(`${DASHBOARD_ORIGIN}/api/signup`, {
      method: "POST",
      body: {
        email: "second-member@example.com",
        password: "password-12",
        inviteCode: invite.code,
      },
    });
    expect(reused.status).toBe(400);
    expect(await reused.json()).toEqual({ error: "That invite code is not valid" });
  });

  it("caps active sessions per user and reports remaining capacity", async () => {
    const user = await signup("session-cap@example.com");
    const institutions = ["hearthwell", "coppervale", "wispwell"];
    for (const institutionId of institutions) {
      const session = await createSession(user.cookie, institutionId);
      activeSessions.push({ cookie: user.cookie, sessionId: session.sessionId });
    }

    const me = await jsonRequest(`${DASHBOARD_ORIGIN}/api/me`, { cookie: user.cookie });
    expect(me.status).toBe(200);
    expect(await me.json()).toEqual(
      expect.objectContaining({
        caps: expect.objectContaining({
          activeSessions: MAX_ACTIVE_SESSIONS_PER_USER,
          maxActiveSessions: MAX_ACTIVE_SESSIONS_PER_USER,
        }),
      }),
    );

    const blocked = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions`, {
      method: "POST",
      cookie: user.cookie,
      body: { institutionId: "hearthwell" },
    });
    expect(blocked.status).toBe(409);
    expect(await blocked.json()).toEqual({
      error: `You already have ${MAX_ACTIVE_SESSIONS_PER_USER} active bait sessions. Revoke one before starting another.`,
    });
  });

  it("blocks evidence uploads after the storage cap is reached", async () => {
    const user = await signup("storage-cap@example.com");
    const session = await createSession(user.cookie);
    activeSessions.push({ cookie: user.cookie, sessionId: session.sessionId });
    await env.USER_ACCOUNT.getByName(user.userId).addStorageBytes(MAX_STORAGE_BYTES_PER_USER);

    const uploaded = await uploadEvidence(user.cookie, session.sessionId, "bait-screen.png", PNG_1X1, "image/png");
    expect(uploaded.status).toBe(413);
    expect(await uploaded.json()).toEqual({
      error: "This account has reached its evidence storage cap. Export or stop uploading until space is free.",
    });
  });

  it("records admin disable, enable, and invite actions without exposing notes", async () => {
    const admin = await ensureAdmin();
    const member = await signup("audit-member@example.com");
    const session = await createSession(member.cookie);
    activeSessions.push({ cookie: member.cookie, sessionId: session.sessionId });
    await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${session.sessionId}/notes`, {
      method: "POST",
      cookie: member.cookie,
      body: { body: "Private note that admins must not read." },
    });

    const invite = await createInvite(admin.cookie);
    const disable = await jsonRequest(`${DASHBOARD_ORIGIN}/api/admin/users/${member.userId}/disable`, {
      method: "POST",
      cookie: admin.cookie,
      body: {},
    });
    expect(disable.status).toBe(200);
    const enable = await jsonRequest(`${DASHBOARD_ORIGIN}/api/admin/users/${member.userId}/enable`, {
      method: "POST",
      cookie: admin.cookie,
      body: {},
    });
    expect(enable.status).toBe(200);

    const audit = await jsonRequest(`${DASHBOARD_ORIGIN}/api/admin/audit`, { cookie: admin.cookie });
    expect(audit.status).toBe(200);
    const events = ((await audit.json()) as { events: Array<{ action: string; detail: string; target: string }> })
      .events;
    expect(events.map((event) => event.action)).toEqual(
      expect.arrayContaining(["invite_created", "user_disabled", "user_enabled"]),
    );
    expect(JSON.stringify(events)).not.toContain("Private note that admins must not read.");
    expect(invite.code).toBeTruthy();

    const restoredLogin = await jsonRequest(`${DASHBOARD_ORIGIN}/api/login`, {
      method: "POST",
      body: { email: "audit-member@example.com", password: "password-12" },
    });
    expect(restoredLogin.status).toBe(200);
    const restoredToken = cookieValue(restoredLogin, "bf_session");
    expect(restoredToken).toBeTruthy();
    const memberAudit = await jsonRequest(`${DASHBOARD_ORIGIN}/api/admin/audit`, {
      cookie: `bf_session=${restoredToken}`,
    });
    expect(memberAudit.status).toBe(403);

    const adminNotes = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${session.sessionId}`, {
      cookie: admin.cookie,
    });
    expect(adminNotes.status).toBe(404);

  });

  it("expires a session, unregisters its hostnames, and keeps another tenant out", async () => {
    const owner = await signup("expiry-owner@example.com");
    const session = await createSession(owner.cookie);
    activeSessions.push({ cookie: owner.cookie, sessionId: session.sessionId });
    const portalCookie = await signInPortal(session.bankUsername, session.bankPassword);

    const stub = env.BAIT_SESSION.getByName(session.sessionId);
    await runInDurableObject(stub, async (_instance, state) => {
      state.storage.sql.exec("UPDATE meta SET expires_at = ?", Date.now() - 1_000);
      await state.storage.setAlarm(Date.now() + 60_000);
    });
    expect(await runDurableObjectAlarm(stub)).toBe(true);

    const expiredAccounts = await portalGet("/accounts", portalCookie);
    expect(expiredAccounts.status).toBe(303);
    expect(expiredAccounts.headers.get("location")).toBe("/");
    const expiredLogin = await portalGet("/");
    expect(expiredLogin.status).toBe(200);
    expect(await expiredLogin.text()).toContain("Sign in");
    const mapped = await env.DIRECTORY.getByName("global").lookupHostname("hearthwell.backfire.app");
    expect(mapped).toBeNull();

    const workspace = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${session.sessionId}`, {
      cookie: owner.cookie,
    });
    expect(workspace.status).toBe(200);
    const body = (await workspace.json()) as {
      session: { status: string };
      timeline: Array<{ kind: string }>;
    };
    expect(body.session.status).toBe("expired");
    expect(body.timeline.map((event) => event.kind)).toContain("session_expired");

    const stranger = await signup("expiry-stranger@example.com");
    const stolen = await jsonRequest(`${DASHBOARD_ORIGIN}/api/sessions/${session.sessionId}`, {
      cookie: stranger.cookie,
    });
    expect(stolen.status).toBe(404);

    const reused = await createSession(stranger.cookie, "hearthwell");
    activeSessions.push({ cookie: stranger.cookie, sessionId: reused.sessionId });
    const admin = await ensureAdmin();
    const adminEvidence = await workerFetch(
      `${DASHBOARD_ORIGIN}/api/sessions/${session.sessionId}/evidence/not-a-real-id`,
      { headers: { cookie: admin.cookie, "cf-connecting-ip": "203.0.113.90" } },
    );
    expect(adminEvidence.status).toBe(404);
  });
});
