import { escapeHtml, formatDate } from "../html";
import type { Institution } from "../institutions";
import type { BaitLedger } from "../types";

export type MailMessage = {
  id: string;
  from: string;
  subject: string;
  preview: string;
  body: string;
  receivedAt: number;
  unread: boolean;
};

function mailBrand(institution: Institution): { brand: string; accent: string; paper: string; ink: string; selected: string } {
  if (institution.id === "coppervale") {
    return { brand: "#1f4e5f", accent: "#c46b3a", paper: "#f7f1ea", ink: "#1d2a30", selected: "#f3e6da" };
  }
  if (institution.id === "wispwell") {
    return { brand: "#1b2a4a", accent: "#c4a35a", paper: "#eef2f7", ink: "#152033", selected: "#e4eaf3" };
  }
  return { brand: "#1b4332", accent: "#b85c38", paper: "#f6f1e8", ink: "#243028", selected: "#e7f0ea" };
}

function mailCss(institution: Institution): string {
  const theme = mailBrand(institution);
  const primaryText = institution.id === "wispwell" ? "#152033" : "#fff";
  return `
    :root {
      --ink: ${theme.ink}; --body: #3d4754; --muted: #5c6773; --line: #d9e0e8;
      --paper: ${theme.paper}; --card: #ffffff; --brand: ${theme.brand}; --accent: ${theme.accent};
      --shadow: 0 8px 24px rgba(28, 36, 48, 0.08); --radius: 12px;
    }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; }
    body { font-family: Inter, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; font-size: 16px; line-height: 1.55; color: var(--body); background: var(--paper); }
    a { color: var(--brand); }
    .top { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 16px 24px; background: var(--card); border-bottom: 1px solid var(--line); }
    .brand { color: var(--ink); font-weight: 700; text-decoration: none; }
    .brand span { display: block; color: var(--muted); font-size: 13px; font-weight: 500; }
    main { max-width: 960px; margin: 0 auto; padding: 32px 24px 64px; }
    h1 { margin: 0 0 8px; color: var(--ink); font-size: 28px; line-height: 1.25; }
    h2 { margin: 0 0 12px; color: var(--ink); font-size: 20px; }
    p { margin: 0 0 16px; max-width: 68ch; }
    .muted { color: var(--muted); }
    .layout { display: grid; grid-template-columns: minmax(240px, 320px) 1fr; gap: 16px; }
    .list, .pane, .login-card, .note { background: var(--card); border-radius: var(--radius); box-shadow: var(--shadow); }
    .list a { display: block; padding: 16px; border-bottom: 1px solid var(--line); text-decoration: none; color: inherit; }
    .list a[aria-current="page"] { background: ${theme.selected}; }
    .list strong { display: block; color: var(--ink); }
    .pane { padding: 24px; min-height: 280px; }
    .chip { display: inline-flex; border-radius: 999px; padding: 4px 8px; font-size: 13px; font-weight: 600; }
    .chip-ok { background: #e5f6ec; color: #146c43; }
    .chip-warn { background: #fff4d6; color: #7a5200; }
    .chip-err { background: #fde8e8; color: #9b2c2c; }
    label { display: block; margin: 0 0 16px; color: var(--ink); font-weight: 600; }
    label span { display: block; margin-bottom: 8px; }
    input, textarea { width: 100%; max-width: 420px; padding: 0 12px; border: 1px solid #c5d0da; border-radius: 8px; font: inherit; color: var(--ink); }
    input { height: 44px; }
    textarea { min-height: 120px; padding: 12px; }
    .btn { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 16px; border-radius: 8px; border: 0; font: inherit; font-weight: 600; cursor: pointer; text-decoration: none; }
    .btn-primary { background: var(--accent); color: ${primaryText}; }
    input:focus, textarea:focus, button:focus, a:focus { outline: 3px solid rgba(27, 67, 50, 0.28); outline-offset: 2px; }
    .btn-secondary { background: #fff; color: var(--ink); border: 1px solid #c5d0da; }
    .btn-quiet { background: transparent; color: var(--muted); border: 0; }
    .error { color: #9b2c2c; font-weight: 600; }
    .login-wrap { min-height: 100vh; display: grid; place-items: center; padding: 24px; }
    .login-card { width: min(420px, 100%); padding: 32px; }
    .password-row { display: flex; gap: 8px; align-items: center; max-width: 420px; }
    .password-row input { flex: 1; }
    @media (max-width: 800px) { .layout { grid-template-columns: 1fr; } }
  `;
}

