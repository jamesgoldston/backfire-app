export function adminViewHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>Backfire admin</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>
    :root {
      --ink: #1c1917;
      --body: #3f3f46;
      --muted: #57534e;
      --line: #e7e5e4;
      --paper: #f5f5f4;
      --card: #ffffff;
      --brand: #c2410c;
      --err: #b91c1c;
      --shadow: 0 8px 24px rgba(28, 25, 23, 0.08);
      --radius: 12px;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: Inter, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 16px;
      line-height: 1.55;
      color: var(--body);
      background: var(--paper);
    }
    header {
      display: flex; justify-content: space-between; align-items: center; gap: 16px;
      padding: 16px 24px; background: var(--card); border-bottom: 1px solid var(--line);
    }
    header strong { color: var(--ink); font-size: 18px; }
    main { max-width: 1080px; margin: 0 auto; padding: 32px 24px 64px; display: grid; gap: 24px; }
    h1 { margin: 0; color: var(--ink); font-size: 28px; line-height: 1.25; }
    h2 { margin: 0 0 8px; color: var(--ink); font-size: 20px; }
    p { margin: 0 0 16px; max-width: 68ch; }
    .muted { color: var(--muted); }
    .card { background: var(--card); border-radius: var(--radius); box-shadow: var(--shadow); padding: 24px; }
    .metrics { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
    .metric .label { color: var(--muted); font-size: 13px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; }
    .metric .value { color: var(--ink); font-size: 32px; line-height: 1.2; font-weight: 700; margin-top: 8px; }
    label { display: block; margin: 0 0 16px; color: var(--ink); font-weight: 600; }
    label span { display: block; margin-bottom: 8px; }
    input {
      width: 100%; max-width: 360px; height: 44px; padding: 0 12px;
      border: 1px solid #d6d3d1; border-radius: 8px; font: inherit; color: var(--ink);
    }
    input:focus, button:focus { outline: 3px solid rgba(194, 65, 12, 0.28); outline-offset: 2px; }
    .password-row { display: flex; gap: 8px; align-items: center; max-width: 360px; }
    .password-row input { flex: 1; }
    .btn {
      display: inline-flex; align-items: center; justify-content: center;
      min-height: 44px; padding: 0 16px; border-radius: 8px; border: 0;
      font: inherit; font-weight: 600; cursor: pointer;
    }
    .btn-primary { background: var(--brand); color: #fff; }
    .btn-secondary { background: #fff; color: var(--ink); border: 1px solid #d6d3d1; }
    .btn-danger { background: var(--err); color: #fff; }
    .error { color: var(--err); font-weight: 600; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 12px 8px; text-align: left; border-bottom: 1px solid var(--line); vertical-align: middle; }
    td.row-actions { height: 100%; }
    th { color: var(--muted); font-size: 13px; font-weight: 600; }
    td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; }
    .chip { display: inline-flex; align-items: center; gap: 6px; border-radius: 999px; padding: 4px 8px; font-size: 13px; font-weight: 600; }
    .chip-ok { background: #dcfce7; color: #166534; }
    .chip-warn { background: #fef3c7; color: #92400e; }
    .chip-err { background: #fee2e2; color: #991b1b; }
    .row-actions { display: flex; justify-content: flex-end; }
    .hidden { display: none !important; }
    #panel { display: grid; gap: 24px; }
    .confirm { display: flex; gap: 12px; justify-content: flex-end; margin-top: 16px; }
    @media (max-width: 800px) {
      .metrics { grid-template-columns: 1fr; }
      header, main { padding-left: 16px; padding-right: 16px; }
    }
  </style>
</head>
<body>
  <header>
    <strong>Backfire admin</strong>
    <div id="who" class="muted">Checking operator session…</div>
  </header>
  <main>
    <div>
      <h1>Operators and members</h1>
      <p class="muted">Review accounts, disable access, and keep bait sessions visible.</p>
    </div>
    <p id="status" class="muted">Checking session…</p>
    <section class="card hidden" id="login">
      <h2>Operator sign in</h2>
      <form id="login-form">
        <label><span>Email</span><input name="email" type="email" autocomplete="username" required></label>
        <label><span>Password</span>
          <span class="password-row">
            <input id="login-password" name="password" type="password" autocomplete="current-password" required>
            <button class="btn btn-secondary" type="button" id="toggle">Show</button>
          </span>
        </label>
        <p class="error" id="login-error"></p>
        <button class="btn btn-primary" type="submit">Sign in</button>
      </form>
    </section>
    <p id="denied-actions" class="hidden"><button class="btn btn-secondary" id="denied-logout" type="button">Sign out</button></p>
    <section id="panel" class="hidden">
      <div class="metrics">
        <article class="card metric"><div class="label">Members</div><div class="value" id="metric-users">0</div></article>
        <article class="card metric"><div class="label">Operators</div><div class="value" id="metric-admins">0</div></article>
        <article class="card metric"><div class="label">Disabled</div><div class="value" id="metric-disabled">0</div></article>
      </div>
      <section class="card">
        <div style="display:flex;justify-content:space-between;gap:16px;align-items:center;margin-bottom:16px">
          <h2 style="margin:0">Accounts</h2>
          <button class="btn btn-secondary" id="logout" type="button">Sign out</button>
        </div>
        <p class="muted">Disable a member to stop new sign-ins and revoke their bait sessions. You cannot disable your own operator account.</p>
        <div id="confirm" class="hidden"></div>
        <div id="users"></div>
      </section>
    </section>
  </main>
  <script>
    const statusEl = document.getElementById("status");
    const loginCard = document.getElementById("login");
    const loginForm = document.getElementById("login-form");
    const loginError = document.getElementById("login-error");
    const panel = document.getElementById("panel");
    const usersEl = document.getElementById("users");
    const deniedActions = document.getElementById("denied-actions");
    const who = document.getElementById("who");
    const confirmBox = document.getElementById("confirm");

    function escapeHtml(value) {
      return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");
    }

    async function api(path, options) {
      const response = await fetch(path, Object.assign({ credentials: "same-origin", headers: { "content-type": "application/json" } }, options || {}));
      const text = await response.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch (err) { data = { error: text }; }
      return { response, data };
    }

    function chip(user) {
      if (user.status === "disabled") return '<span class="chip chip-err">Disabled</span>';
      if (user.role === "admin") return '<span class="chip chip-warn">Operator</span>';
      return '<span class="chip chip-ok">Active member</span>';
    }

    function showLogin(message) {
      panel.classList.add("hidden");
      deniedActions.classList.add("hidden");
      usersEl.innerHTML = "";
      loginCard.classList.remove("hidden");
      who.textContent = "Signed out";
      statusEl.textContent = message || "Sign in with an admin account.";
    }

    function showDenied() {
      loginCard.classList.add("hidden");
      panel.classList.add("hidden");
      usersEl.innerHTML = "";
      deniedActions.classList.remove("hidden");
      who.textContent = "Signed in without operator access";
      statusEl.textContent = "This account cannot open the admin view. Sign out and use an operator account.";
    }

    async function signOut() {
      await api("/api/logout", { method: "POST", body: "{}" });
      showLogin("Signed out.");
    }

    async function loadUsers() {
      const { response, data } = await api("/api/admin/users");
      if (response.status === 401) { showLogin(); return; }
      if (response.status === 403) { showDenied(); return; }
      if (!response.ok) {
        statusEl.textContent = data && data.error ? data.error : "Could not load users. Refresh and try again.";
        return;
      }
      const me = await api("/api/me");
      const currentUserId = me.data && me.data.user ? me.data.user.userId : "";
      loginCard.classList.add("hidden");
      deniedActions.classList.add("hidden");
      panel.classList.remove("hidden");
      who.textContent = me.data && me.data.user ? me.data.user.email : "Operator";
      statusEl.textContent = "";
      const users = data.users || [];
      document.getElementById("metric-users").textContent = String(users.filter(function (u) { return u.role !== "admin"; }).length);
      document.getElementById("metric-admins").textContent = String(users.filter(function (u) { return u.role === "admin"; }).length);
      document.getElementById("metric-disabled").textContent = String(users.filter(function (u) { return u.status === "disabled"; }).length);
      if (!users.length) {
        usersEl.innerHTML = '<p>No member accounts yet.</p><p class="muted">New signups will appear here.</p>';
        return;
      }
      const rows = [];
      for (const user of users) {
        const detail = await api("/api/admin/users/" + encodeURIComponent(user.userId));
        const sessions = detail.data && detail.data.sessions ? detail.data.sessions : [];
        const sessionText = sessions.length
          ? sessions.map(function (session) {
              return escapeHtml(session.sessionId.slice(0, 8) + " · " + session.institutionId + " · " + session.status);
            }).join("<br>")
          : "None";
        let action = '<span class="muted">Current operator</span>';
        if (user.userId !== currentUserId) {
          action = user.status === "disabled"
            ? '<button class="btn btn-secondary" data-enable="' + escapeHtml(user.userId) + '">Enable account</button>'
            : '<button class="btn btn-danger" data-disable="' + escapeHtml(user.userId) + '" data-email="' + escapeHtml(user.email) + '">Disable account</button>';
        }
        rows.push("<tr><td>" + escapeHtml(user.email) + "<div class='muted'>" + escapeHtml(user.role) + "</div></td><td>" + chip(user) + "</td><td>" + sessionText + "</td><td class='num'>" + escapeHtml(new Date(user.createdAt).toLocaleDateString()) + "</td><td class='row-actions'>" + action + "</td></tr>");
      }
      usersEl.innerHTML = "<table><thead><tr><th>User</th><th>Status</th><th>Bait sessions</th><th class='num'>Created</th><th></th></tr></thead><tbody>" + rows.join("") + "</tbody></table>";
    }

    document.getElementById("toggle").addEventListener("click", function () {
      const input = document.getElementById("login-password");
      const hidden = input.getAttribute("type") === "password";
      input.setAttribute("type", hidden ? "text" : "password");
      this.textContent = hidden ? "Hide" : "Show";
    });

    loginForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      loginError.textContent = "";
      const form = new FormData(loginForm);
      const { response, data } = await api("/api/login", {
        method: "POST",
        body: JSON.stringify({ email: form.get("email"), password: form.get("password") })
      });
      if (!response.ok) {
        loginError.textContent = data && data.error ? data.error : "Sign in failed. Check the email and password.";
        return;
      }
      await loadUsers();
    });

    document.getElementById("logout").addEventListener("click", signOut);
    document.getElementById("denied-logout").addEventListener("click", signOut);

    usersEl.addEventListener("click", async function (event) {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      const disableId = target.getAttribute("data-disable");
      const enableId = target.getAttribute("data-enable");
      if (disableId) {
        const email = target.getAttribute("data-email") || "this account";
        confirmBox.classList.remove("hidden");
        confirmBox.innerHTML = '<p>Disable ' + escapeHtml(email) + '? The member will not be able to sign in, and active bait sessions will be revoked.</p><div class="confirm"><button class="btn btn-secondary" id="cancel-disable" type="button">Cancel</button><button class="btn btn-danger" id="confirm-disable" type="button">Disable account</button></div>';
        document.getElementById("cancel-disable").onclick = function () {
          confirmBox.classList.add("hidden");
          confirmBox.innerHTML = "";
        };
        document.getElementById("confirm-disable").onclick = async function () {
          await api("/api/admin/users/" + encodeURIComponent(disableId) + "/disable", { method: "POST", body: "{}" });
          confirmBox.classList.add("hidden");
          confirmBox.innerHTML = "";
          await loadUsers();
        };
      }
      if (enableId) {
        await api("/api/admin/users/" + encodeURIComponent(enableId) + "/enable", { method: "POST", body: "{}" });
        await loadUsers();
      }
    });

    loadUsers();
  </script>
</body>
</html>`;
}
