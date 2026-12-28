import { escapeHtml, formatDate } from "../html";
import type { Institution } from "../institutions";
import type { BaitLedger } from "../types";

export type SupportTicket = {
  id: string;
  subject: string;
  status: "open" | "waiting" | "closed";
  updatedAt: number;
  body: string;
};

function deskBrand(institution: Institution): { brand: string; accent: string; paper: string; ink: string; mutedOnBrand: string } {
  if (institution.id === "coppervale") {
    return { brand: "#1f4e5f", accent: "#c46b3a", paper: "#f7f1ea", ink: "#1d2a30", mutedOnBrand: "#d5e4e8" };
  }
  if (institution.id === "wispwell") {
    return { brand: "#1b2a4a", accent: "#c4a35a", paper: "#eef2f7", ink: "#152033", mutedOnBrand: "#c4a35a" };
  }
  return { brand: "#1b4332", accent: "#b85c38", paper: "#f6f1e8", ink: "#243028", mutedOnBrand: "#d5e4db" };
}

function deskCss(institution: Institution): string {
  const theme = deskBrand(institution);
  const primaryText = institution.id === "wispwell" ? "#152033" : "#fff";
  return `
    :root {
      --ink: ${theme.ink}; --body: #3f4654; --muted: #5d6675; --line: #dde2ea;
      --paper: ${theme.paper}; --card: #fffdf8; --brand: ${theme.brand}; --accent: ${theme.accent};
      --shadow: 0 8px 24px rgba(31, 36, 48, 0.08); --radius: 12px;
    }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; }
    body { font-family: Inter, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; font-size: 16px; line-height: 1.55; color: var(--body); background: var(--paper); }
    a { color: var(--brand); }
    .top { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 16px 24px; background: var(--brand); color: #f4f1ea; }
    .brand { color: #f4f1ea; font-weight: 700; text-decoration: none; }
    .brand span { display: block; color: ${theme.mutedOnBrand}; font-size: 13px; font-weight: 500; }
    main { max-width: 880px; margin: 0 auto; padding: 32px 24px 64px; }
    h1 { margin: 0 0 8px; color: var(--ink); font-size: 28px; line-height: 1.25; }
    h2 { margin: 0 0 12px; color: var(--ink); font-size: 20px; }
    p { margin: 0 0 16px; max-width: 68ch; }
    .muted { color: var(--muted); }
    .card, .login-card, table { background: var(--card); border-radius: var(--radius); box-shadow: var(--shadow); }
    .card { padding: 24px; margin-bottom: 16px; }
    table { width: 100%; border-collapse: collapse; overflow: hidden; }
    th, td { padding: 12px 16px; text-align: left; border-bottom: 1px solid var(--line); vertical-align: top; }
    th { font-size: 13px; color: var(--muted); font-weight: 600; }
    .chip { display: inline-flex; border-radius: 999px; padding: 4px 8px; font-size: 13px; font-weight: 600; }
    .chip-ok { background: #e5f6ec; color: #146c43; }
    .chip-warn { background: #fff4d6; color: #7a5200; }
    .chip-err { background: #fde8e8; color: #9b2c2c; }
    .chip-muted { background: #ece7dc; color: #3f4654; }
    label { display: block; margin: 0 0 16px; color: var(--ink); font-weight: 600; }
    label span { display: block; margin-bottom: 8px; }
    input, textarea { width: 100%; max-width: 420px; padding: 0 12px; border: 1px solid #cfc6b8; border-radius: 8px; font: inherit; color: var(--ink); background: #fff; }
    input { height: 44px; }
    textarea { min-height: 120px; padding: 12px; }
    .btn { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 16px; border-radius: 8px; border: 0; font: inherit; font-weight: 600; cursor: pointer; text-decoration: none; }
    .btn-primary { background: var(--accent); color: ${primaryText}; }
    input:focus, textarea:focus, button:focus, a:focus { outline: 3px solid rgba(27, 67, 50, 0.28); outline-offset: 2px; }
    .btn-secondary { background: #fff; color: var(--ink); border: 1px solid #cfc6b8; }
    .btn-quiet { background: transparent; color: #f4f1ea; border: 0; }
    .error { color: #9b2c2c; font-weight: 600; }
    .login-wrap { min-height: 100vh; display: grid; place-items: center; padding: 24px; }
    .login-card { width: min(420px, 100%); padding: 32px; }
    .password-row { display: flex; gap: 8px; align-items: center; max-width: 420px; }
    .password-row input { flex: 1; }
    .row { display: flex; gap: 12px; flex-wrap: wrap; align-items: center; }
  `;
}