function page(title: string, institution: Institution, body: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>${escapeHtml(title)} · ${escapeHtml(institution.shortName)} Inbox</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>${mailCss(institution)}</style>
</head>
<body>${body}</body>
</html>`;
}

export function seedMail(institution: Institution, ledger: BaitLedger, now: number): MailMessage[] {
  const day = 24 * 60 * 60 * 1000;
  return [
    {
      id: "msg-welcome",
      from: `${institution.shortName} Member Services`,
      subject: `Welcome to ${institution.shortName} online access`,
      preview: `Your ${institution.memberNoun} inbox is ready.`,
      body: `Hello ${ledger.member.displayName},\n\nThis inbox is the fictional ${institution.shortName} member mail for ${institution.idLabel.toLowerCase()} ${ledger.member.memberNumber}. Messages stay inside this bait session.`,
      receivedAt: now - 5 * day,
      unread: false,
    },
    {
      id: "msg-statement",
      from: `${institution.shortName} Statements`,
      subject: "Your latest statement is ready to view",
      preview: "Open Accounts on the institution portal to review posted activity.",
      body: `A statement notice was posted for ${ledger.member.displayName}. No file is attached in this session. Use the portal accounts page for the fictional ledger.`,
      receivedAt: now - 2 * day,
      unread: true,
    },
    {
      id: "msg-hold",
      from: `${institution.shortName} Payments`,
      subject: "A transfer is waiting on review",
      preview: "Outside payments stay on hold in this session.",
      body: "A requested outside transfer could not be completed. No money left the fictional accounts. Reply is not available from this inbox.",
      receivedAt: now - day,
      unread: true,
    },
  ];
}

export function webmailLoginHtml(institution: Institution, error?: string): string {
  return page(
    "Sign in",
    institution,
    `<div class="login-wrap">
      <form class="login-card" method="post" action="/login">
        <p class="muted">${escapeHtml(institution.name)}</p>
        <h1>${escapeHtml(institution.shortName)} Inbox</h1>
        <p class="muted">Sign in with the same ${escapeHtml(institution.idLabel.toLowerCase())} used on the portal.</p>
        <label><span>${escapeHtml(institution.idLabel)}</span><input name="memberNumber" autocomplete="username" required></label>
        <label><span>Password</span>
          <span class="password-row">
            <input id="password" name="password" type="password" autocomplete="current-password" required>
            <button class="btn btn-secondary" type="button" id="toggle">Show</button>
          </span>
        </label>
        ${error ? `<p class="error" role="alert">${escapeHtml(error)}</p>` : ""}
        <button class="btn btn-primary" type="submit">Open inbox</button>
      </form>
    </div>
    <script>
      const toggle = document.getElementById("toggle");
      const password = document.getElementById("password");
      toggle.addEventListener("click", function () {
        const hidden = password.getAttribute("type") === "password";
        password.setAttribute("type", hidden ? "text" : "password");
        toggle.textContent = hidden ? "Hide" : "Show";
      });
    </script>`,
  );
}

function chrome(institution: Institution, ledger: BaitLedger, inner: string): string {
  return `<header class="top">
      <a class="brand" href="/">${escapeHtml(institution.shortName)} Inbox<span>${escapeHtml(ledger.member.displayName)}</span></a>
      <form method="post" action="/logout"><button class="btn btn-quiet" type="submit">Sign out</button></form>
    </header>
    <main>${inner}</main>`;
}

export function webmailInboxHtml(
  institution: Institution,
  ledger: BaitLedger,
  messages: MailMessage[],
  selectedId?: string,
): string {
  const selected = messages.find((item) => item.id === selectedId) ?? messages[0];
  const list = messages
    .map((item) => {
      const unread = item.unread ? `<span class="chip chip-warn">Unread</span>` : `<span class="chip chip-ok">Read</span>`;
      return `<a href="/messages/${encodeURIComponent(item.id)}" ${selected && item.id === selected.id ? 'aria-current="page"' : ""}>
        <strong>${escapeHtml(item.subject)}</strong>
        <div class="muted">${escapeHtml(item.from)} · ${escapeHtml(formatDate(item.receivedAt))}</div>
        <div>${unread}</div>
      </a>`;
    })
    .join("");
  const pane = selected
    ? `<article class="pane"><p class="muted">${escapeHtml(selected.from)} · ${escapeHtml(formatDate(selected.receivedAt))}</p><h1>${escapeHtml(selected.subject)}</h1><p>${escapeHtml(selected.body).replaceAll("\n", "<br>")}</p><p><a class="btn btn-secondary" href="/compose">Write a message</a></p></article>`
    : `<article class="pane"><h1>No messages</h1><p class="muted">This inbox has no mail yet.</p><p><a class="btn btn-primary" href="/compose">Write a message</a></p></article>`;
  return page(
    "Inbox",
    institution,
    chrome(
      institution,
      ledger,
      `<p class="muted">Fictional member mail for this bait session. Nothing here leaves the session.</p>
       <div class="layout"><nav class="list">${list}</nav>${pane}</div>`,
    ),
  );
}

export function webmailComposeHtml(
  institution: Institution,
  ledger: BaitLedger,
  result?: string,
  values?: { to?: string; subject?: string; body?: string },
): string {
  return page(
    "Write a message",
    institution,
    chrome(
      institution,
      ledger,
      `<p><a href="/">Back to inbox</a></p>
       <h1>Write a message</h1>
       <p class="muted">Outbound mail stays inside this session and is not delivered.</p>
       ${result ? `<p class="note" role="status" style="padding:16px;margin-bottom:16px"><span class="chip chip-err">Could not send</span> ${escapeHtml(result)}</p>` : ""}
       <form method="post" action="/compose">
         <label><span>To</span><input name="to" maxlength="80" value="${escapeHtml(values?.to ?? "")}" required></label>
         <label><span>Subject</span><input name="subject" maxlength="120" value="${escapeHtml(values?.subject ?? "")}" required></label>
         <label><span>Message</span><textarea name="body" maxlength="2000" required>${escapeHtml(values?.body ?? "")}</textarea></label>
         <button class="btn btn-primary" type="submit">Send message</button>
       </form>`,
    ),
  );
}

export function webmailMissingHtml(institution: Institution, ledger: BaitLedger): string {
  return page(
    "Message not found",
    institution,
    chrome(
      institution,
      ledger,
      `<h1>That message is not in this inbox</h1>
       <p class="muted">The message you asked for is not available in this session.</p>
       <p><a class="btn btn-primary" href="/">Back to inbox</a></p>`,
    ),
  );
}
