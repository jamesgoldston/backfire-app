export function dashboardHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Backfire console</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Commissioner:wght@400;500;600;700&family=Mona+Sans:wght@600&family=Red+Hat+Mono:wght@400;500&display=swap" rel="stylesheet">
  <style>
    :root {
      --primary: #90CDFD;
      --on-primary: #00344F;
      --primary-container: #3B7CA8;
      --secondary-container: #364B5D;
      --on-secondary-container: #E6F2FF;
      --success: #6DD58C;
      --success-container: #0F522B;
      --on-success-container: #B9F6CA;
      --warning: #F8BC67;
      --warning-container: #633F00;
      --on-warning-container: #FFDDB4;
      --error: #FFB4AB;
      --error-container: #93000A;
      --on-error-container: #FFDAD6;
      --bg: #111417;
      --on: #E1E2E6;
      --low: #191C1F;
      --container: #1D2023;
      --high: #272A2D;
      --highest: #323538;
      --lowest: #0B0F11;
      --variant: #C0C7CF;
      --outline: #8A9199;
      --line: #41484E;
      --sidebar: 240px;
      --radius: 8px;
      --radius-md: 12px;
    }
    * { box-sizing: border-box; }
    [hidden] { display: none !important; }
    html, body { margin: 0; }
    body {
      font-family: Commissioner, "Segoe UI", sans-serif;
      font-size: 14px;
      line-height: 1.5;
      color: var(--on);
      background: var(--bg);
    }
    h1, h2, .brand-name { font-family: "Mona Sans", Commissioner, sans-serif; font-weight: 600; color: var(--on); }
    h1 { margin: 0 0 8px; font-size: 24px; line-height: 32px; letter-spacing: -0.25px; }
    h2 { margin: 0 0 8px; font-size: 18px; line-height: 26px; }
    p { margin: 0 0 16px; max-width: 68ch; }
    .muted { color: var(--variant); }
    .mono, .credential-value, .invite-code { font-family: "Red Hat Mono", ui-monospace, monospace; font-variant-numeric: tabular-nums; }
    a { color: var(--primary); }
    .app { min-height: 100vh; display: grid; grid-template-columns: var(--sidebar) minmax(0, 1fr); }
    body.signed-out .app { grid-template-columns: minmax(0, 1fr); }
    body.signed-out .sidebar, body.signed-out .mobile-bar { display: none; }
    .sidebar {
      background: var(--low); border-right: 1px solid var(--line);
      padding: 16px; display: flex; flex-direction: column; gap: 24px;
      min-height: 100vh; height: 100vh; position: sticky; top: 0; overflow: auto;
    }
    .brand { display: flex; align-items: center; gap: 12px; color: var(--on); text-decoration: none; }
    .brand-mark {
      width: 32px; height: 32px; border-radius: 8px; background: var(--primary-container); color: #fff;
      display: inline-flex; align-items: center; justify-content: center; flex: none;
    }
    .brand-name { font-size: 18px; line-height: 26px; }
    .brand-host { display: block; font-family: "Red Hat Mono", monospace; font-size: 12px; color: var(--outline); }
    .sidebar nav { display: flex; flex-direction: column; gap: 4px; }
    .nav-label { padding: 16px 12px 8px; color: var(--outline); font-size: 12px; font-weight: 600; letter-spacing: 0.4px; text-transform: uppercase; }
    .nav-btn {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      width: 100%; min-height: 40px; padding: 8px 12px; border: 0; border-radius: 8px;
      background: transparent; color: var(--variant); font: inherit; font-weight: 500; text-align: left; cursor: pointer;
    }
    .nav-btn:hover { background: var(--high); color: var(--on); }
    .nav-btn[aria-current="page"] { background: var(--secondary-container); color: var(--on-secondary-container); font-weight: 600; }
    .nav-count { min-width: 24px; height: 24px; padding: 0 8px; border-radius: 999px; background: var(--highest); color: var(--on); font-size: 12px; display: inline-flex; align-items: center; justify-content: center; }
    .sidebar-foot { margin-top: auto; padding-top: 16px; border-top: 1px solid var(--line); display: flex; flex-direction: column; align-items: stretch; gap: 8px; }
    .who-chip { display: flex; align-items: center; gap: 12px; min-width: 0; }
    .who-chip .mono { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    #logout-side { width: 100%; white-space: nowrap; }
    .nav-scrim { display: none; }
    .avatar { width: 36px; height: 36px; border-radius: 999px; background: var(--secondary-container); color: var(--on-secondary-container); display: inline-flex; align-items: center; justify-content: center; font-weight: 600; flex: none; }
    .workspace { min-width: 0; display: flex; flex-direction: column; }
    header.topbar, .mobile-bar {
      display: none; justify-content: space-between; align-items: center; gap: 16px;
      padding: 12px 16px; background: var(--low); border-bottom: 1px solid var(--line);
    }
    body.signed-out header.topbar { display: flex; }
    main { width: 100%; padding: 24px 24px 72px; }
    .card { background: var(--container); border: 1px solid var(--line); border-radius: var(--radius-md); padding: 16px; min-width: 0; }
    .stack { display: grid; grid-template-columns: minmax(0, 1fr); gap: 24px; }
    .stack > * { min-width: 0; }
    .split { display: grid; grid-template-columns: minmax(280px, 1fr) minmax(320px, 460px); gap: 32px; align-items: center; min-height: calc(100vh - 96px); }
    .page-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; margin-bottom: 24px; }
    .page-head .copy { min-width: 0; }
    .home-grid, .session-grid, .start-grid, .admin-grid, .pair-grid {
      display: grid; grid-template-columns: minmax(0, 1fr); gap: 24px; align-items: start;
    }
    .session-grid, .start-grid, .admin-grid, .pair-grid {
      grid-template-columns: minmax(0, 1.4fr) minmax(280px, 0.8fr);
    }
    .start-grid { grid-template-columns: minmax(0, 1.2fr) minmax(280px, 0.8fr); }
    .session-grid { grid-template-columns: minmax(0, 1.15fr) minmax(280px, 0.85fr); }
    .metrics { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; margin-bottom: 24px; }
    .metric .label { color: var(--variant); font-size: 13px; font-weight: 500; }
    .metric .value { color: var(--on); font-family: "Mona Sans", Commissioner, sans-serif; font-size: 36px; line-height: 44px; font-weight: 600; margin-top: 8px; }
    label { display: block; margin: 0 0 16px; color: var(--on); font-weight: 500; }
    label span { display: block; margin-bottom: 8px; }
    input, select, textarea {
      width: 100%; padding: 0 12px;
      border: 1px solid var(--line); border-radius: 6px; font: inherit; color: var(--on); background: var(--lowest);
    }
    input, select { height: 44px; }
    input[type="file"] { height: auto; padding: 8px 12px; }
    textarea { min-height: 96px; padding: 12px; resize: vertical; }
    input:focus, select:focus, textarea:focus, button:focus, a:focus { outline: 2px solid var(--primary); outline-offset: 2px; }
    input[aria-invalid="true"] { border-color: var(--error); }
    .password-row { display: flex; gap: 8px; align-items: center; }
    .password-row input { flex: 1; }
    .btn {
      display: inline-flex; align-items: center; justify-content: center;
      min-height: 40px; padding: 0 16px; border-radius: 8px; border: 0;
      font: inherit; font-weight: 600; cursor: pointer; text-decoration: none;
    }
    .btn-primary { background: var(--primary); color: var(--on-primary); }
    .btn-secondary { background: var(--high); color: var(--on); border: 1px solid var(--line); }
    .btn-danger { background: var(--error-container); color: var(--on-error-container); }
    .btn-quiet { background: transparent; color: var(--variant); border: 0; padding: 0 8px; }
    .btn[disabled] { opacity: 0.55; cursor: not-allowed; }
    .hint { display: block; margin-top: 8px; color: var(--variant); font-weight: 400; }
    .error { color: var(--error); font-weight: 600; }
    .ok { color: var(--success); font-weight: 600; }
    table { width: 100%; border-collapse: collapse; }
    .table-scroll { width: 100%; overflow-x: auto; }
    th, td { padding: 12px 16px; text-align: left; border-bottom: 1px solid var(--line); vertical-align: top; }
    .user-table { min-width: 0; }
    .user-table td.num, .user-table th.num, .user-table .btn { white-space: nowrap; }
    .session-table td.num, .session-table .btn { white-space: nowrap; }
    .session-table td.row-actions { width: 1%; white-space: nowrap; }
    .session-table .chip { white-space: nowrap; }
    .cell-label { display: none; }
    .invite-code { font-size: 16px; font-weight: 600; color: var(--on); word-break: break-all; }
    th { color: var(--variant); font-size: 12px; font-weight: 600; letter-spacing: 0.4px; text-transform: uppercase; }
    td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; }
    .table-wrap { width: 100%; max-width: 100%; overflow-x: auto; }
    .evidence-table td.file, .evidence-table th.file { min-width: 120px; overflow-wrap: break-word; }
    .evidence-table td.nowrap, .evidence-table th.nowrap { white-space: nowrap; }
    .evidence-table .file-when { display: none; }
    .chip { display: inline-flex; align-items: center; gap: 6px; border-radius: 999px; padding: 4px 8px; font-size: 12px; font-weight: 600; white-space: nowrap; width: max-content; max-width: 100%; }
    .chip-ok { background: var(--success-container); color: var(--on-success-container); }
    .chip-warn { background: var(--warning-container); color: var(--on-warning-container); }
    .chip-err { background: var(--error-container); color: var(--on-error-container); }
    .chip-muted { background: var(--highest); color: var(--variant); }
    .choice {
      display: block; width: 100%; min-width: 0; text-align: left; padding: 16px; border-radius: 12px;
      border: 1px solid var(--line); background: var(--low); cursor: pointer; font: inherit; color: var(--on);
      overflow-wrap: break-word;
    }
    .choice .mono { font-size: 12px; }
    .choice[aria-pressed="true"] { border-color: var(--primary); background: var(--secondary-container); }
    .choice[disabled] { cursor: not-allowed; opacity: 0.7; }
    .check { display: flex; gap: 12px; align-items: flex-start; font-weight: 600; color: var(--on); }
    .check input { width: 20px; height: 20px; margin-top: 4px; }
    .sms-log { list-style: none; margin: 0 0 16px; padding: 0; }
    .sms-log li { padding: 12px 0; border-bottom: 1px solid var(--line); }
    .sms-log li:last-child { border-bottom: 0; }
    .catalog { display: grid; grid-template-columns: 1fr; gap: 16px; }
    .tool-card { border: 1px solid var(--line); border-radius: 12px; padding: 16px; background: var(--low); }
    .tool-card strong { display: block; color: var(--on); margin-bottom: 8px; }
    .row { display: flex; gap: 12px; flex-wrap: wrap; align-items: center; }
    .grow { flex: 1; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .bank-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
    .field-short { max-width: 240px; }
    .doc-table td.file, .doc-table th.file { min-width: 160px; overflow-wrap: anywhere; }
    .doc-table td.action, .doc-table th.action { white-space: nowrap; }
    .doc-table .file-mark { display: none; }
    .credential-value { font-size: 14px; color: var(--on); word-break: break-all; }
    .tx-row { display: grid; grid-template-columns: minmax(160px, 1.2fr) 1.4fr 120px 120px auto; gap: 8px; margin-bottom: 8px; align-items: end; }
    .account-row { display: grid; grid-template-columns: 1fr 1fr 140px; gap: 8px; margin-bottom: 8px; }
    .confirm { display: flex; gap: 12px; justify-content: flex-end; flex-wrap: wrap; margin-top: 16px; }
    td.row-actions { text-align: right; vertical-align: middle; }
    .note { padding: 12px 0; border-bottom: 1px solid var(--line); }
    .note:last-child { border-bottom: 0; padding-bottom: 0; }
    .timeline { list-style: none; margin: 0; padding: 0; }
    .timeline li { display: grid; grid-template-columns: 140px 1fr; gap: 16px; padding: 12px 0; border-bottom: 1px solid var(--line); }
    .timeline li:last-child { border-bottom: 0; }
    code { font-size: 13px; font-family: "Red Hat Mono", monospace; }
    .auth-wrap { max-width: 1120px; margin: 0 auto; }
    .auth-points { display: grid; gap: 16px; }
    .auth-point { display: grid; grid-template-columns: 40px 1fr; gap: 12px; }
    .auth-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 4px; border: 1px solid var(--line); border-radius: 8px; background: var(--lowest); margin-bottom: 24px; }
    .auth-tabs button { min-height: 40px; border: 0; border-radius: 6px; background: transparent; color: var(--variant); font: inherit; font-weight: 600; cursor: pointer; }
    .auth-tabs button[aria-selected="true"] { background: var(--secondary-container); color: var(--on-secondary-container); }
    .inbox-list { display: grid; gap: 12px; }
    .inbox-item { display: grid; grid-template-columns: 40px minmax(0, 1fr) auto; gap: 12px; align-items: start; padding: 16px; border: 1px solid var(--line); border-radius: 12px; background: var(--container); cursor: pointer; text-align: left; color: inherit; font: inherit; width: 100%; }
    .inbox-item .chip { align-self: start; }
    .inbox-item[aria-current="true"] { border-color: var(--primary); }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    @media (max-width: 960px) {
      .app { grid-template-columns: minmax(0, 1fr); }
      .sidebar { display: none; min-height: 0; }
      body.nav-open .sidebar { display: flex; position: fixed; inset: 0 auto 0 0; width: min(280px, 86vw); height: 100vh; z-index: 20; }
      body.nav-open .nav-scrim { display: block; position: fixed; inset: 0; background: rgba(11, 15, 17, 0.64); z-index: 15; border: 0; padding: 0; }
      body.signed-in .mobile-bar { display: flex; }
      .home-grid, .session-grid, .start-grid, .admin-grid, .pair-grid, .split, .metrics, .grid-2, .bank-grid, .tx-row, .account-row, .timeline li { grid-template-columns: 1fr; }
      header.topbar, main { padding-left: 16px; padding-right: 16px; }
      .field-short { max-width: none; }
      .evidence-table .col-type, .evidence-table .col-size, .evidence-table .col-added { display: none; }
      .evidence-table .file-when { display: inline; }
      .user-table, .user-table tbody, .user-table tr, .user-table td { display: block; width: 100%; }
      .user-table { min-width: 0; }
      .user-table thead { display: none; }
      .user-table tr { padding: 12px 0; border-bottom: 1px solid var(--line); }
      .user-table td { border: 0; padding: 4px 0; text-align: left; white-space: normal; }
      .user-table td.num, .user-table td.row-actions { text-align: left; }
      .user-table .btn { white-space: normal; }
      .user-table .cell-label, .session-table .cell-label { display: block; margin-bottom: 4px; color: var(--variant); font-size: 13px; font-weight: 600; }
      .session-table, .session-table tbody, .session-table tr, .session-table td { display: block; width: 100%; }
      .session-table thead { display: none; }
      .session-table tr { padding: 12px 0; border-bottom: 1px solid var(--line); }
      .session-table td { border: 0; padding: 4px 0; text-align: left; white-space: normal; }
      .session-table td.num, .session-table td.row-actions { text-align: left; width: auto; }
      .session-table .btn { white-space: nowrap; }
      .doc-table td.file, .doc-table th.file { min-width: 0; }
      .doc-table .col-mark { display: none; }
      .doc-table .file-mark { display: inline; }
    }
  </style>
