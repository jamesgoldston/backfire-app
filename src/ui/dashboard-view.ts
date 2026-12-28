export function dashboardHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Backfire</title>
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
      --ok: #166534;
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
    main { max-width: 1080px; margin: 0 auto; padding: 32px 24px 72px; }
    h1 { margin: 0 0 8px; color: var(--ink); font-size: 28px; line-height: 1.25; }
    h2 { margin: 0 0 8px; color: var(--ink); font-size: 20px; line-height: 1.3; }
    p { margin: 0 0 16px; max-width: 68ch; }
    .muted { color: var(--muted); }
    .card { background: var(--card); border-radius: var(--radius); box-shadow: var(--shadow); padding: 24px; }
    .stack { display: grid; gap: 24px; }
    .split { display: grid; grid-template-columns: minmax(280px, 400px) 1fr; gap: 24px; align-items: start; }
    .metrics { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
    .metric .label { color: var(--muted); font-size: 13px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; }
    .metric .value { color: var(--ink); font-size: 32px; line-height: 1.2; font-weight: 700; margin-top: 8px; }
    label { display: block; margin: 0 0 16px; color: var(--ink); font-weight: 600; }
    label span { display: block; margin-bottom: 8px; }
    input, select {
      width: 100%; height: 44px; padding: 0 12px;
      border: 1px solid #d6d3d1; border-radius: 8px; font: inherit; color: var(--ink); background: #fff;
    }
    input:focus, select:focus, button:focus, a:focus { outline: 3px solid rgba(194, 65, 12, 0.28); outline-offset: 2px; }
    .password-row { display: flex; gap: 8px; align-items: center; }
    .password-row input { flex: 1; }
    .btn {
      display: inline-flex; align-items: center; justify-content: center;
      min-height: 44px; padding: 0 16px; border-radius: 8px; border: 0;
      font: inherit; font-weight: 600; cursor: pointer; text-decoration: none;
    }
    .btn-primary { background: var(--brand); color: #fff; }
    .btn-secondary { background: #fff; color: var(--ink); border: 1px solid #d6d3d1; }
    .btn-danger { background: var(--err); color: #fff; }
    .btn-quiet { background: transparent; color: var(--muted); border: 0; padding: 0 8px; }
    .hint { display: block; margin-top: 8px; color: var(--muted); font-weight: 400; }
    .error { color: var(--err); font-weight: 600; }
    .ok { color: var(--ok); font-weight: 600; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 12px 8px; text-align: left; border-bottom: 1px solid var(--line); vertical-align: top; }
    th { color: var(--muted); font-size: 13px; font-weight: 600; }
    td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; }
    .chip { display: inline-flex; align-items: center; gap: 6px; border-radius: 999px; padding: 4px 8px; font-size: 13px; font-weight: 600; }
    .chip-ok { background: #dcfce7; color: #166534; }
    .chip-warn { background: #fef3c7; color: #92400e; }
    .chip-err { background: #fee2e2; color: #991b1b; }
    .choice {
      display: block; width: 100%; text-align: left; padding: 16px; border-radius: 12px;
      border: 1px solid #d6d3d1; background: #fff; cursor: pointer; font: inherit;
    }
    .choice[aria-pressed="true"] { border-color: var(--brand); box-shadow: 0 0 0 3px rgba(194, 65, 12, 0.16); }
    .row { display: flex; gap: 12px; flex-wrap: wrap; align-items: center; }
    .grow { flex: 1; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    a { color: var(--brand); }
    .unlock-url { word-break: break-all; }
    .tx-row { display: grid; grid-template-columns: minmax(200px, 1.2fr) 1.4fr 120px 120px auto; gap: 8px; margin-bottom: 8px; align-items: end; }
    .account-row { display: grid; grid-template-columns: 1fr 1fr 140px; gap: 8px; margin-bottom: 8px; }
    .confirm { display: flex; gap: 12px; justify-content: flex-end; margin-top: 16px; }
    code { font-size: 14px; }
    @media (max-width: 860px) {
      .split, .metrics, .grid-2, .tx-row, .account-row { grid-template-columns: 1fr; }
      header, main { padding-left: 16px; padding-right: 16px; }
    }
  </style>
</head>
<body>
  <header>
    <strong>Backfire</strong>
    <div id="who" class="muted">Signed out</div>
  </header>
  <main id="app"></main>
  <script>
    const app = document.getElementById("app");
    const who = document.getElementById("who");
    const state = { user: null, sessions: [], institutions: [], current: null, ledger: null, unlockUrl: "", confirmRevoke: false };

    function escapeHtml(value) {
      return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
    }
    function centsFromInput(value) {
      const n = Number(String(value).replace(/[^0-9.-]/g, ""));
      return Number.isFinite(n) ? Math.round(n * 100) : 0;
    }
    function chip(status) {
      if (status === "active") return '<span class="chip chip-ok">Active</span>';
      if (status === "expired") return '<span class="chip chip-warn">Expired</span>';
      return '<span class="chip chip-err">Revoked</span>';
    }
    async function api(path, options) {
      const response = await fetch(path, Object.assign({ credentials: "same-origin", headers: { "content-type": "application/json" } }, options || {}));
      const data = await response.json().catch(function () { return {}; });
      return { response: response, data: data };
    }
    function setWho() {
      if (!state.user) {
        who.textContent = "Signed out";
        return;
      }
      who.innerHTML = escapeHtml(state.user.email) + ' · <button class="btn btn-secondary" id="logout" type="button">Sign out</button>';
      document.getElementById("logout").onclick = async function () {
        await api("/api/logout", { method: "POST", body: "{}" });
        state.user = null; state.current = null; state.ledger = null;
        renderAuth();
      };
    }

    function renderAuth(mode) {
      setWho();
      const signup = mode === "signup";
      app.innerHTML = '<div class="split"><section class="card"><h1>' + (signup ? "Create your Backfire account" : "Sign in to Backfire") + '</h1><p class="muted">Start a bait session, edit the fake ledger, and open the Hearthwell portal on the machine you control.</p><form id="auth-form"><label><span>Email</span><input name="email" type="email" autocomplete="username" required></label><label><span>Password</span><span class="password-row"><input id="password" name="password" type="password" autocomplete="' + (signup ? "new-password" : "current-password") + '" required minlength="10"><button class="btn btn-secondary" type="button" id="toggle">Show</button></span><small class="hint" id="pw-hint">Use at least 10 characters.</small></label><p class="error" id="auth-error" hidden></p><button class="btn btn-primary" type="submit">' + (signup ? "Create account" : "Sign in") + '</button></form><p style="margin-top:16px"><button class="btn btn-quiet" type="button" id="switch">' + (signup ? "Already have an account? Sign in" : "Need an account? Create one") + '</button></p></section><section class="card"><h2>What you can do here</h2><p>Backfire gives you a fictional credit union portal that only opens with a one-time unlock link. You edit the member name, balances, and activity, then follow the hosts-file steps on Windows, macOS, or Linux.</p><p class="muted">The portal is original Hearthwell Credit Union design. It is not a copy of a real bank.</p></section></div>';
      const password = document.getElementById("password");
      const hint = document.getElementById("pw-hint");
      password.addEventListener("input", function () {
        if (!signup) return;
        hint.textContent = password.value.length >= 10 ? "Password length looks good." : "Use at least 10 characters.";
        hint.className = password.value.length >= 10 ? "hint ok" : "hint";
      });
      document.getElementById("toggle").onclick = function () {
        const hidden = password.type === "password";
        password.type = hidden ? "text" : "password";
        this.textContent = hidden ? "Hide" : "Show";
      };
      document.getElementById("switch").onclick = function () { renderAuth(signup ? "login" : "signup"); };
      document.getElementById("auth-form").onsubmit = async function (event) {
        event.preventDefault();
        const form = new FormData(event.target);
        const value = String(form.get("password") || "");
        const error = document.getElementById("auth-error");
        if (signup && value.length < 10) {
          error.hidden = false;
          error.textContent = "Password must be at least 10 characters.";
          return;
        }
        const result = await api(signup ? "/api/signup" : "/api/login", {
          method: "POST",
          body: JSON.stringify({ email: form.get("email"), password: value })
        });
        if (!result.response.ok) {
          error.hidden = false;
          error.textContent = result.data.error || "Could not complete that request.";
          return;
        }
        state.user = result.data.user;
        await loadHome();
      };
    }

    async function loadHome() {
      setWho();
      const [sessions, institutions] = await Promise.all([api("/api/sessions"), api("/api/institutions")]);
      if (!sessions.response.ok) {
        state.user = null;
        renderAuth();
        return;
      }
      state.sessions = sessions.data.sessions || [];
      state.institutions = institutions.data.institutions || [];
      renderHome();
    }

    function renderHome() {
      const active = state.sessions.filter(function (s) { return s.status === "active"; }).length;
      const rows = state.sessions.map(function (session) {
        return '<tr><td>' + escapeHtml(session.institutionName || session.institutionId) + '<div class="muted">' + escapeHtml(session.hostname || "") + '</div></td><td>' + chip(session.status) + '</td><td class="num">' + escapeHtml(new Date(session.createdAt).toLocaleString()) + '</td><td><button class="btn btn-secondary" data-open="' + escapeHtml(session.sessionId) + '">Open session</button></td></tr>';
      }).join("");
      const empty = '<div><p>No bait sessions yet.</p><p class="muted">Start a Hearthwell session to edit a fake ledger and get an unlock link.</p><button class="btn btn-primary" id="start-empty" type="button">Start a session</button></div>';
      const headerAction = state.sessions.length ? '<button class="btn btn-primary" id="start" type="button">Start a session</button>' : "";
      app.innerHTML = '<div class="stack"><div><h1>Your bait sessions</h1><p class="muted">Create a session, edit the fake ledger, then open the portal with the unlock link.</p></div><div class="metrics"><article class="card metric"><div class="label">Active sessions</div><div class="value">' + active + '</div></article><article class="card metric"><div class="label">All sessions</div><div class="value">' + state.sessions.length + '</div></article><article class="card metric"><div class="label">Institutions</div><div class="value">' + state.institutions.length + '</div></article></div><section class="card"><div class="row"><h2 class="grow">Sessions</h2>' + headerAction + '</div>' + (state.sessions.length ? '<table><thead><tr><th>Institution</th><th>Status</th><th class="num">Created</th><th></th></tr></thead><tbody>' + rows + '</tbody></table>' : empty) + '</section></div>';
      const start = document.getElementById("start") || document.getElementById("start-empty");
      if (start) start.onclick = renderStart;
      app.querySelectorAll("[data-open]").forEach(function (button) {
        button.onclick = function () { openSession(button.getAttribute("data-open")); };
      });
    }

    function renderStart() {
      const cards = state.institutions.map(function (inst, index) {
        return '<button class="choice" type="button" data-inst="' + escapeHtml(inst.id) + '" aria-pressed="' + (index === 0 ? "true" : "false") + '"><strong>' + escapeHtml(inst.name) + '</strong><div class="muted">' + escapeHtml(inst.hostname) + '</div><div>Fictional credit union portal with accounts, activity, and a transfer screen.</div></button>';
      }).join("");
      app.innerHTML = '<div class="stack"><p><button class="btn btn-quiet" id="back" type="button">Back to sessions</button></p><section class="card"><h1>Start a bait session</h1><p class="muted">Choose the institution the portal should present. Hearthwell is the Phase 1 option.</p><div class="stack" id="choices">' + cards + '</div><p class="error" id="start-error" hidden></p><div class="row" style="margin-top:24px"><button class="btn btn-secondary" id="cancel" type="button">Cancel</button><button class="btn btn-primary" id="create" type="button">Create session</button></div></section></div>';
      document.getElementById("back").onclick = renderHome;
      document.getElementById("cancel").onclick = renderHome;
      let selected = state.institutions[0] && state.institutions[0].id;
      app.querySelectorAll("[data-inst]").forEach(function (button) {
        button.onclick = function () {
          selected = button.getAttribute("data-inst");
          app.querySelectorAll("[data-inst]").forEach(function (other) { other.setAttribute("aria-pressed", other === button ? "true" : "false"); });
        };
      });
      document.getElementById("create").onclick = async function () {
        const result = await api("/api/sessions", { method: "POST", body: JSON.stringify({ institutionId: selected }) });
        if (!result.response.ok) {
          const error = document.getElementById("start-error");
          error.hidden = false;
          error.textContent = result.data.error || "Could not create the session.";
          return;
        }
        await openSession(result.data.sessionId, result.data.unlockUrl);
      };
    }

    async function openSession(sessionId, unlockUrl) {
      const result = await api("/api/sessions/" + sessionId);
      if (!result.response.ok) {
        renderHome();
        return;
      }
      state.current = result.data.session;
      state.ledger = result.data.ledger;
      state.unlockUrl = unlockUrl || "";
      state.confirmRevoke = false;
      renderSession();
    }

    function renderSession() {
      const session = state.current;
      const ledger = state.ledger;
      const local = location.hostname === "localhost" || location.hostname === "127.0.0.1" || location.hostname.endsWith(".workers.dev");
      const helper = function (os) { return "/helpers/hosts?os=" + os + (local ? "&local=1" : ""); };
      if (!ledger) {
        app.innerHTML = '<div class="stack"><p><button class="btn btn-quiet" id="back" type="button">Back to sessions</button></p><section class="card"><h1>Session closed</h1><p>This session is ' + escapeHtml(session.status) + '. The ledger is no longer available.</p>' + chip(session.status) + '<p><button class="btn btn-primary" id="home" type="button">Back to sessions</button></p></section></div>';
        document.getElementById("back").onclick = loadHome;
        document.getElementById("home").onclick = loadHome;
        return;
      }
      const accounts = ledger.accounts.map(function (account, index) {
        return '<div class="account-row"><label><span>Nickname</span><input data-acc-nick="' + index + '" value="' + escapeHtml(account.nickname) + '"></label><label><span>Type</span><input data-acc-kind="' + index + '" value="' + escapeHtml(account.kind) + '"></label><label><span>Balance</span><input data-acc-bal="' + index + '" inputmode="decimal" value="' + (account.balanceCents / 100).toFixed(2) + '"></label></div>';
      }).join("");
      const txs = ledger.transactions.map(function (tx, index) {
        return '<div class="tx-row"><label><span>Account</span><select data-tx-acc="' + index + '">' + ledger.accounts.map(function (account) { return '<option value="' + escapeHtml(account.accountId) + '"' + (account.accountId === tx.accountId ? " selected" : "") + '>' + escapeHtml(account.nickname) + '</option>'; }).join("") + '</select></label><label><span>Description</span><input data-tx-desc="' + index + '" value="' + escapeHtml(tx.description) + '"></label><label><span>Amount</span><input data-tx-amt="' + index + '" inputmode="decimal" value="' + (tx.amountCents / 100).toFixed(2) + '"></label><label><span>Balance after</span><input data-tx-after="' + index + '" inputmode="decimal" value="' + (tx.balanceAfterCents / 100).toFixed(2) + '"></label><button class="btn btn-quiet" type="button" data-tx-del="' + index + '">Remove</button></div>';
      }).join("");
      const revokeBlock = state.confirmRevoke
        ? '<section class="card"><h2>Revoke this session?</h2><p>The portal will stop opening. This cannot be undone.</p><div class="confirm"><button class="btn btn-secondary" id="cancel-revoke" type="button">Cancel</button><button class="btn btn-danger" id="confirm-revoke" type="button">Revoke session</button></div></section>'
        : "";
      app.innerHTML = '<div class="stack"><p><button class="btn btn-quiet" id="back" type="button">Back to sessions</button></p><div class="row"><div class="grow"><h1>' + escapeHtml(session.institutionName || "Hearthwell Credit Union") + '</h1><p class="muted">' + escapeHtml(session.hostname) + ' · ' + chip(session.status) + '</p></div><button class="btn btn-secondary" id="revoke" type="button">Revoke session</button></div>' +
        revokeBlock +
        (state.unlockUrl ? '<section class="card"><h2>Unlock link</h2><p>Open this once on the machine that has the hosts file. The link works a single time.</p><p class="unlock-url"><a href="' + escapeHtml(state.unlockUrl) + '">' + escapeHtml(state.unlockUrl) + '</a></p><div class="row"><button class="btn btn-secondary" id="copy-unlock" type="button">Copy unlock link</button></div><p class="muted">Portal member number: ' + escapeHtml(ledger.member.memberNumber) + '. Any password is accepted after unlock.</p></section>' : '<section class="card"><h2>Unlock link</h2><p class="muted">The original unlock link is shown only when the session is created or reminted.</p><button class="btn btn-secondary" id="remint" type="button">Issue a new unlock link</button></section>') +
        '<section class="card"><h2>Hosts file</h2><p>Map the Hearthwell hostnames on the bait machine only. Download the helper for that computer, then run it.</p><div class="row"><a class="btn btn-secondary" href="' + helper("windows") + '">Download Windows helper</a><a class="btn btn-secondary" href="' + helper("macos") + '">Download macOS helper</a><a class="btn btn-secondary" href="' + helper("linux") + '">Download Linux helper</a></div><p class="muted" style="margin-top:16px">Windows: run the PowerShell file as Administrator. macOS and Linux: run <code>sudo bash backfire-hosts.sh</code>.</p></section>' +
        '<section class="card"><h2>Fake ledger</h2><p class="muted">These values appear in the Hearthwell portal after unlock.</p><form id="ledger-form"><div class="grid-2"><label><span>Member name</span><input name="displayName" value="' + escapeHtml(ledger.member.displayName) + '" required></label><label><span>Member number</span><input name="memberNumber" value="' + escapeHtml(ledger.member.memberNumber) + '" required></label></div><h2>Accounts</h2>' + accounts + '<h2>Transactions</h2>' + (txs || '<p class="muted">No transactions yet.</p>') + '<div class="row"><button class="btn btn-secondary" id="add-tx" type="button">Add transaction</button><button class="btn btn-primary" type="submit">Save ledger</button></div><p class="error" id="ledger-error" hidden></p><p class="ok" id="ledger-ok" hidden></p></form></section></div>';
      document.getElementById("back").onclick = loadHome;
      const copyUnlock = document.getElementById("copy-unlock");
      if (copyUnlock) copyUnlock.onclick = async function () {
        try {
          await navigator.clipboard.writeText(state.unlockUrl);
          copyUnlock.textContent = "Copied";
        } catch (err) {
          copyUnlock.textContent = "Copy failed";
        }
      };
      const remint = document.getElementById("remint");
      if (remint) remint.onclick = async function () {
        const result = await api("/api/sessions/" + session.sessionId + "/unlock", { method: "POST", body: "{}" });
        if (!result.response.ok) { alert(result.data.error || "Could not issue a new unlock link."); return; }
        state.unlockUrl = result.data.unlockUrl;
        renderSession();
      };
      document.getElementById("revoke").onclick = function () {
        state.confirmRevoke = true;
        renderSession();
      };
      const cancelRevoke = document.getElementById("cancel-revoke");
      if (cancelRevoke) cancelRevoke.onclick = function () { state.confirmRevoke = false; renderSession(); };
      const confirmRevoke = document.getElementById("confirm-revoke");
      if (confirmRevoke) confirmRevoke.onclick = async function () {
        const result = await api("/api/sessions/" + session.sessionId + "/revoke", { method: "POST", body: "{}" });
        if (!result.response.ok) { alert(result.data.error || "Could not revoke the session."); return; }
        await loadHome();
      };
      document.getElementById("add-tx").onclick = function () {
        state.ledger.transactions.push({ txId: crypto.randomUUID(), accountId: ledger.accounts[0].accountId, postedAt: Date.now(), description: "New activity", amountCents: 0, balanceAfterCents: ledger.accounts[0].balanceCents });
        renderSession();
      };
      app.querySelectorAll("[data-tx-del]").forEach(function (button) {
        button.onclick = function () {
          state.ledger.transactions.splice(Number(button.getAttribute("data-tx-del")), 1);
          renderSession();
        };
      });
      document.getElementById("ledger-form").onsubmit = async function (event) {
        event.preventDefault();
        const form = event.target;
        const next = {
          member: { displayName: form.displayName.value.trim(), memberNumber: form.memberNumber.value.trim() },
          accounts: ledger.accounts.map(function (account, index) {
            return { accountId: account.accountId, nickname: form.querySelector('[data-acc-nick="' + index + '"]').value.trim(), kind: form.querySelector('[data-acc-kind="' + index + '"]').value.trim(), balanceCents: centsFromInput(form.querySelector('[data-acc-bal="' + index + '"]').value) };
          }),
          transactions: ledger.transactions.map(function (tx, index) {
            return { txId: tx.txId, accountId: form.querySelector('[data-tx-acc="' + index + '"]').value, postedAt: tx.postedAt, description: form.querySelector('[data-tx-desc="' + index + '"]').value.trim(), amountCents: centsFromInput(form.querySelector('[data-tx-amt="' + index + '"]').value), balanceAfterCents: centsFromInput(form.querySelector('[data-tx-after="' + index + '"]').value) };
          })
        };
        next.accounts.forEach(function (account, index) {
          const delta = account.balanceCents - ledger.accounts[index].balanceCents;
          if (!delta) return;
          next.transactions.forEach(function (tx) {
            if (tx.accountId === account.accountId) tx.balanceAfterCents += delta;
          });
        });
        const result = await api("/api/sessions/" + session.sessionId + "/ledger", { method: "PUT", body: JSON.stringify(next) });
        const error = document.getElementById("ledger-error");
        const ok = document.getElementById("ledger-ok");
        if (!result.response.ok) {
          error.hidden = false; ok.hidden = true;
          error.textContent = result.data.error || "Could not save the ledger.";
          return;
        }
        state.ledger = result.data.ledger;
        renderSession();
        const saved = document.getElementById("ledger-ok");
        if (saved) {
          saved.hidden = false;
          saved.textContent = "Ledger saved. The portal will show these values.";
        }
      };
    }

    async function boot() {
      const me = await api("/api/me");
      if (me.response.ok) {
        state.user = me.data.user;
        await loadHome();
        return;
      }
      renderAuth();
    }
    boot();
  </script>
</body>
</html>`;
}