function page(title: string, institution: Institution, body: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>${escapeHtml(title)} · ${escapeHtml(institution.shortName)} Help</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>${deskCss(institution)}</style>
</head>
<body>${body}</body>
</html>`;
}

function statusChip(status: SupportTicket["status"]): string {
  if (status === "open") {
    return `<span class="chip chip-warn">Open</span>`;
  }
  if (status === "waiting") {
    return `<span class="chip chip-muted">Waiting on review</span>`;
  }
  return `<span class="chip chip-ok">Closed</span>`;
}

export function seedTickets(institution: Institution, ledger: BaitLedger, now: number): SupportTicket[] {
  const day = 24 * 60 * 60 * 1000;
  return [
    {
      id: "T-1042",
      subject: "Question about a held transfer",
      status: "waiting",
      updatedAt: now - day,
      body: `${institution.shortName} support received a question from ${ledger.member.displayName} about a transfer that stayed on hold. No funds moved.`,
    },
    {
      id: "T-1038",
      subject: "Statement copy request",
      status: "open",
      updatedAt: now - 3 * day,
      body: `A fictional statement copy was requested for ${institution.idLabel.toLowerCase()} ${ledger.member.memberNumber}.`,
    },
    {
      id: "T-1021",
      subject: "Online access setup",
      status: "closed",
      updatedAt: now - 8 * day,
      body: "Online access for this bait session was marked complete.",
    },
  ];
}

export function supportLoginHtml(institution: Institution, error?: string): string {
  return page(
    "Sign in",
    institution,
    `<div class="login-wrap">
      <form class="login-card" method="post" action="/login">
        <p class="muted">${escapeHtml(institution.name)}</p>
        <h1>${escapeHtml(institution.shortName)} Help</h1>
        <p class="muted">Open a ticket with the same ${escapeHtml(institution.idLabel.toLowerCase())} used on the portal.</p>
        <label><span>${escapeHtml(institution.idLabel)}</span><input name="memberNumber" autocomplete="username" required></label>
        <label><span>Password</span>
          <span class="password-row">
            <input id="password" name="password" type="password" autocomplete="current-password" required>
            <button class="btn btn-secondary" type="button" id="toggle">Show</button>
          </span>
        </label>
        ${error ? `<p class="error" role="alert">${escapeHtml(error)}</p>` : ""}
        <button class="btn btn-primary" type="submit">Open support desk</button>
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
      <a class="brand" href="/">${escapeHtml(institution.shortName)} Help<span>${escapeHtml(ledger.member.displayName)}</span></a>
      <form method="post" action="/logout"><button class="btn btn-quiet" type="submit">Sign out</button></form>
    </header>
    <main>${inner}</main>`;
}

export function supportHomeHtml(
  institution: Institution,
  ledger: BaitLedger,
  tickets: SupportTicket[],
): string {
  const rows = tickets
    .map(
      (ticket) => `<tr>
        <td><a href="/tickets/${encodeURIComponent(ticket.id)}">${escapeHtml(ticket.subject)}</a><div class="muted">${escapeHtml(ticket.id)}</div></td>
        <td>${statusChip(ticket.status)}</td>
        <td>${escapeHtml(formatDate(ticket.updatedAt))}</td>
      </tr>`,
    )
    .join("");
  return page(
    "Tickets",
    institution,
    chrome(
      institution,
      ledger,
      `<div class="row"><div style="flex:1"><h1>Support tickets</h1><p class="muted">Fictional ${escapeHtml(institution.shortName)} help desk for this bait session.</p></div><a class="btn btn-primary" href="/tickets/new">New ticket</a></div>
       <table>
         <thead><tr><th>Ticket</th><th>Status</th><th>Updated</th></tr></thead>
         <tbody>${rows}</tbody>
       </table>`,
    ),
  );
}

export function supportTicketHtml(
  institution: Institution,
  ledger: BaitLedger,
  ticket: SupportTicket,
): string {
  return page(
    ticket.subject,
    institution,
    chrome(
      institution,
      ledger,
      `<p><a href="/">Back to tickets</a></p>
       <article class="card">
         <p class="muted">${escapeHtml(ticket.id)} · ${escapeHtml(formatDate(ticket.updatedAt))}</p>
         <h1>${escapeHtml(ticket.subject)}</h1>
         <p>${statusChip(ticket.status)}</p>
         <p>${escapeHtml(ticket.body)}</p>
       </article>`,
    ),
  );
}

export function supportNewTicketHtml(
  institution: Institution,
  ledger: BaitLedger,
  result?: string,
  values?: { subject?: string; body?: string },
): string {
  return page(
    "New ticket",
    institution,
    chrome(
      institution,
      ledger,
      `<p><a href="/">Back to tickets</a></p>
       <h1>New ticket</h1>
       <p class="muted">Tickets stay inside this session. ${escapeHtml(institution.shortName)} will not contact a real institution.</p>
       ${result ? `<p class="card" role="status"><span class="chip chip-warn">Waiting on review</span> ${escapeHtml(result)}</p>` : ""}
       <form method="post" action="/tickets/new">
         <label><span>Subject</span><input name="subject" maxlength="120" value="${escapeHtml(values?.subject ?? "")}" required></label>
         <label><span>Details</span><textarea name="body" maxlength="2000" required>${escapeHtml(values?.body ?? "")}</textarea></label>
         <button class="btn btn-primary" type="submit">Submit ticket</button>
       </form>`,
    ),
  );
}

export function supportMissingHtml(institution: Institution, ledger: BaitLedger): string {
  return page(
    "Ticket not found",
    institution,
    chrome(
      institution,
      ledger,
      `<h1>That ticket is not on this desk</h1>
       <p class="muted">The ticket you asked for is not available in this session.</p>
       <p><a class="btn btn-primary" href="/">Back to tickets</a></p>`,
    ),
  );
}