</head>
<body class="signed-out">
  <div class="app" id="shell">
    <aside class="sidebar" id="sidebar">
      <a class="brand" href="#" id="nav-brand">
        <span class="brand-mark" aria-hidden="true">&lt;&gt;</span>
        <span><span class="brand-name">Backfire</span><span class="brand-host">backfire.app</span></span>
      </a>
      <nav>
        <button class="nav-btn" id="nav-home" type="button" aria-current="page"><span>Active sessions</span><span class="nav-count" id="nav-session-count">0</span></button>
        <button class="nav-btn nav-start" id="nav-start" type="button">Create session</button>
        <button class="nav-btn" id="nav-inbox" type="button"><span>Text inbox</span></button>
        <button class="nav-btn" id="nav-calls" type="button">Voice &amp; calls</button>
        <button class="nav-btn" id="nav-evidence" type="button">Evidence &amp; history</button>
        <div id="admin-nav" hidden>
          <div class="nav-label">Admin</div>
          <button class="nav-btn" id="nav-users" type="button">User management</button>
          <button class="nav-btn" id="nav-invites" type="button">Invite codes</button>
          <button class="nav-btn" id="nav-audit" type="button">Audit log</button>
        </div>
      </nav>
      <div class="sidebar-foot">
        <div class="who-chip" id="who-chip"><span class="muted">Signed out</span></div>
        <button class="btn btn-secondary" id="logout-side" type="button" hidden>Sign out</button>
      </div>
    </aside>
    <button class="nav-scrim" id="nav-scrim" type="button" aria-label="Close menu"></button>
    <div class="workspace">
      <header class="mobile-bar">
        <button class="btn btn-secondary" id="nav-toggle" type="button">Menu</button>
        <strong class="brand-name">Backfire</strong>
        <button class="btn btn-primary" id="mobile-new" type="button">New</button>
      </header>
      <header class="topbar">
        <strong class="brand-inline">Backfire</strong>
        <div id="who" class="muted">Signed out</div>
      </header>
      <main id="app"></main>
    </div>
  </div>
  <script>
    const app = document.getElementById("app");
    const who = document.getElementById("who");
    const state = {
      user: null,
      sessions: [],
      institutions: [],
      tools: [],
      current: null,
      ledger: null,
      notes: [],
      timeline: [],
      attachedTools: [],
      evidence: [],
      portalEvents: [],
      persona: null,
      documents: [],
      numbers: [],
      phone: null,
      messages: [],
      provider: null,
      bankUsername: "",
      bankPassword: "",
      confirmRevoke: false,
      adminUsers: [],
      adminError: "",
      confirmDisable: null,
      confirmDisableTrigger: null,
      caps: null,
      adminInvites: [],
      adminAudit: [],
      createdInvite: "",
      inviteError: "",
      auditError: "",
      inboxSessionId: "",
      page: "auth"
    };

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
      if (status === "attached") return '<span class="chip chip-ok">Attached</span>';
      if (status === "available") return '<span class="chip chip-ok">Available</span>';
      if (status === "unavailable") return '<span class="chip chip-muted">Unavailable</span>';
      if (status === "not_setup") return '<span class="chip chip-warn">Not set up</span>';
      if (status === "blocked") return '<span class="chip chip-warn">Blocked</span>';
      if (status === "revoked") return '<span class="chip chip-err">Revoked</span>';
      return '<span class="chip chip-err">Revoked</span>';
    }
    function formatWhen(value) {
      return new Date(value).toLocaleString();
    }
    function initials(value) {
      const parts = String(value || "?").trim().split(/\\s+/);
      return ((parts[0] && parts[0][0]) || "?") + ((parts[1] && parts[1][0]) || "");
    }
    async function api(path, options) {
      const response = await fetch(path, Object.assign({ credentials: "same-origin", headers: { "content-type": "application/json" } }, options || {}));
      const data = await response.json().catch(function () { return {}; });
      return { response: response, data: data };
    }
    function setNav(page) {
      state.page = page;
      document.body.classList.remove("nav-open");
      const map = {
        home: "nav-home",
        session: "nav-home",
        start: "nav-start",
        inbox: "nav-inbox",
        calls: "nav-calls",
        evidence: "nav-evidence",
        users: "nav-users",
        invites: "nav-invites",
        audit: "nav-audit"
      };
      ["nav-home", "nav-start", "nav-inbox", "nav-calls", "nav-evidence", "nav-users", "nav-invites", "nav-audit"].forEach(function (id) {
        const el = document.getElementById(id);
        if (el) el.setAttribute("aria-current", map[page] === id ? "page" : "false");
      });
    }
    function setWho() {
      document.body.classList.toggle("signed-in", !!state.user);
      document.body.classList.toggle("signed-out", !state.user);
      const adminNav = document.getElementById("admin-nav");
      const logoutSide = document.getElementById("logout-side");
      const whoChip = document.getElementById("who-chip");
      const count = document.getElementById("nav-session-count");
      if (count) count.textContent = String((state.sessions || []).filter(function (s) { return s.status === "active"; }).length);
      if (!state.user) {
        who.textContent = "Signed out";
        if (whoChip) whoChip.innerHTML = '<span class="muted">Signed out</span>';
        if (adminNav) adminNav.hidden = true;
        if (logoutSide) logoutSide.hidden = true;
        setNav("auth");
        return;
      }
      who.innerHTML = '<span>' + escapeHtml(state.user.email) + '</span> <button class="btn btn-secondary" id="logout" type="button">Sign out</button>';
      if (whoChip) whoChip.innerHTML = '<span class="avatar">' + escapeHtml(initials(state.user.email).toUpperCase()) + '</span><span class="mono">' + escapeHtml(state.user.email) + '</span>';
      if (adminNav) adminNav.hidden = state.user.role !== "admin";
      if (logoutSide) logoutSide.hidden = false;
      const logout = document.getElementById("logout");
      if (logout) logout.onclick = signOut;
      if (logoutSide) logoutSide.onclick = signOut;
    }
    async function signOut() {
      await api("/api/logout", { method: "POST", body: "{}" });
      state.user = null; state.current = null; state.ledger = null;
      state.adminUsers = []; state.adminError = ""; state.confirmDisable = null;
      state.caps = null; state.adminInvites = []; state.adminAudit = [];
      state.createdInvite = ""; state.inviteError = ""; state.auditError = "";
      renderAuth();
    }
    function renderError(title, message, retry) {
      setWho();
      app.innerHTML = '<section class="card"><h1>' + escapeHtml(title) + '</h1><p class="error">' + escapeHtml(message) + '</p><p class="muted">Try the request again, or sign in if this browser is no longer authenticated.</p><div class="row"><button class="btn btn-primary" id="retry" type="button">Try again</button>' + (state.user ? '<button class="btn btn-secondary" id="home" type="button">Back to console</button>' : '<button class="btn btn-secondary" id="signin" type="button">Sign in</button>') + '</div></section>';
      document.getElementById("retry").onclick = retry;
      const home = document.getElementById("home");
      if (home) home.onclick = loadHome;
      const signin = document.getElementById("signin");
      if (signin) signin.onclick = function () { renderAuth(); };
    }

    function renderAuth(mode) {
      setWho();
      const signup = mode === "signup";
      app.innerHTML = '<div class="auth-wrap split"><section><div class="brand" style="margin-bottom:24px"><span class="brand-mark" aria-hidden="true">&lt;&gt;</span><span><span class="brand-name">Backfire</span><span class="brand-host">backfire.app</span></span></div><h1>Calm operator workspace for bait sessions.</h1><p class="muted">One portal for every operator. Admin audit tools appear automatically for workspace administrators.</p><div class="auth-points"><div class="auth-point"><span class="avatar">1</span><div><strong>Persona and bait provisioning</strong><p class="muted">Generate or type a persona, choose a fictional institution, and keep bank credentials on the session.</p></div></div><div class="auth-point"><span class="avatar">2</span><div><strong>Assigned phone numbers</strong><p class="muted">Generate a number or reuse one this account owns. Live texts stay blocked until a number provider is connected.</p></div></div><div class="auth-point"><span class="avatar">3</span><div><strong>Role-aware operator portal</strong><p class="muted">One workspace for every operator, without tools shown automatically for admins.</p></div></div></div></section><section class="card"><div class="auth-tabs" role="tablist"><button type="button" id="tab-signin" aria-selected="' + (signup ? "false" : "true") + '">Sign in</button><button type="button" id="tab-invite" aria-selected="' + (signup ? "true" : "false") + '">Create account</button></div><h1>' + (signup ? "Create your Backfire account" : "Sign in to Backfire") + '</h1><p class="muted">' + (signup ? "Signup is invite-only. Ask the platform admin for a code. The designated admin account can be created without a code." : "Open the operator console, start a bait session, and keep private notes on the machine you control.") + '</p><form id="auth-form" novalidate><label><span>Email</span><input name="email" type="email" autocomplete="username" required></label>' + (signup ? '<label><span>Invite code</span><input id="invite-code" name="inviteCode" type="text" autocomplete="one-time-code" aria-describedby="invite-hint invite-error"><small class="hint" id="invite-hint">Required for member accounts.</small><p class="error" id="invite-error" hidden></p></label>' : "") + '<label><span>Password</span><span class="password-row"><input id="password" name="password" type="password" autocomplete="' + (signup ? "new-password" : "current-password") + '" required minlength="10"><button class="btn btn-secondary" type="button" id="toggle">Show</button></span><small class="hint" id="pw-hint">Use at least 10 characters.</small></label><p class="error" id="auth-error" hidden></p><button class="btn btn-primary" type="submit" style="width:100%">' + (signup ? "Create account" : "Sign in") + '</button></form><p class="muted" style="margin-top:16px">Backfire is an operator console for scam-baiting on machines and accounts you control. Fake institution portals are one bait tool. Each session gets a bank username and password for the bait to use on the sign-in form. Bank portals use original fictional designs. They are not copies of a real bank or credit union.</p></section></div>';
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
      document.getElementById("tab-signin").onclick = function () { renderAuth("login"); };
      document.getElementById("tab-invite").onclick = function () { renderAuth("signup"); };
      document.getElementById("auth-form").onsubmit = async function (event) {
        event.preventDefault();
        const form = new FormData(event.target);
        const email = String(form.get("email") || "").trim();
        const value = String(form.get("password") || "");
        const error = document.getElementById("auth-error");
        const inviteError = document.getElementById("invite-error");
        const inviteField = document.querySelector('input[name="inviteCode"]');
        const inviteCode = String(form.get("inviteCode") || "").trim();
        error.hidden = true;
        error.textContent = "";
        if (inviteError) {
          inviteError.hidden = true;
          inviteError.textContent = "";
        }
        if (inviteField) inviteField.removeAttribute("aria-invalid");
        if (!email) {
          error.hidden = false;
          error.textContent = "Enter an email address.";
          return;
        }
        if (signup && email.toLowerCase() !== "james@goldston.net" && !inviteCode) {
          if (inviteError) {
            inviteError.hidden = false;
            inviteError.textContent = "Enter the invite code from the platform admin.";
          }
          if (inviteField) {
            inviteField.setAttribute("aria-invalid", "true");
            inviteField.focus();
          }
          return;
        }
        if (!value) {
          error.hidden = false;
          error.textContent = "Enter a password.";
          return;
        }
        if (signup && value.length < 10) {
          error.hidden = false;
          error.textContent = "Password must be at least 10 characters.";
          return;
        }
        const result = await api(signup ? "/api/signup" : "/api/login", {
          method: "POST",
          body: JSON.stringify({ email: form.get("email"), password: value, inviteCode: inviteCode })
        });
        if (!result.response.ok) {
          const message = result.data.error || "Could not complete that request.";
          if (inviteField && /invite/i.test(message) && inviteError) {
            inviteError.hidden = false;
            inviteError.textContent = message;
            inviteField.setAttribute("aria-invalid", "true");
            inviteField.focus();
          } else {
            error.hidden = false;
            error.textContent = message;
          }
          return;
        }
        state.user = result.data.user;
        await loadHome();
      };
    }

    async function enrichSessions() {
      state.sessions = await Promise.all((state.sessions || []).map(async function (session) {
        const detail = await api("/api/sessions/" + encodeURIComponent(session.sessionId));
        if (!detail.response.ok) return session;
        return Object.assign({}, session, {
          personaName: detail.data.persona && detail.data.persona.displayName,
          phone: detail.data.phone || null,
          machine: (detail.data.tools || []).some(function (tool) { return tool.kind === "machine"; }),
          messages: detail.data.messages || []
        });
      }));
    }

    async function loadHome() {
      setWho();
      const [sessions, institutions, tools, me, numbers] = await Promise.all([
        api("/api/sessions"),
        api("/api/institutions"),
        api("/api/tools"),
        api("/api/me"),
        api("/api/numbers")
      ]);
      if (sessions.response.status === 401 || institutions.response.status === 401 || tools.response.status === 401 || me.response.status === 401 || numbers.response.status === 401) {
        state.user = null;
        renderAuth();
        return;
      }
      if (!sessions.response.ok || !institutions.response.ok || !tools.response.ok || !me.response.ok || !numbers.response.ok) {
        renderError("Could not load the console", sessions.data.error || institutions.data.error || tools.data.error || me.data.error || numbers.data.error || "The session list did not load.", loadHome);
        return;
      }
      state.sessions = sessions.data.sessions || [];
      state.institutions = institutions.data.institutions || [];
      state.tools = tools.data.tools || [];
      state.numbers = numbers.data.numbers || [];
      state.provider = numbers.data.provider || null;
      state.caps = me.data.caps || null;
      if (me.data.user) state.user = me.data.user;
      state.adminError = "";
      state.confirmDisable = null;
      state.inviteError = "";
      state.auditError = "";
      await enrichSessions();
      if (state.user && state.user.role === "admin") {
        const users = await api("/api/admin/users");
        if (users.response.status === 401) {
          state.user = null;
          renderAuth();
          return;
        }
        if (!users.response.ok) {
          state.adminUsers = [];
          state.adminError = users.data.error || "Could not load member accounts.";
        } else {
          const listed = users.data.users || [];
          state.adminUsers = await Promise.all(listed.map(async function (user) {
            const detail = await api("/api/admin/users/" + encodeURIComponent(user.userId));
            return Object.assign({}, user, {
              sessions: detail.response.ok && detail.data.sessions ? detail.data.sessions : [],
              usage: detail.response.ok && detail.data.usage ? detail.data.usage : null
            });
          }));
        }
        const invites = await api("/api/admin/invites");
        if (!invites.response.ok) {
          state.adminInvites = [];
          state.inviteError = invites.data.error || "Could not load invite codes.";
        } else {
          state.adminInvites = invites.data.invites || [];
        }
        const audit = await api("/api/admin/audit");
        if (!audit.response.ok) {
          state.adminAudit = [];
          state.auditError = audit.data.error || "Could not load the audit log.";
        } else {
          state.adminAudit = audit.data.events || [];
        }
      } else {
        state.adminUsers = [];
        state.adminInvites = [];
        state.adminAudit = [];
      }
      renderHome();
    }

    function catalogCards(selectable) {
      return state.tools.map(function (tool, index) {
        const available = tool.availability === "available";
        const startable = tool.id === "fake-institution";
        if (!selectable) {
          return '<article class="tool-card"><div class="row"><strong class="grow">' + escapeHtml(tool.name) + '</strong>' + chip(tool.availability) + '</div><p class="muted">' + escapeHtml(tool.summary) + '</p></article>';
        }
        return '<button class="choice" type="button" data-tool="' + escapeHtml(tool.id) + '" aria-pressed="' + (startable && index === 0 ? "true" : "false") + '"' + (startable ? "" : " disabled") + '><div class="row"><strong class="grow">' + escapeHtml(tool.name) + '</strong>' + chip(tool.availability) + '</div><div class="muted">' + escapeHtml(tool.summary) + (available && !startable ? " Use this from a session workspace." : "") + '</div></button>';
      }).join("");
    }

    function userChip(user) {
      if (user.status === "disabled") return '<span class="chip chip-err">Disabled</span>';
      if (user.role === "admin") return '<span class="chip chip-warn">Admin</span>';
      return '<span class="chip chip-ok">Active member</span>';
    }
    function inviteChip(invite) {
      if (invite.status === "unused") return '<span class="chip chip-ok">Unused</span>';
      if (invite.status === "used") return '<span class="chip chip-muted">Used</span>';
      return '<span class="chip chip-err">Revoked</span>';
    }

    function adminUsersSection() {
      if (!state.user || state.user.role !== "admin") return "";
      const confirm = state.confirmDisable
        ? '<div id="disable-confirm" tabindex="-1"><p>Disable ' + escapeHtml(state.confirmDisable.email) + '? The member will not be able to sign in, and active bait sessions will be revoked.</p><div class="confirm"><button class="btn btn-secondary" id="cancel-disable" type="button">Cancel</button><button class="btn btn-danger" id="confirm-disable" type="button">Disable account</button></div></div>'
        : "";
      if (state.adminError) {
        return '<section class="card" id="user-management"><h2>User management</h2><p class="error">' + escapeHtml(state.adminError) + '</p><p class="muted">Refresh the console and try again.</p><button class="btn btn-secondary" id="retry-users" type="button">Reload accounts</button></section>';
      }
      if (!state.adminUsers.length) {
        return '<section class="card" id="user-management"><h2>User management</h2><p>No member accounts yet.</p><p class="muted">New signups will appear here.</p></section>';
      }
      const rows = state.adminUsers.map(function (user) {
        const sessions = user.sessions || [];
        const sessionText = sessions.length
          ? sessions.map(function (session) {
              return escapeHtml(session.sessionId.slice(0, 8) + " · " + session.institutionId + " · " + session.status);
            }).join("<br>")
          : "None";
        const usageText = user.usage
          ? '<div class="muted">' + escapeHtml(String(user.usage.activeSessions) + " active · " + formatBytes(user.usage.storageBytes)) + "</div>"
          : "";
        let action = '<span class="muted">Current account</span>';
        if (user.userId !== state.user.userId) {
          action = user.status === "disabled"
            ? '<button class="btn btn-secondary" data-enable="' + escapeHtml(user.userId) + '">Enable account</button>'
            : '<button class="btn btn-quiet" data-disable="' + escapeHtml(user.userId) + '" data-email="' + escapeHtml(user.email) + '">Disable account</button>';
        }
        return '<tr><td><span class="cell-label">User</span>' + escapeHtml(user.email) + '<div class="muted">' + escapeHtml(user.role === "admin" ? "Admin" : "Member") + '</div></td><td><span class="cell-label">Status</span>' + userChip(user) + '</td><td><span class="cell-label">Bait sessions</span>' + sessionText + usageText + '</td><td class="num col-created"><span class="cell-label">Created</span>' + escapeHtml(new Date(user.createdAt).toLocaleDateString()) + '</td><td class="row-actions">' + action + '</td></tr>';
      }).join("");
      return '<section class="card" id="user-management"><h2>User management</h2><p class="muted">Disable a member to stop new sign-ins and revoke their bait sessions. You cannot disable your own account. Session lists show metadata only, not notes or evidence files.</p>' + confirm + '<div class="table-scroll"><table class="user-table"><thead><tr><th>User</th><th>Status</th><th>Bait sessions</th><th class="num col-created">Created</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div></section>';
    }

    function adminInvitesSection() {
      if (!state.user || state.user.role !== "admin") return "";
      const created = state.createdInvite
        ? '<p class="ok">Copy this invite code now. It will not be shown again.</p><p class="invite-code" id="fresh-invite">' + escapeHtml(state.createdInvite) + '</p><p><button class="btn btn-secondary" id="copy-invite" type="button">Copy invite code</button></p>'
        : "";
      const error = state.inviteError ? '<p class="error">' + escapeHtml(state.inviteError) + "</p>" : "";
      const rows = state.adminInvites.map(function (invite) {
        const action = invite.status === "unused"
          ? '<button class="btn btn-quiet" data-revoke-invite="' + escapeHtml(invite.inviteId) + '">Revoke code</button>'
          : '<span class="muted">—</span>';
        return '<tr><td><span class="cell-label">Code</span>' + escapeHtml(invite.codePrefix) + '…<div class="muted">' + escapeHtml(invite.note || "No note") + '</div></td><td><span class="cell-label">Status</span>' + inviteChip(invite) + '</td><td><span class="cell-label">Used by</span>' + escapeHtml(invite.usedByEmail || "—") + '</td><td class="num col-created"><span class="cell-label">Created</span>' + escapeHtml(formatWhen(invite.createdAt)) + '</td><td class="row-actions">' + action + "</td></tr>";
      }).join("");
      const empty = '<p>No invite codes yet.</p><p class="muted">Create a code, then share it with the person who should sign up.</p>';
      return '<section class="card" id="invite-codes"><div class="row"><h2 class="grow">Invite codes</h2><button class="btn btn-secondary" id="create-invite" type="button">Create invite code</button></div><p class="muted">Signup stays closed unless the new account has an unused invite code. The designated admin can still create that one account without a code.</p>' + created + error + (state.adminInvites.length ? '<div class="table-scroll"><table class="user-table"><thead><tr><th>Code</th><th>Status</th><th>Used by</th><th class="num col-created">Created</th><th></th></tr></thead><tbody>' + rows + "</tbody></table></div>" : empty) + "</section>";
    }

    function adminAuditSection() {
      if (!state.user || state.user.role !== "admin") return "";
      if (state.auditError) {
        return '<section class="card" id="audit-log"><h2>Audit log</h2><p class="error">' + escapeHtml(state.auditError) + '</p><p class="muted">Reload the console and try again.</p></section>';
      }
      if (!state.adminAudit.length) {
        return '<section class="card" id="audit-log"><h2>Audit log</h2><p>No admin actions recorded yet.</p><p class="muted">Disabling an account or creating an invite code will appear here.</p></section>';
      }
      const rows = state.adminAudit.map(function (event) {
        return '<tr><td><span class="cell-label">When</span>' + escapeHtml(formatWhen(event.createdAt)) + '</td><td><span class="cell-label">Admin</span>' + escapeHtml(event.actorEmail) + '</td><td><span class="cell-label">Action</span>' + escapeHtml(event.action.replaceAll("_", " ")) + '<div class="muted">' + escapeHtml(event.detail) + '</div></td><td><span class="cell-label">Target</span>' + escapeHtml(event.target) + "</td></tr>";
      }).join("");
      return '<section class="card" id="audit-log"><h2>Audit log</h2><p class="muted">Admin actions stay in this log. Notes, portal cookies, and evidence files are not included.</p><div class="table-scroll"><table class="user-table"><thead><tr><th>When</th><th>Admin</th><th>Action</th><th>Target</th></tr></thead><tbody>' + rows + "</tbody></table></div></section>";
    }

    function bindAdminUsers() {
      const retry = document.getElementById("retry-users");
      if (retry) retry.onclick = loadHome;
      const confirmBox = document.getElementById("disable-confirm");
      if (confirmBox) {
        confirmBox.focus();
        confirmBox.onkeydown = function (event) {
          if (event.key === "Escape") {
            const trigger = state.confirmDisableTrigger;
            state.confirmDisable = null;
            renderAdminPage(state.page === "users" || state.page === "invites" || state.page === "audit" ? state.page : "home");
            const restore = trigger ? document.querySelector('[data-disable="' + trigger + '"]') : null;
            if (restore) restore.focus();
          }
        };
      }
      const cancel = document.getElementById("cancel-disable");
      if (cancel) cancel.onclick = function () {
        const trigger = state.confirmDisableTrigger;
        state.confirmDisable = null;
        renderAdminPage(state.page === "users" || state.page === "invites" || state.page === "audit" ? state.page : "home");
        const restore = trigger ? document.querySelector('[data-disable="' + trigger + '"]') : null;
        if (restore) restore.focus();
      };
      const confirm = document.getElementById("confirm-disable");
      if (confirm) confirm.onclick = async function () {
        if (!state.confirmDisable) return;
        const result = await api("/api/admin/users/" + encodeURIComponent(state.confirmDisable.userId) + "/disable", { method: "POST", body: "{}" });
        if (!result.response.ok) {
          state.adminError = result.data.error || "Could not disable that account.";
          state.confirmDisable = null;
          renderAdminPage(state.page === "users" ? "users" : "home");
          return;
        }
        await loadHome();
        if (state.page === "users") renderAdminPage("users");
      };
      app.querySelectorAll("[data-disable]").forEach(function (button) {
        button.onclick = function () {
          state.confirmDisable = { userId: button.getAttribute("data-disable"), email: button.getAttribute("data-email") || "this account" };
          state.confirmDisableTrigger = button.getAttribute("data-disable");
          renderAdminPage(state.page === "users" ? "users" : "home");
        };
      });
      app.querySelectorAll("[data-enable]").forEach(function (button) {
        button.onclick = async function () {
          const result = await api("/api/admin/users/" + encodeURIComponent(button.getAttribute("data-enable")) + "/enable", { method: "POST", body: "{}" });
          if (!result.response.ok) {
            state.adminError = result.data.error || "Could not enable that account.";
            renderAdminPage(state.page === "users" ? "users" : "home");
            return;
          }
          await loadHome();
          if (state.page === "users") renderAdminPage("users");
        };
      });
      const copyInvite = document.getElementById("copy-invite");
      if (copyInvite) copyInvite.onclick = async function () {
        try {
          await navigator.clipboard.writeText(state.createdInvite);
          copyInvite.textContent = "Copied";
        } catch (err) {
          copyInvite.textContent = "Copy failed";
        }
      };
      const createInvite = document.getElementById("create-invite");
      if (createInvite) createInvite.onclick = async function () {
        const result = await api("/api/admin/invites", { method: "POST", body: "{}" });
        if (!result.response.ok) {
          state.inviteError = result.data.error || "Could not create an invite code.";
          renderAdminPage(state.page === "invites" ? "invites" : "home");
          return;
        }
        state.createdInvite = result.data.invite && result.data.invite.code ? result.data.invite.code : "";
        await loadHome();
        renderAdminPage("invites");
      };
      app.querySelectorAll("[data-revoke-invite]").forEach(function (button) {
        button.onclick = async function () {
          const result = await api("/api/admin/invites/" + encodeURIComponent(button.getAttribute("data-revoke-invite")) + "/revoke", { method: "POST", body: "{}" });
          if (!result.response.ok) {
            state.inviteError = result.data.error || "Could not revoke that invite code.";
            renderAdminPage(state.page === "invites" ? "invites" : "home");
            return;
          }
          state.createdInvite = "";
          await loadHome();
          renderAdminPage("invites");
        };
      });
    }

    function renderAdminPage(page) {
      if (!state.user || state.user.role !== "admin") {
        renderHome();
        return;
      }
      setWho();
      setNav(page);
      const title = page === "users" ? "User management" : page === "invites" ? "Invite codes" : "Audit log";
      const body = page === "users" ? adminUsersSection() : page === "invites" ? adminInvitesSection() : adminAuditSection();
      app.innerHTML = '<div class="stack"><div class="page-head"><div class="copy"><h1>' + title + '</h1><p class="muted">Admin tools stay in this signed-in console. There is no separate admin site.</p></div></div>' + body + '</div>';
      bindAdminUsers();
    }

    function sessionLabel(session) {
      return session.personaName || session.institutionName || session.institutionId;
    }

    function renderHome() {
      setWho();
      setNav("home");
      const active = state.sessions.filter(function (s) { return s.status === "active"; }).length;
      const maxActive = state.caps && state.caps.maxActiveSessions ? state.caps.maxActiveSessions : 3;
      const atCap = active >= maxActive;
      const availableTools = state.tools.filter(function (tool) { return tool.availability === "available"; }).length;
      const machineCount = state.sessions.filter(function (s) { return s.machine; }).length;
      const numberCount = (state.numbers || []).length;
      const rows = state.sessions.map(function (session) {
        const machine = session.machine ? chip("not_setup") : '<span class="muted">No machine</span>';
        const phone = session.phone && session.phone.displayNumber ? '<span class="mono">' + escapeHtml(session.phone.displayNumber) + '</span>' : '<span class="muted">No number</span>';
        return '<tr><td><span class="cell-label">Persona</span><div class="row"><span class="avatar">' + escapeHtml(initials(sessionLabel(session)).toUpperCase()) + '</span><div><strong>' + escapeHtml(sessionLabel(session)) + '</strong><div class="muted mono">' + escapeHtml(session.sessionId.slice(0, 8) + " · " + formatWhen(session.createdAt)) + '</div></div></div></td><td><span class="cell-label">Bank</span>' + escapeHtml(session.institutionName || session.institutionId) + '<div class="muted">' + escapeHtml(session.hostname || "") + '</div></td><td><span class="cell-label">Bait machine</span>' + machine + '</td><td><span class="cell-label">Phone number</span>' + phone + '</td><td><span class="cell-label">Status</span>' + chip(session.status) + '</td><td class="row-actions"><button class="btn btn-secondary" data-open="' + escapeHtml(session.sessionId) + '">Open workspace</button></td></tr>';
      }).join("");
      const empty = '<div><p>No bait sessions yet.</p><p class="muted">Start a session to attach Fake institution, then keep a persona kit, notes, evidence, and a timeline in the workspace.</p><button class="btn btn-primary" id="start-empty" type="button">Start a session</button></div>';
      const headerAction = state.sessions.length && !atCap ? '<button class="btn btn-primary" id="start" type="button">Create session</button>' : "";
      const capNote = atCap ? '<p class="muted">You already have ' + maxActive + ' active bait sessions. Revoke one before starting another.</p>' : "";
      app.innerHTML = '<div class="stack"><div class="page-head"><div class="copy"><h1>Active sessions</h1><p class="muted">Operator console. Start a session, attach a bait tool, and work from the session workspace. Persona kits, notes, numbers, and evidence stay private to your account.</p></div>' + headerAction + '</div><div class="metrics"><article class="card metric"><div class="label">Active sessions</div><div class="value">' + active + ' / ' + maxActive + '</div><p class="muted">Across the fictional institutions on this account</p></article><article class="card metric"><div class="label">Windows bait machines</div><div class="value">' + machineCount + '</div><p class="muted">Requested machines stay marked not set up</p></article><article class="card metric"><div class="label">Assigned numbers</div><div class="value">' + numberCount + '</div><p class="muted">A number provider is not connected.</p></article></div><div class="home-grid"><section class="card"><div class="row"><h2 class="grow">Sessions</h2></div>' + capNote + (state.sessions.length ? '<div class="table-scroll"><table class="session-table"><thead><tr><th>Persona</th><th>Bank</th><th>Bait machine</th><th>Phone number</th><th>Status</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>' : empty) + '</section><section class="card"><h2>Bait-tool catalog</h2><p class="muted">Fake institution, evidence capture, persona kits, and phone numbers are available. The Windows bait machine can be requested on a session. It is not set up yet.</p><div class="catalog">' + catalogCards(false) + '</div></section></div></div>';
      const start = document.getElementById("start") || document.getElementById("start-empty");
      if (start) start.onclick = renderStart;
      app.querySelectorAll("[data-open]").forEach(function (button) {
        button.onclick = function () { openSession(button.getAttribute("data-open")); };
      });
    }

    function fillPersonaFields(persona) {
      if (!persona) return;
      const name = document.getElementById("persona-name");
      const address = document.getElementById("persona-address");
      const occupation = document.getElementById("persona-occupation");
      const member = document.getElementById("persona-member");
      const alias = document.getElementById("persona-alias");
      if (name) name.value = persona.displayName || "";
      if (address) address.value = persona.address || "";
      if (occupation) occupation.value = persona.occupation || "";
      if (member) member.value = persona.memberNumber || "";
      if (alias) alias.value = persona.phoneAlias || "";
    }

    async function generatePersonaIntoForm(institutionId) {
      const result = await api("/api/persona/generate?institutionId=" + encodeURIComponent(institutionId || "hearthwell"));
      if (result.response.ok) fillPersonaFields(result.data.persona);
      return result;
    }

    function numberChoices() {
      const owned = state.numbers || [];
      const reuse = owned.length
        ? owned.map(function (number) {
            const inUse = number.sessionId ? " · in use" : "";
            return '<button class="choice" type="button" data-number="' + escapeHtml(number.numberId) + '" aria-pressed="false"' + (number.sessionId ? " disabled" : "") + '><strong class="mono">' + escapeHtml(number.displayNumber) + '</strong><div class="muted">Owned by this account' + inUse + '</div></button>';
          }).join("")
        : '<p class="muted">This account does not own a number yet. Generate one to use it on this session.</p>';
      return '<button class="choice" type="button" data-number-mode="generate" aria-pressed="true"><strong>Generate a new number</strong><div class="muted">Assign a number to this account and this session.</div></button><button class="choice" type="button" data-number-mode="reuse" aria-pressed="false"' + (owned.length ? "" : " disabled") + '><strong>Reuse a number I own</strong><div class="muted">Only numbers assigned to this account can be reused.</div></button><div class="stack" id="owned-numbers" hidden>' + reuse + '</div><button class="choice" type="button" data-number-mode="none" aria-pressed="false"><strong>No phone number</strong><div class="muted">Start the session with the bank only.</div></button>';
    }

    function renderStart() {
      setWho();
      setNav("start");
      const firstAvailable = state.tools.find(function (tool) { return tool.availability === "available"; });
      const cards = state.institutions.map(function (inst, index) {
        return '<button class="choice" type="button" data-inst="' + escapeHtml(inst.id) + '" aria-pressed="' + (index === 0 ? "true" : "false") + '"><strong>' + escapeHtml(inst.name) + '</strong><div class="muted mono">' + escapeHtml(inst.hostname) + '</div><div>' + escapeHtml(inst.summary || "Fictional institution portal with accounts, activity, and a transfer screen.") + '</div></button>';
      }).join("");
      const providerNote = state.provider && state.provider.message ? state.provider.message : "A number provider is not connected.";
      app.innerHTML = '<div class="stack"><div class="page-head"><div class="copy"><p><button class="btn btn-quiet" id="back" type="button">Back to console</button></p><h1>Create a session</h1><p class="muted">One session can use the fictional institution, an optional Windows machine, and a phone number together. Type a persona name or generate one. Leave the bank username and password blank to generate them.</p></div></div><div class="start-grid"><div class="stack"><section class="card"><h2>1. Persona identity and cover details</h2><p class="muted">Generation is optional. A typed name is saved on the session the same way as a generated name.</p><div class="row"><label class="grow"><span>Display name</span><input id="persona-name" maxlength="80" autocomplete="off" placeholder="Type a name or generate one"></label><button class="btn btn-secondary" id="generate-persona" type="button">Generate persona</button></div><div class="grid-2"><label><span>Occupation</span><input id="persona-occupation" maxlength="80"></label><label class="field-short"><span>Member number</span><input id="persona-member" maxlength="32"></label></div><div class="grid-2"><label><span>Address</span><input id="persona-address" maxlength="160"></label><label class="field-short"><span>Phone alias</span><input id="persona-alias" maxlength="32"><small class="hint">Fictional persona phone, such as 555-0148.</small></label></div></section><section class="card"><h2>2. Target bank portal</h2><div class="bank-grid" id="choices">' + cards + '</div></section><section class="card"><h2>Bait tool</h2><div class="stack" id="tool-choices">' + catalogCards(true) + '</div></section><section class="card"><h2>3. Windows bait machine (optional)</h2><label class="check"><input id="use-machine" type="checkbox"><span>Request a Windows bait machine for this session<small class="hint">The Windows machine is not set up yet. This option does not start a computer.</small></span></label></section><section class="card"><h2>Bank sign-in</h2><p class="muted">Leave these blank to generate a username and password for the bait.</p><label><span>Username</span><input id="bank-username" name="bankUsername" autocomplete="off" maxlength="32" placeholder="Generated if blank"></label><label><span>Password</span><span class="password-row"><input id="bank-password" name="bankPassword" type="password" autocomplete="new-password" maxlength="64" placeholder="Generated if blank"><button class="btn btn-secondary" type="button" id="toggle-bank-password">Show</button></span><small class="hint">Use at least 10 characters when you set a password.</small></label></section><section class="card"><h2>4. Assign phone number</h2><p class="muted">' + escapeHtml(providerNote) + ' Assigned numbers stay on this account. Live send and receive stay blocked until a provider is connected.</p><div class="stack" id="number-choices">' + numberChoices() + '</div></section></div><aside class="stack"><section class="card"><p class="muted">Provisioning summary</p><h2>Ready to create</h2><p class="muted">Bank credentials and the phone number stay on this session. A requested Windows machine is recorded as not set up.</p><p class="error" id="start-error" hidden></p><div class="row"><button class="btn btn-secondary" id="cancel" type="button">Cancel</button><button class="btn btn-primary" id="create" type="button">Create session</button></div></section></aside></div></div>';
      document.getElementById("back").onclick = renderHome;
      document.getElementById("cancel").onclick = renderHome;
      let selectedTool = firstAvailable && firstAvailable.id;
      let selected = state.institutions[0] && state.institutions[0].id;
      let numberMode = "generate";
      let selectedNumber = "";
      app.querySelectorAll("[data-tool]").forEach(function (button) {
        button.onclick = function () {
          if (button.disabled) return;
          selectedTool = button.getAttribute("data-tool");
          app.querySelectorAll("[data-tool]").forEach(function (other) { other.setAttribute("aria-pressed", other === button ? "true" : "false"); });
        };
      });
      app.querySelectorAll("[data-inst]").forEach(function (button) {
        button.onclick = function () {
          selected = button.getAttribute("data-inst");
          app.querySelectorAll("[data-inst]").forEach(function (other) { other.setAttribute("aria-pressed", other === button ? "true" : "false"); });
        };
      });
      function setNumberMode(mode) {
        numberMode = mode;
        app.querySelectorAll("[data-number-mode]").forEach(function (other) {
          other.setAttribute("aria-pressed", other.getAttribute("data-number-mode") === mode ? "true" : "false");
        });
        const owned = document.getElementById("owned-numbers");
        if (owned) owned.hidden = mode !== "reuse";
        if (mode !== "reuse") selectedNumber = "";
      }
      app.querySelectorAll("[data-number-mode]").forEach(function (button) {
        button.onclick = function () {
          if (button.disabled) return;
          setNumberMode(button.getAttribute("data-number-mode"));
        };
      });
      app.querySelectorAll("[data-number]").forEach(function (button) {
        button.onclick = function () {
          if (button.disabled) return;
          selectedNumber = button.getAttribute("data-number") || "";
          app.querySelectorAll("[data-number]").forEach(function (other) { other.setAttribute("aria-pressed", other === button ? "true" : "false"); });
        };
      });
      document.getElementById("generate-persona").onclick = async function () {
        const error = document.getElementById("start-error");
        const result = await generatePersonaIntoForm(selected);
        if (!result.response.ok) {
          error.hidden = false;
          error.textContent = result.data.error || "Could not generate a persona.";
        }
      };
      const bankPassword = document.getElementById("bank-password");
      document.getElementById("toggle-bank-password").onclick = function () {
        const hidden = bankPassword.type === "password";
        bankPassword.type = hidden ? "text" : "password";
        this.textContent = hidden ? "Hide" : "Show";
      };
      document.getElementById("create").onclick = async function () {
        const error = document.getElementById("start-error");
        if (selectedTool !== "fake-institution") {
          error.hidden = false;
          error.textContent = "Choose Fake institution to start this session. Persona kits and Evidence capture are added in the workspace after the session exists.";
          return;
        }
        if (numberMode === "reuse" && !selectedNumber) {
          error.hidden = false;
          error.textContent = "Choose one of your numbers to reuse.";
          return;
        }
        const payload = {
          institutionId: selected,
          bankUsername: document.getElementById("bank-username").value.trim(),
          bankPassword: document.getElementById("bank-password").value,
          useMachine: document.getElementById("use-machine").checked,
          generateNumber: numberMode === "generate",
          persona: {
            displayName: document.getElementById("persona-name").value.trim(),
            occupation: document.getElementById("persona-occupation").value.trim(),
            memberNumber: document.getElementById("persona-member").value.trim(),
            address: document.getElementById("persona-address").value.trim(),
            phoneAlias: document.getElementById("persona-alias").value.trim()
          }
        };
        if (numberMode === "reuse") payload.numberId = selectedNumber;
        const result = await api("/api/sessions", { method: "POST", body: JSON.stringify(payload) });
        if (!result.response.ok) {
          error.hidden = false;
          error.textContent = result.data.error || "Could not create the session.";
          return;
        }
        await openSession(result.data.sessionId);
      };
    }

    async function openSession(sessionId) {
      const result = await api("/api/sessions/" + sessionId);
      if (result.response.status === 401) {
        state.user = null;
        renderAuth();
        return;
      }
      if (!result.response.ok) {
        renderError("Could not open the workspace", result.data.error || "This session could not be loaded.", function () { openSession(sessionId); });
        return;
      }
      state.current = result.data.session;
      state.ledger = result.data.ledger;
      state.notes = result.data.notes || [];
      state.timeline = result.data.timeline || [];
      state.attachedTools = result.data.tools || [];
      state.evidence = result.data.evidence || [];
      state.portalEvents = result.data.portalEvents || [];
      state.persona = result.data.persona || null;
      state.documents = result.data.documents || [];
      state.phone = result.data.phone || null;
      state.messages = result.data.messages || [];
      state.provider = result.data.provider || state.provider;
      state.bankUsername = result.data.session.bankUsername || "";
      state.bankPassword = result.data.session.bankPassword || "";
      state.confirmRevoke = false;
      renderSession();
    }

    function notesBlock(primary) {
      const items = state.notes.map(function (note) {
        return '<article class="note"><div class="muted">' + escapeHtml(formatWhen(note.createdAt)) + '</div><p>' + escapeHtml(note.body) + '</p></article>';
      }).join("");
      const empty = '<p class="muted">No operator notes yet. Add a private note about this session.</p>';
      return '<section class="card"><h2>Operator notes</h2><p class="muted">Notes stay private to your account. Admins can see that this session exists. They cannot read these notes.</p>' + (state.notes.length ? items : empty) + '<form id="note-form"><label><span>New note</span><textarea name="body" maxlength="2000" required placeholder="What happened on this session?"></textarea></label><p class="error" id="note-error" hidden></p><button class="btn ' + (primary ? "btn-primary" : "btn-secondary") + '" type="submit">Save note</button></form></section>';
    }

    function timelineBlock() {
      const items = state.timeline.map(function (event) {
        return '<li><span class="muted">' + escapeHtml(formatWhen(event.createdAt)) + '</span><span>' + escapeHtml(event.summary) + '</span></li>';
      }).join("");
      const empty = '<p class="muted">No timeline events yet.</p>';
      return '<section class="card"><h2>Timeline</h2><p class="muted">Session created, bank credentials updated, portal login, ledger edit, persona saved, evidence added, session expired, and session revoked appear here.</p>' + (state.timeline.length ? '<ol class="timeline">' + items + '</ol>' : empty) + '</section>';
    }

    function formatBytes(value) {
      const size = Number(value) || 0;
      if (size < 1024) return size + " B";
      if (size < 1024 * 1024) return (size / 1024).toFixed(1) + " KB";
      return (size / (1024 * 1024)).toFixed(1) + " MB";
    }

    function uploads() {
      return state.evidence.filter(function (item) { return item.kind === "upload"; });
    }

    function evidenceBlock() {
      const rows = uploads().map(function (item) {
        return '<tr><td class="file">' + escapeHtml(item.filename) + '<div class="muted">' + escapeHtml(item.summary) + '<span class="file-when"> · ' + escapeHtml(formatWhen(item.createdAt)) + '</span></div></td><td class="nowrap col-type">' + escapeHtml(item.contentType) + '</td><td class="num nowrap col-size">' + escapeHtml(formatBytes(item.byteSize)) + '</td><td class="num nowrap col-added">' + escapeHtml(formatWhen(item.createdAt)) + '</td><td class="nowrap"><a class="btn btn-quiet" href="/api/sessions/' + escapeHtml(state.current.sessionId) + '/evidence/' + escapeHtml(item.evidenceId) + '">Download</a></td></tr>';
      }).join("");
      const empty = '<p>No uploaded evidence yet.</p><p class="muted">Add a screenshot, exported chat log, or PDF from the bait machine. Files stay private to your account.</p>';
      const closedHint = state.current && state.current.status !== "active" ? '<p class="muted">This session is closed. You can still upload evidence for closeout.</p>' : "";
      return '<section class="card"><h2>Evidence</h2><p class="muted">Uploads stay on this session. Downloads need your dashboard sign-in. There is no public evidence link.</p>' + closedHint + (uploads().length ? '<div class="table-wrap"><table class="evidence-table"><thead><tr><th class="file">File</th><th class="nowrap col-type">Type</th><th class="num nowrap col-size">Size</th><th class="num nowrap col-added">Added</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>' : empty) + '<form id="evidence-form"><label><span>Evidence file</span><input id="evidence-file" name="file" type="file" accept=".png,.jpg,.jpeg,.webp,.gif,.pdf,.txt,.log,.csv,.json,image/png,image/jpeg,image/webp,image/gif,application/pdf,text/plain,text/csv,application/json" required><small class="hint">PNG, JPEG, WebP, GIF, PDF, text, CSV, or JSON. 8 MB maximum.</small></label><p class="error" id="evidence-error" hidden></p><p class="ok" id="evidence-ok" hidden></p><button class="btn btn-secondary" type="submit">Upload evidence</button></form></section>';
    }

    function portalEventsBlock() {
      const rows = state.portalEvents.map(function (event) {
        return '<tr><td>' + escapeHtml(event.summary) + '<div class="muted">' + escapeHtml(event.path) + '<span class="file-when"> · ' + escapeHtml(formatWhen(event.createdAt)) + '</span></div></td><td class="nowrap col-type">' + escapeHtml(event.kind.replaceAll("_", " ")) + '</td><td class="num nowrap col-added">' + escapeHtml(formatWhen(event.createdAt)) + '</td></tr>';
      }).join("");
      const empty = '<p>No portal events yet.</p><p class="muted">Login, page views, and failed transfers appear here after the bait portal is used.</p>';
      return '<section class="card"><h2>Portal event log</h2><p class="muted">This log is captured automatically from the bank portal on this session.</p>' + (state.portalEvents.length ? '<div class="table-wrap"><table class="evidence-table"><thead><tr><th>Event</th><th class="nowrap col-type">Kind</th><th class="num nowrap col-added">When</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : empty) + '</section>';
    }

    function exportBlock() {
      return '<section class="card"><h2>Session export</h2><p class="muted">Download notes, the timeline, and evidence metadata for this session. File bytes stay behind the dashboard cookie.</p><a class="btn btn-secondary" href="/api/sessions/' + escapeHtml(state.current.sessionId) + '/export">Export session</a></section>';
    }

    function bindEvidence() {
      const form = document.getElementById("evidence-form");
      if (!form) return;
      form.onsubmit = async function (event) {
        event.preventDefault();
        const input = document.getElementById("evidence-file");
        const error = document.getElementById("evidence-error");
        const ok = document.getElementById("evidence-ok");
        const file = input && input.files && input.files[0];
        if (!file) {
          error.hidden = false;
          ok.hidden = true;
          error.textContent = "Choose a screenshot, chat log, or PDF before uploading.";
          return;
        }
        const body = new FormData();
        body.append("file", file);
        const response = await fetch("/api/sessions/" + state.current.sessionId + "/evidence", {
          method: "POST",
          credentials: "same-origin",
          body: body
        });
        const data = await response.json().catch(function () { return {}; });
        if (!response.ok) {
          error.hidden = false;
          ok.hidden = true;
          error.textContent = data.error || "Could not upload that file.";
          return;
        }
        await openSession(state.current.sessionId);
        const saved = document.getElementById("evidence-ok");
        if (saved) {
          saved.hidden = false;
          saved.textContent = "Evidence uploaded. It is listed only for your account.";
        }
      };
    }

    function personaBlock(editable) {
      const persona = state.persona;
      if (!persona) {
        return '<section class="card"><h2>Persona kit</h2><p>No fictional persona is stored on this session.</p><p class="muted">Reload the workspace. If the persona still does not appear, start a new session.</p></section>';
      }
      const intro = '<h2>Persona kit</h2><p class="muted">Fictional bait identity for this session. Display name and member number stay in sync with the ' + escapeHtml(state.current && state.current.institutionName ? state.current.institutionName : "institution") + ' ledger. This identity is not a real person.</p>';
      if (!editable) {
        return '<section class="card">' + intro + '<p><strong>' + escapeHtml(persona.displayName) + '</strong></p><p>' + escapeHtml(persona.address) + '</p><p>' + escapeHtml(persona.occupation) + ' · ' + escapeHtml(persona.phoneAlias) + '</p><p>Member ' + escapeHtml(persona.memberNumber) + '</p><p class="muted">This session is closed. The persona stays readable here.</p></section>';
      }
      return '<section class="card">' + intro + '<form id="persona-form" novalidate><div class="grid-2"><label><span>Display name</span><input name="displayName" maxlength="80" value="' + escapeHtml(persona.displayName) + '" required></label><label class="field-short"><span>Member number</span><input name="memberNumber" maxlength="32" value="' + escapeHtml(persona.memberNumber) + '" required></label></div><div class="grid-2"><label><span>Occupation</span><input name="occupation" maxlength="80" value="' + escapeHtml(persona.occupation) + '" required></label><label class="field-short"><span>Phone alias</span><input name="phoneAlias" maxlength="32" value="' + escapeHtml(persona.phoneAlias) + '" required><small class="hint">Fictional number for this session, such as 555-0148.</small></label></div><label><span>Address</span><input name="address" maxlength="160" value="' + escapeHtml(persona.address) + '" required></label><p class="error" id="persona-error" hidden></p><p class="ok" id="persona-ok" hidden></p><button class="btn btn-secondary" type="submit">Save persona</button></form></section>';
    }

    function documentsBlock() {
      const rows = state.documents.map(function (item) {
        return '<tr><td class="file">' + escapeHtml(item.title) + '<div class="muted">' + escapeHtml(item.filename) + '<span class="file-mark"> · Fictional</span></div></td><td class="col-mark"><span class="chip chip-warn">Fictional</span></td><td class="action"><a class="btn btn-quiet" href="/api/sessions/' + escapeHtml(state.current.sessionId) + '/documents/' + escapeHtml(item.kind) + '">Download PDF</a></td></tr>';
      }).join("");
      const empty = '<p>No bait documents are listed for this session.</p><p class="muted">Reload the workspace to generate the welcome letter, statement, invoice, and shipping notice from the persona kit.</p>';
      return '<section class="card"><h2>Bait documents</h2><p class="muted">Original fictional layouts for the bait machine. They stay inside this session. They are not valid identity documents, and they do not copy a real bank, agency, or employer.</p>' + (state.documents.length ? '<div class="table-wrap"><table class="doc-table"><thead><tr><th class="file">Document</th><th class="col-mark">Mark</th><th class="action"></th></tr></thead><tbody>' + rows + '</tbody></table></div>' : empty) + '</section>';
    }

    function bindPersona() {
      const form = document.getElementById("persona-form");
      if (!form) return;
      form.onsubmit = async function (event) {
        event.preventDefault();
        const error = document.getElementById("persona-error");
        const ok = document.getElementById("persona-ok");
        const next = {
          displayName: String(form.displayName.value || "").trim(),
          memberNumber: String(form.memberNumber.value || "").trim(),
          occupation: String(form.occupation.value || "").trim(),
          phoneAlias: String(form.phoneAlias.value || "").trim(),
          address: String(form.address.value || "").trim()
        };
        if (!next.displayName || !next.memberNumber || !next.occupation || !next.phoneAlias || !next.address) {
          error.hidden = false;
          ok.hidden = true;
          error.textContent = "Fill in every persona field before saving.";
          return;
        }
        const result = await api("/api/sessions/" + state.current.sessionId + "/persona", {
          method: "PUT",
          body: JSON.stringify(next)
        });
        if (!result.response.ok) {
          error.hidden = false;
          ok.hidden = true;
          error.textContent = result.data.error || "Could not save the persona.";
          return;
        }
        await openSession(state.current.sessionId);
        const saved = document.getElementById("persona-ok");
        if (saved) {
          saved.hidden = false;
          saved.textContent = "Persona saved. The session ledger now uses this name and member number.";
        }
      };
    }

    function toolsBlock() {
      const items = state.attachedTools.map(function (tool) {
        const name = tool.kind === "fake-institution" ? "Fake institution" : tool.kind === "machine" ? "Windows bait machine" : tool.kind === "phone-line" ? "Phone number" : tool.kind;
        const host = tool.config && tool.config.hostname ? String(tool.config.hostname) : "";
        const detail = tool.kind === "machine"
          ? "Windows bait machine is not set up. No machine is running."
          : tool.kind === "phone-line"
            ? String(tool.config.displayNumber || tool.config.e164 || "")
            : host;
        return '<article class="tool-card"><div class="row"><strong class="grow">' + escapeHtml(name) + '</strong>' + chip(tool.status) + '</div><p class="muted">' + escapeHtml(detail) + '</p></article>';
      }).join("");
      return '<section class="card"><h2>Attached tools</h2>' + (items || '<p class="muted">No bait tools are attached to this session.</p>') + '</section>';
    }

    function bindNotes() {
      const form = document.getElementById("note-form");
      if (!form) return;
      form.onsubmit = async function (event) {
        event.preventDefault();
        const body = String(form.body.value || "").trim();
        const error = document.getElementById("note-error");
        if (!body) {
          error.hidden = false;
          error.textContent = "Write a note before saving.";
          return;
        }
        const result = await api("/api/sessions/" + state.current.sessionId + "/notes", {
          method: "POST",
          body: JSON.stringify({ body: body })
        });
        if (!result.response.ok) {
          error.hidden = false;
          error.textContent = result.data.error || "Could not save the note.";
          return;
        }
        await openSession(state.current.sessionId);
      };
    }

    function machineBlock() {
      const machine = (state.attachedTools || []).find(function (tool) { return tool.kind === "machine"; });
      if (!machine) {
        return '<section class="card"><h2>Windows bait machine</h2><p>No Windows machine is requested on this session.</p><p class="muted">The Windows machine is not set up yet. Requesting it on a later session still will not start a computer.</p></section>';
      }
      return '<section class="card"><h2>Windows bait machine</h2><p>' + chip("not_setup") + '</p><p>Windows bait machine is not set up. No machine is running.</p><p class="muted">This session recorded the machine option. Connect and rebuild stay unavailable until a machine exists.</p></section>';
    }

    function smsBlock(editable) {
      const providerMessage = state.provider && state.provider.message ? state.provider.message : "A number provider is not connected.";
      if (!state.phone) {
        return '<section class="card"><h2>Phone number and texts</h2><p>No phone number is assigned to this session.</p><p class="muted">Start a new session to generate a number or reuse one this account owns.</p></section>';
      }
      const items = (state.messages || []).map(function (message) {
        return '<li><div class="row"><strong class="grow">' + escapeHtml(message.direction === "inbound" ? "Received" : "Sent") + '</strong>' + chip(message.status) + '</div><div class="muted">' + escapeHtml(formatWhen(message.createdAt)) + ' · ' + escapeHtml(message.fromNumber) + ' → ' + escapeHtml(message.toNumber) + '</div><p>' + escapeHtml(message.body) + '</p></li>';
      }).join("");
      const empty = '<p class="muted">No texts on this session yet.</p>';
      const form = editable
        ? '<form id="sms-form"><label><span>Send to</span><input name="to" maxlength="32" placeholder="Destination number"></label><label><span>Message</span><textarea name="body" maxlength="480" placeholder="Write a text for this session"></textarea></label><p class="error" id="sms-error" hidden></p><button class="btn btn-secondary" type="submit">Send text</button></form>'
        : '<p class="muted">This session is closed. Message history stays readable here.</p>';
      return '<section class="card"><h2>Phone number and texts</h2><p><span class="muted">Assigned number</span><br><span class="credential-value" id="session-number-value">' + escapeHtml(state.phone.displayNumber) + '</span></p><p class="muted">' + escapeHtml(providerMessage) + ' Live send and receive stay blocked until a number provider is connected. History stays on this session.</p>' + ((state.messages || []).length ? '<ul class="sms-log">' + items + '</ul>' : empty) + form + '</section>';
    }

    function bindSms() {
      const form = document.getElementById("sms-form");
      if (!form) return;
      form.onsubmit = async function (event) {
        event.preventDefault();
        const error = document.getElementById("sms-error");
        const result = await api("/api/sessions/" + state.current.sessionId + "/sms", {
          method: "POST",
          body: JSON.stringify({ to: String(form.to.value || "").trim(), body: String(form.body.value || "").trim() })
        });
        await openSession(state.current.sessionId);
        const shown = document.getElementById("sms-error");
        if (!result.response.ok) {
          if (shown) {
            shown.hidden = false;
            shown.textContent = result.data.error || "A number provider is not connected.";
          }
        }
      };
    }

    function renderInbox() {
      setWho();
      setNav("inbox");
      const providerMessage = state.provider && state.provider.message ? state.provider.message : "A number provider is not connected.";
      const numbered = state.sessions.filter(function (session) { return session.phone; });
      if (!state.inboxSessionId && numbered[0]) state.inboxSessionId = numbered[0].sessionId;
      const selected = numbered.find(function (session) { return session.sessionId === state.inboxSessionId; }) || numbered[0];
      const items = numbered.map(function (session) {
        const preview = (session.messages && session.messages[0] && session.messages[0].body) || "No texts on this session yet.";
        return '<button class="inbox-item" type="button" data-inbox="' + escapeHtml(session.sessionId) + '" aria-current="' + (selected && selected.sessionId === session.sessionId ? "true" : "false") + '"><span class="avatar">' + escapeHtml(initials(sessionLabel(session)).toUpperCase()) + '</span><span><strong>' + escapeHtml(sessionLabel(session)) + '</strong><div class="muted">' + escapeHtml(preview) + '</div><div class="muted mono">' + escapeHtml(session.phone.displayNumber) + " · " + escapeHtml(session.institutionName || "") + '</div></span>' + chip("blocked") + '</button>';
      }).join("");
      const thread = selected
        ? '<section class="card"><div class="row"><div class="grow"><h2>' + escapeHtml(sessionLabel(selected)) + '</h2><p class="muted mono">' + escapeHtml(selected.phone.displayNumber) + '</p></div><button class="btn btn-secondary" data-open="' + escapeHtml(selected.sessionId) + '" type="button">Open session</button></div><p class="muted">' + escapeHtml(providerMessage) + ' Live send and receive stay blocked. History is not marked delivered.</p>' + ((selected.messages || []).length ? '<ul class="sms-log">' + selected.messages.map(function (message) { return '<li><div class="row"><strong class="grow">' + escapeHtml(message.direction === "inbound" ? "Received" : "Attempted send") + '</strong>' + chip(message.status) + '</div><p>' + escapeHtml(message.body) + '</p></li>'; }).join("") + '</ul>' : '<p class="muted">No texts on this session yet.</p>') + '<form id="inbox-sms-form"><label><span>Send to</span><input name="to" maxlength="32" placeholder="Destination number"></label><label><span>Message</span><textarea name="body" maxlength="480" placeholder="Write a text for this session"></textarea></label><p class="error" id="sms-error" hidden></p><button class="btn btn-primary" type="submit">Send text</button></form></section>'
        : '<section class="card"><h2>Text inbox</h2><p>No assigned numbers on this account yet.</p><p class="muted">' + escapeHtml(providerMessage) + '</p><button class="btn btn-primary" id="start" type="button">Create session</button></section>';
      app.innerHTML = '<div class="stack"><div class="page-head"><div class="copy"><h1>Text inbox</h1><p class="muted">SMS threads on numbers assigned to this account only. ' + escapeHtml(providerMessage) + '</p></div></div><div class="session-grid"><div class="inbox-list">' + (items || '<section class="card"><p>No phone numbers are assigned yet.</p></section>') + '</div>' + thread + '</div></div>';
      const start = document.getElementById("start");
      if (start) start.onclick = renderStart;
      app.querySelectorAll("[data-inbox]").forEach(function (button) {
        button.onclick = function () { state.inboxSessionId = button.getAttribute("data-inbox"); renderInbox(); };
      });
      app.querySelectorAll("[data-open]").forEach(function (button) {
        button.onclick = function () { openSession(button.getAttribute("data-open")); };
      });
      const form = document.getElementById("inbox-sms-form");
      if (form && selected) {
        form.onsubmit = async function (event) {
          event.preventDefault();
          const result = await api("/api/sessions/" + selected.sessionId + "/sms", {
            method: "POST",
            body: JSON.stringify({ to: String(form.to.value || "").trim(), body: String(form.body.value || "").trim() })
          });
          await loadHome();
          state.inboxSessionId = selected.sessionId;
          renderInbox();
          const shown = document.getElementById("sms-error");
          if (!result.response.ok && shown) {
            shown.hidden = false;
            shown.textContent = result.data.error || "A number provider is not connected.";
          }
        };
      }
    }

    function renderCalls() {
      setWho();
      setNav("calls");
      const tool = (state.tools || []).find(function (item) { return item.id === "calls"; });
      app.innerHTML = '<div class="stack"><div class="page-head"><div class="copy"><h1>Voice and calls</h1><p class="muted">' + escapeHtml(tool && tool.summary ? tool.summary : "Voice calling is not available yet.") + '</p></div></div><section class="card"><h2>Call handling</h2><p>' + chip("unavailable") + '</p><p>Voice calling is not available yet. This console does not place or receive calls.</p><p class="muted">Phone numbers can still be assigned to a session. Live texts stay blocked until a number provider is connected.</p></section></div>';
    }

    function renderEvidenceHistory() {
      setWho();
      setNav("evidence");
      const rows = state.sessions.map(function (session) {
        return '<tr><td><span class="cell-label">Session</span>' + escapeHtml(sessionLabel(session)) + '<div class="muted">' + escapeHtml(session.institutionName || session.institutionId) + '</div></td><td><span class="cell-label">Status</span>' + chip(session.status) + '</td><td class="num"><span class="cell-label">Created</span>' + escapeHtml(formatWhen(session.createdAt)) + '</td><td class="row-actions"><button class="btn btn-secondary" data-open="' + escapeHtml(session.sessionId) + '">Open workspace</button></td></tr>';
      }).join("");
      app.innerHTML = '<div class="stack"><div class="page-head"><div class="copy"><h1>Evidence and history</h1><p class="muted">Open a session workspace to review uploaded evidence, portal events, notes, and the timeline. Files stay private to your account.</p></div></div><section class="card">' + (state.sessions.length ? '<div class="table-scroll"><table class="session-table"><thead><tr><th>Session</th><th>Status</th><th class="num">Created</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<p>No sessions yet.</p><p class="muted">Create a session to capture evidence.</p>') + '</section></div>';
      app.querySelectorAll("[data-open]").forEach(function (button) {
        button.onclick = function () { openSession(button.getAttribute("data-open")); };
      });
    }

    function renderSession() {
      setWho();
      setNav("session");
      const session = state.current;
      const ledger = state.ledger;
      const local = location.hostname === "localhost" || location.hostname === "127.0.0.1" || location.hostname.endsWith(".workers.dev");
      const helper = function (os) { return "/helpers/hosts?os=" + os + "&institution=" + encodeURIComponent(session.institutionId || "") + (local ? "&local=1" : ""); };
      const title = state.persona && state.persona.displayName ? state.persona.displayName : "Session workspace";
      if (!ledger) {
        app.innerHTML = '<div class="stack"><div class="page-head"><div class="copy"><p><button class="btn btn-quiet" id="back" type="button">Back to console</button></p><h1>' + escapeHtml(title) + '</h1><p class="muted">' + escapeHtml(session.institutionName || "Hearthwell Credit Union") + ' · ' + escapeHtml(session.hostname || "") + ' · ' + chip(session.status) + '</p></div></div><section class="card"><h2>Session closed</h2><p>This session is ' + escapeHtml(session.status) + '. The ledger is no longer available. Persona, documents, notes, the timeline, numbers, and evidence stay on this workspace.</p></section><div class="session-grid"><div class="stack">' + toolsBlock() + machineBlock() + smsBlock(false) + personaBlock(false) + documentsBlock() + '</div><div class="stack">' + notesBlock(true) + timelineBlock() + exportBlock() + '</div></div><div class="pair-grid">' + evidenceBlock() + portalEventsBlock() + '</div></div>';
        document.getElementById("back").onclick = loadHome;
        bindNotes();
        bindEvidence();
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
      const personaSummary = state.persona
        ? '<section class="card"><div class="grid-2"><div><div class="muted">Home address</div><div>' + escapeHtml(state.persona.address) + '</div></div><div><div class="muted">Occupation</div><div>' + escapeHtml(state.persona.occupation) + '</div></div><div><div class="muted">Member number</div><div class="mono">' + escapeHtml(state.persona.memberNumber) + '</div></div></div></section>'
        : "";
      app.innerHTML = '<div class="stack"><div class="page-head"><div class="copy"><p><button class="btn btn-quiet" id="back" type="button">Back to console</button></p><h1>' + escapeHtml(title) + '</h1><p class="muted">Session workspace · ' + escapeHtml(session.institutionName || "Hearthwell Credit Union") + ' · <span class="mono">' + escapeHtml(session.hostname) + '</span> · ' + chip(session.status) + '</p></div><button class="btn btn-danger" id="revoke" type="button">Revoke session</button></div>' +
        revokeBlock + personaSummary +
        '<div class="session-grid"><div class="stack">' +
        '<section class="card"><h2>Bank sign-in</h2><p>Give the bait these credentials. The fictional bank site uses this username and password. The password is not placed in a URL.</p><p>Portal: <a href="https://' + escapeHtml(session.hostname) + '/">' + escapeHtml(session.hostname) + '</a></p><p><span class="muted">Username</span><br><span class="credential-value" id="bank-username-value">' + escapeHtml(state.bankUsername) + '</span></p><p><span class="muted">Password</span><br><span class="credential-value" id="bank-password-value">' + escapeHtml(state.bankPassword) + '</span></p><div class="row"><button class="btn btn-secondary" id="copy-username" type="button">Copy username</button><button class="btn btn-secondary" id="copy-password" type="button">Copy password</button><button class="btn btn-secondary" id="generate-credentials" type="button">Generate new username and password</button></div><form id="credential-form" style="margin-top:24px"><div class="grid-2"><label><span>Set username</span><input name="bankUsername" maxlength="32" value="' + escapeHtml(state.bankUsername) + '" required></label><label><span>Set password</span><span class="password-row"><input id="set-bank-password" name="bankPassword" type="password" maxlength="64" value="' + escapeHtml(state.bankPassword) + '" required minlength="10"><button class="btn btn-secondary" type="button" id="toggle-set-password">Show</button></span></label></div><p class="error" id="credential-error" hidden></p><p class="ok" id="credential-ok" hidden></p><button class="btn btn-primary" type="submit">Save bank sign-in</button></form></section>' +
        toolsBlock() +
        machineBlock() +
        personaBlock(true) +
        documentsBlock() +
        '<section class="card"><h2>Hosts file</h2><p>Map this session’s fictional hostnames on the bait machine only. Download the helper for that computer, then run it.</p><div class="row"><a class="btn btn-secondary" href="' + helper("windows") + '">Download Windows helper</a><a class="btn btn-secondary" href="' + helper("macos") + '">Download macOS helper</a><a class="btn btn-secondary" href="' + helper("linux") + '">Download Linux helper</a></div><p class="muted" style="margin-top:16px">Windows: run the PowerShell file as Administrator. macOS and Linux: run <code>sudo bash backfire-hosts.sh</code>.</p></section>' +
        '</div><div class="stack">' +
        smsBlock(true) +
        notesBlock(false) +
        timelineBlock() +
        exportBlock() +
        '</div></div>' +
        '<div class="pair-grid">' + evidenceBlock() + portalEventsBlock() + '</div>' +
        '<section class="card"><h2>Fake ledger</h2><p class="muted">These values appear in the ' + escapeHtml(session.institutionName || "institution") + ' portal after the bait signs in. Member name and number come from the persona kit and update it when you save.</p><form id="ledger-form"><div class="grid-2"><label><span>Member name</span><input name="displayName" value="' + escapeHtml(ledger.member.displayName) + '" required></label><label class="field-short"><span>Member number</span><input name="memberNumber" value="' + escapeHtml(ledger.member.memberNumber) + '" required></label></div><h2>Accounts</h2>' + accounts + '<h2>Transactions</h2>' + (txs || '<p class="muted">No transactions yet.</p>') + '<div class="row"><button class="btn btn-secondary" id="add-tx" type="button">Add transaction</button><button class="btn btn-secondary" type="submit">Save ledger</button></div><p class="error" id="ledger-error" hidden></p><p class="ok" id="ledger-ok" hidden></p></form></section></div>';
      document.getElementById("back").onclick = loadHome;
      bindNotes();
      bindEvidence();
      bindPersona();
      bindSms();
      const copyUsername = document.getElementById("copy-username");
      if (copyUsername) copyUsername.onclick = async function () {
        try {
          await navigator.clipboard.writeText(state.bankUsername);
          copyUsername.textContent = "Copied";
        } catch (err) {
          copyUsername.textContent = "Copy failed";
        }
      };
      const copyPassword = document.getElementById("copy-password");
      if (copyPassword) copyPassword.onclick = async function () {
        try {
          await navigator.clipboard.writeText(state.bankPassword);
          copyPassword.textContent = "Copied";
        } catch (err) {
          copyPassword.textContent = "Copy failed";
        }
      };
      const generateCredentials = document.getElementById("generate-credentials");
      if (generateCredentials) generateCredentials.onclick = async function () {
        const result = await api("/api/sessions/" + session.sessionId + "/credentials", { method: "POST", body: JSON.stringify({ generate: true }) });
        if (!result.response.ok) {
          renderError("Could not generate a new bank sign-in", result.data.error || "The username and password were not changed.", function () { openSession(session.sessionId); });
          return;
        }
        await openSession(session.sessionId);
      };
      const setPassword = document.getElementById("set-bank-password");
      const toggleSetPassword = document.getElementById("toggle-set-password");
      if (toggleSetPassword && setPassword) toggleSetPassword.onclick = function () {
        const hidden = setPassword.type === "password";
        setPassword.type = hidden ? "text" : "password";
        toggleSetPassword.textContent = hidden ? "Hide" : "Show";
      };
      const credentialForm = document.getElementById("credential-form");
      if (credentialForm) credentialForm.onsubmit = async function (event) {
        event.preventDefault();
        const form = event.target;
        const error = document.getElementById("credential-error");
        const ok = document.getElementById("credential-ok");
        const result = await api("/api/sessions/" + session.sessionId + "/credentials", {
          method: "POST",
          body: JSON.stringify({ bankUsername: form.bankUsername.value.trim(), bankPassword: form.bankPassword.value })
        });
        if (!result.response.ok) {
          error.hidden = false;
          ok.hidden = true;
          error.textContent = result.data.error || "Could not save the bank sign-in.";
          return;
        }
        await openSession(session.sessionId);
        const saved = document.getElementById("credential-ok");
        if (saved) {
          saved.hidden = false;
          saved.textContent = "Bank username and password saved.";
        }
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
        if (!result.response.ok) {
          renderError("Could not revoke the session", result.data.error || "The session is still active.", function () { openSession(session.sessionId); });
          return;
        }
        await openSession(session.sessionId);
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
        await openSession(session.sessionId);
        const saved = document.getElementById("ledger-ok");
        if (saved) {
          saved.hidden = false;
          saved.textContent = "Ledger saved. The portal will show these values.";
        }
      };
    }

    document.getElementById("nav-home").onclick = function () { if (state.user) loadHome(); };
    document.getElementById("nav-start").onclick = function () { if (state.user) renderStart(); };
    document.getElementById("nav-inbox").onclick = function () { if (state.user) renderInbox(); };
    document.getElementById("nav-calls").onclick = function () { if (state.user) renderCalls(); };
    document.getElementById("nav-evidence").onclick = function () { if (state.user) renderEvidenceHistory(); };
    document.getElementById("nav-users").onclick = function () { if (state.user) renderAdminPage("users"); };
    document.getElementById("nav-invites").onclick = function () { if (state.user) renderAdminPage("invites"); };
    document.getElementById("nav-audit").onclick = function () { if (state.user) renderAdminPage("audit"); };
    document.getElementById("nav-brand").onclick = function (event) { event.preventDefault(); if (state.user) loadHome(); else renderAuth(); };
    document.getElementById("nav-toggle").onclick = function () { document.body.classList.toggle("nav-open"); };
    document.getElementById("nav-scrim").onclick = function () { document.body.classList.remove("nav-open"); };
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") document.body.classList.remove("nav-open");
    });
    document.getElementById("mobile-new").onclick = function () { if (state.user) renderStart(); };

    async function boot() {
      try {
        const me = await api("/api/me");
        if (me.response.ok) {
          state.user = me.data.user;
          await loadHome();
          return;
        }
        if (me.response.status === 401) {
          renderAuth();
          return;
        }
        renderError("Could not check the signed-in account", me.data.error || "The console could not confirm this session.", boot);
      } catch (err) {
        renderError("Could not reach Backfire", "The console did not get a response. Check the connection and try again.", boot);
      }
    }
    boot();
  </script>
</body>
</html>`;
}
