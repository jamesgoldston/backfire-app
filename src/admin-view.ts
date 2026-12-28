export function adminViewHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Backfire admin</title>
  <style>
    :root { color-scheme: light; font-family: Georgia, serif; }
    body { margin: 0; background: #f4efe6; color: #1f1a14; }
    main { max-width: 960px; margin: 0 auto; padding: 32px 20px 64px; }
    h1 { font-size: 1.8rem; margin-bottom: 0.25rem; }
    p { line-height: 1.45; }
    form, section { background: #fffaf2; border: 1px solid #d9cbb8; padding: 16px; margin: 16px 0; }
    label { display: block; margin: 8px 0; }
    input { width: 100%; max-width: 360px; padding: 8px; }
    button { padding: 8px 12px; margin: 8px 8px 8px 0; cursor: pointer; }
    table { width: 100%; border-collapse: collapse; }
    th, td { text-align: left; padding: 8px; border-bottom: 1px solid #e4d8c8; vertical-align: top; }
    .muted { color: #6b5e50; }
    .error { color: #8a1f1f; }
    .hidden { display: none; }
  </style>
</head>
<body>
  <main>
    <h1>Backfire admin</h1>
    <p class="muted">Review accounts and bait sessions. This page is for operators only.</p>
    <p id="status" class="muted">Checking session…</p>
    <form id="login" class="hidden">
      <h2>Admin sign in</h2>
      <label>Email <input name="email" type="email" autocomplete="username" required></label>
      <label>Password <input name="password" type="password" autocomplete="current-password" required></label>
      <button type="submit">Sign in</button>
      <p id="login-error" class="error"></p>
    </form>
    <p id="denied-actions" class="hidden"><button id="denied-logout" type="button">Sign out</button></p>
    <section id="panel" class="hidden">
      <p><button id="logout" type="button">Sign out</button></p>
      <div id="users"></div>
    </section>
  </main>
  <script>
    const statusEl = document.getElementById("status");
    const loginForm = document.getElementById("login");
    const loginError = document.getElementById("login-error");
    const panel = document.getElementById("panel");
    const usersEl = document.getElementById("users");
    const deniedActions = document.getElementById("denied-actions");

    async function api(path, options) {
      const response = await fetch(path, Object.assign({ credentials: "same-origin", headers: { "content-type": "application/json" } }, options || {}));
      const text = await response.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch (err) { data = { error: text }; }
      return { response, data };
    }

    function showLogin(message) {
      panel.classList.add("hidden");
      deniedActions.classList.add("hidden");
      usersEl.innerHTML = "";
      loginForm.classList.remove("hidden");
      statusEl.textContent = message || "Sign in with an admin account.";
    }

    function showDenied() {
      loginForm.classList.add("hidden");
      panel.classList.add("hidden");
      usersEl.innerHTML = "";
      deniedActions.classList.remove("hidden");
      statusEl.textContent = "This account cannot open the admin view.";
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
        statusEl.textContent = data && data.error ? data.error : "Could not load users.";
        return;
      }
      const me = await api("/api/me");
      const currentUserId = me.data && me.data.user ? me.data.user.userId : "";
      loginForm.classList.add("hidden");
      deniedActions.classList.add("hidden");
      panel.classList.remove("hidden");
      statusEl.textContent = "Signed in as admin.";
      const rows = [];
      for (const user of data.users) {
        const detail = await api("/api/admin/users/" + encodeURIComponent(user.userId));
        const sessions = detail.data && detail.data.sessions ? detail.data.sessions : [];
        const sessionText = sessions.length
          ? sessions.map(function (session) {
              return session.sessionId.slice(0, 8) + " · " + session.institutionId + " · " + session.status;
            }).join("<br>")
          : "None";
        let action = "";
        if (user.userId !== currentUserId) {
          action = user.status === "disabled"
            ? '<button data-enable="' + user.userId + '">Re-enable</button>'
            : '<button data-disable="' + user.userId + '">Disable</button>';
        }
        rows.push("<tr><td>" + user.email + "<br><span class='muted'>" + user.role + "</span></td><td>" + user.status + "</td><td>" + sessionText + "</td><td>" + action + "</td></tr>");
      }
      usersEl.innerHTML = "<table><thead><tr><th>User</th><th>Status</th><th>Bait sessions</th><th></th></tr></thead><tbody>" + rows.join("") + "</tbody></table>";
    }

    loginForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      loginError.textContent = "";
      const form = new FormData(loginForm);
      const { response, data } = await api("/api/login", {
        method: "POST",
        body: JSON.stringify({ email: form.get("email"), password: form.get("password") })
      });
      if (!response.ok) {
        loginError.textContent = data && data.error ? data.error : "Sign in failed.";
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
        await api("/api/admin/users/" + encodeURIComponent(disableId) + "/disable", { method: "POST", body: "{}" });
        await loadUsers();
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
