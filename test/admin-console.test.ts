import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashPassword } from "../src/crypto";
import { DESIGNATED_ADMIN_EMAIL } from "../src/auth";
import {
  DASHBOARD_ORIGIN,
  TEST_PASSWORD,
  cookieValue,
  jsonRequest,
  signup,
  workerFetch,
} from "./helpers";

async function login(email: string, password = TEST_PASSWORD) {
  const response = await jsonRequest(`${DASHBOARD_ORIGIN}/api/login`, {
    method: "POST",
    body: { email, password },
  });
  return response;
}

async function me(cookie: string) {
  const response = await jsonRequest(`${DASHBOARD_ORIGIN}/api/me`, { cookie });
  return {
    status: response.status,
    body: (await response.json()) as { user?: { userId: string; email: string; role: string }; error?: string },
  };
}

describe("Designated admin and console user management", () => {
  it("does not serve a separate admin page or admin login", async () => {
    const adminPage = await workerFetch(`${DASHBOARD_ORIGIN}/admin`);
    expect(adminPage.status).toBe(404);

    const dashboard = await workerFetch(`${DASHBOARD_ORIGIN}/`);
    expect(dashboard.status).toBe(200);
    const html = await dashboard.text();
    expect(html).toContain("Operator console");
    expect(html).toContain("User management");
    expect(html).not.toContain("Operator sign in");
    expect(html).not.toContain("Backfire admin");
    expect(html).not.toContain("ADMIN_BOOTSTRAP");
  });

  it("keeps ordinary users non-admin and blocks admin APIs", async () => {
    const user = await signup("member-console@example.com");
    const profile = await me(user.cookie);
    expect(profile.status).toBe(200);
    expect(profile.body.user?.role).toBe("user");

    const list = await jsonRequest(`${DASHBOARD_ORIGIN}/api/admin/users`, { cookie: user.cookie });
    expect(list.status).toBe(403);

    const disable = await jsonRequest(`${DASHBOARD_ORIGIN}/api/admin/users/${user.userId}/disable`, {
      method: "POST",
      cookie: user.cookie,
      body: {},
    });
    expect(disable.status).toBe(403);
  });

  it("promotes an existing designated account and demotes any other admin", async () => {
    const directory = env.DIRECTORY.getByName("global");
    const leftoverEmail = "legacy-admin@example.com";
    const leftover = await signup(leftoverEmail);
    await env.USER_ACCOUNT.getByName(leftover.userId).setRole("admin");
    await directory.updateUser(leftover.userId, { role: "admin" });

    const existing = await directory.lookupUserByEmail(DESIGNATED_ADMIN_EMAIL);
    if (!existing) {
      const userId = crypto.randomUUID();
      const createdAt = Date.now();
      const registered = await directory.registerUser({
        email: DESIGNATED_ADMIN_EMAIL,
        userId,
        role: "user",
        status: "active",
        createdAt,
      });
      expect(registered.ok).toBe(true);
      await env.USER_ACCOUNT.getByName(userId).create({
        userId,
        email: DESIGNATED_ADMIN_EMAIL,
        passwordHash: await hashPassword(TEST_PASSWORD),
        role: "user",
        createdAt,
      });
    } else if (existing.role === "admin") {
      await env.USER_ACCOUNT.getByName(existing.userId).setRole("user");
      await directory.updateUser(existing.userId, { role: "user" });
    }

    const loginResponse = await login(DESIGNATED_ADMIN_EMAIL);
    expect(loginResponse.status).toBe(200);
    const loginBody = (await loginResponse.json()) as { user: { userId: string; role: string } };
    expect(loginBody.user.role).toBe("admin");

    const leftoverProfile = await env.USER_ACCOUNT.getByName(leftover.userId).getProfile();
    expect(leftoverProfile?.role).toBe("user");

    const leftoverMe = await me(leftover.cookie);
    expect(leftoverMe.body.user?.role).toBe("user");
  });

  it("lets the designated admin disable and enable another account, but not their own", async () => {
    const loginResponse = await login(DESIGNATED_ADMIN_EMAIL);
    expect(loginResponse.status).toBe(200);
    const adminBody = (await loginResponse.json()) as { user: { userId: string; role: string } };
    expect(adminBody.user.role).toBe("admin");
    const token = cookieValue(loginResponse, "bf_session");
    expect(token).toBeTruthy();
    const adminCookie = `bf_session=${token}`;

    const member = await signup("disable-target@example.com");
    const listed = await jsonRequest(`${DASHBOARD_ORIGIN}/api/admin/users`, { cookie: adminCookie });
    expect(listed.status).toBe(200);
    const users = ((await listed.json()) as { users: Array<{ email: string; role: string }> }).users;
    expect(users.some((user) => user.email === DESIGNATED_ADMIN_EMAIL && user.role === "admin")).toBe(true);
    expect(users.filter((user) => user.role === "admin")).toHaveLength(1);

    const selfDisable = await jsonRequest(
      `${DASHBOARD_ORIGIN}/api/admin/users/${adminBody.user.userId}/disable`,
      { method: "POST", cookie: adminCookie, body: {} },
    );
    expect(selfDisable.status).toBe(400);
    expect(await selfDisable.json()).toEqual({ error: "Admins cannot disable their own account" });

    const disable = await jsonRequest(`${DASHBOARD_ORIGIN}/api/admin/users/${member.userId}/disable`, {
      method: "POST",
      cookie: adminCookie,
      body: {},
    });
    expect(disable.status).toBe(200);

    const blockedLogin = await login("disable-target@example.com");
    expect(blockedLogin.status).toBe(401);

    const enable = await jsonRequest(`${DASHBOARD_ORIGIN}/api/admin/users/${member.userId}/enable`, {
      method: "POST",
      cookie: adminCookie,
      body: {},
    });
    expect(enable.status).toBe(200);

    const restored = await login("disable-target@example.com");
    expect(restored.status).toBe(200);
  });
});
