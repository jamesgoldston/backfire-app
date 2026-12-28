import { escapeHtml, formatDate, formatUsd } from "../html";
import { HEARTHWELL, type Institution } from "../institutions";
import type { BaitLedger, LedgerAccount } from "../types";

type PortalTheme = {
  mark: string;
  css: string;
  tagline: string;
  loginHint: string;
  layout: "rail" | "top";
};

const HEARTHWELL_MARK = `<svg class="mark" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="14" fill="#1B4332"/><path d="M10 34V22.5L24 12l14 10.5V34H10z" fill="#F6F1E8"/><path d="M20 34v-8h8v8" fill="#B85C38"/><circle cx="24" cy="22" r="2.4" fill="#1B4332"/></svg>`;
const COPPERVALE_MARK = `<svg class="mark" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="10" fill="#1F4E5F"/><path d="M8 34c6-12 12-18 16-18s10 6 16 18" fill="none" stroke="#E8C4A8" stroke-width="3"/><circle cx="24" cy="18" r="4.5" fill="#C46B3A"/><path d="M16 36h16" stroke="#F7F1EA" stroke-width="2.4"/></svg>`;
const WISPWELL_MARK = `<svg class="mark" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="6" fill="#1B2A4A"/><path d="M10 30c4-10 8-14 14-14s10 4 14 14" fill="none" stroke="#C4A35A" stroke-width="2.6"/><path d="M14 34h20" stroke="#E8EEF5" stroke-width="2.4"/><circle cx="24" cy="16" r="2.2" fill="#C4A35A"/></svg>`;

function sharedCss(): string {
  return `
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; max-width: 100%; }
    .shell, .main, .rail, .topbar { min-width: 0; max-width: 100%; }
    .table-scroll { width: 100%; max-width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch; }
    .table-scroll table { min-width: 640px; }
    body {
      font-family: Inter, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 16px;
      line-height: 1.55;
    }
    .mark { width: 40px; height: 40px; flex: none; }
    .site-footer { margin-top: 40px; padding-top: 16px; font-size: 13px; line-height: 1.5; }
    .fine-print, .disclosure { margin: 16px 0 0; font-size: 13px; line-height: 1.5; }
    .disclosure { margin: 0 0 16px; }
    .login-points { margin: 0 0 24px; padding-left: 20px; }
    .login-points li { margin: 0 0 8px; }
    h1 { margin: 0 0 8px; font-size: 28px; line-height: 1.25; font-weight: 700; }
    h2 { margin: 0 0 16px; font-size: 20px; line-height: 1.3; font-weight: 600; }
    p { margin: 0 0 16px; max-width: 68ch; }
    .kicker { font-size: 13px; letter-spacing: 0.04em; text-transform: uppercase; font-weight: 600; }
    .cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; margin: 24px 0; }
    .card {
      border-radius: var(--radius);
      box-shadow: var(--shadow);
      padding: 24px;
      display: flex;
      flex-direction: column;
      min-height: 160px;
    }
    .card .value { margin: 8px 0 4px; font-size: 32px; line-height: 1.2; font-weight: 700; }
    .card .meta { font-size: 14px; }
    .card .go { margin-top: auto; padding-top: 16px; }
    table { width: 100%; border-collapse: collapse; border-radius: var(--radius); overflow: hidden; box-shadow: var(--shadow); }
    th, td { padding: 12px 16px; text-align: left; vertical-align: top; }
    th { font-size: 13px; font-weight: 600; }
    td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; }
    .chip {
      display: inline-flex; align-items: center; gap: 6px;
      border-radius: 999px; padding: 4px 8px; font-size: 13px; font-weight: 600;
    }
    .chip-ok { background: #e5f6ec; color: #146c43; }
    .chip-warn { background: #fff4d6; color: #7a5200; }
    .chip-err { background: #fde8e8; color: #9b2c2c; }
    label { display: block; margin: 0 0 16px; font-weight: 600; }
    label span { display: block; margin-bottom: 8px; }
    input, select {
      width: 100%; max-width: 360px; height: 44px; padding: 0 12px;
      border-radius: 8px; font: inherit; background: #fff;
    }
    .btn {
      display: inline-flex; align-items: center; justify-content: center;
      min-height: 44px; padding: 0 16px; border-radius: 8px; border: 0;
      font: inherit; font-weight: 600; cursor: pointer; text-decoration: none;
    }
    .error { font-weight: 600; }
    .login-wrap { min-height: 100vh; display: grid; place-items: center; padding: 24px; }
    .login-card { width: min(420px, 100%); border-radius: 16px; box-shadow: var(--shadow); padding: 32px; }
    .login-brand { display: flex; align-items: center; gap: 12px; margin-bottom: 24px; }
    .password-row { display: flex; gap: 8px; align-items: center; max-width: 360px; }
    .password-row input { flex: 1; }
    .note { border-radius: var(--radius); padding: 16px; box-shadow: var(--shadow); }
  `;
}

function mobileCss(): string {
  return `
    @media (max-width: 800px) {
      .shell { grid-template-columns: minmax(0, 1fr); }
      .rail { flex-direction: row; flex-wrap: wrap; align-items: center; }
      nav { flex-direction: row; flex-wrap: wrap; }
      .main { padding: 24px 16px 80px; width: 100%; }
      .cards { grid-template-columns: 1fr; }
      .topbar { flex-wrap: wrap; }
      th, td { padding: 10px 12px; }
      td.num, th.num, td:first-child { white-space: nowrap; }
    }
  `;
}

function hearthwellCss(): string {
  return `
    :root {
      --ink: #243028; --body: #3d4a42; --muted: #5c6b62; --line: #e4ddd2;
      --paper: #f6f1e8; --card: #fffdf9; --brand: #1b4332; --accent: #b85c38;
      --ok: #1f7a4d; --err: #9b2c2c; --shadow: 0 8px 24px rgba(36, 48, 40, 0.08); --radius: 12px;
    }
    body { color: var(--body); background: var(--paper); }
    a { color: var(--brand); }
    .shell { min-height: 100vh; display: grid; grid-template-columns: 240px 1fr; }
    .rail { background: var(--brand); color: #f6f1e8; padding: 24px 16px; display: flex; flex-direction: column; gap: 24px; }
    .brand { display: flex; align-items: center; gap: 12px; color: #f6f1e8; text-decoration: none; }
    .brand strong { font-size: 16px; line-height: 1.25; font-weight: 600; }
    .brand span { display: block; font-size: 12px; color: #d5e4db; font-weight: 400; }
    nav { display: flex; flex-direction: column; gap: 4px; }
    nav a { color: #e7f0ea; text-decoration: none; padding: 12px; border-radius: 8px; font-weight: 500; }
    nav a[aria-current="page"] { background: rgba(246, 241, 232, 0.14); color: #fff; font-weight: 600; }
    .rail form { margin-top: auto; }
    .main { padding: 32px 32px 64px; max-width: 960px; }
    h1, h2, label, .card .value { color: var(--ink); }
    .muted, .kicker, .card .meta, th { color: var(--muted); }
    .card, table, .login-card, .note { background: var(--card); }
    th, td { border-bottom: 1px solid var(--line); }
    .amount-pos { color: var(--ok); font-weight: 600; }
    .amount-neg { color: var(--ink); font-weight: 600; }
    input, select { border: 1px solid #cfc6b8; color: var(--ink); }
    input:focus, select:focus, button:focus { outline: 3px solid rgba(27, 67, 50, 0.28); outline-offset: 2px; }
    .btn-primary { background: var(--accent); color: #fff; }
    .btn-secondary { background: transparent; color: var(--brand); border: 1px solid #c5d5cb; }
    .btn-quiet { background: transparent; color: #d5e4db; border: 0; padding: 0; min-height: 44px; }
    .error { color: var(--err); }
  `;
}

function coppervaleCss(): string {
  return `
    :root {
      --ink: #1d2a30; --body: #3b4a50; --muted: #5b6b70; --line: #e4d5c8;
      --paper: #f7f1ea; --card: #fffaf6; --brand: #1f4e5f; --accent: #c46b3a;
      --ok: #1f7a4d; --err: #9b2c2c; --shadow: 0 8px 24px rgba(31, 78, 95, 0.10); --radius: 10px;
    }
    body { color: var(--body); background: var(--paper); }
    a { color: var(--brand); }
    .shell { min-height: 100vh; display: flex; flex-direction: column; }
    .topbar {
      display: flex; align-items: center; gap: 24px; padding: 16px 24px;
      background: var(--brand); color: #f7f1ea;
    }
    .brand { display: flex; align-items: center; gap: 12px; color: #f7f1ea; text-decoration: none; }
    .brand strong { font-size: 16px; line-height: 1.25; font-weight: 600; }
    .brand span { display: block; font-size: 12px; color: #d5e4e8; font-weight: 400; }
    nav { display: flex; gap: 8px; flex: 1; }
    nav a { color: #e7f0f2; text-decoration: none; padding: 12px; border-radius: 8px; font-weight: 500; }
    nav a[aria-current="page"] { background: rgba(247, 241, 234, 0.16); color: #fff; font-weight: 600; }
    .main { padding: 32px 24px 64px; max-width: 960px; width: 100%; margin: 0 auto; }
    h1, h2, label, .card .value { color: var(--ink); }
    .muted, .kicker, .card .meta, th { color: var(--muted); }
    .card, table, .login-card, .note { background: var(--card); }
    th, td { border-bottom: 1px solid var(--line); }
    .amount-pos { color: var(--ok); font-weight: 600; }
    .amount-neg { color: var(--ink); font-weight: 600; }
    input, select { border: 1px solid #d3c0b0; color: var(--ink); }
    input:focus, select:focus, button:focus { outline: 3px solid rgba(196, 107, 58, 0.28); outline-offset: 2px; }
    .btn-primary { background: var(--accent); color: #fff; }
    .btn-secondary { background: transparent; color: var(--brand); border: 1px solid #b7c9ce; }
    .btn-quiet { background: transparent; color: #f7f1ea; border: 0; padding: 0; min-height: 44px; }
    .error { color: var(--err); }
    @media (max-width: 800px) {
      .topbar { gap: 12px; padding: 16px; }
      .topbar .brand { flex: 1; min-width: 0; }
      .topbar form { margin-left: auto; }
      .topbar nav { order: 3; flex: 1 0 100%; }
    }
  `;
}

function wispwellCss(): string {
  return `
    :root {
      --ink: #152033; --body: #334155; --muted: #5b6b82; --line: #d7deea;
      --paper: #eef2f7; --card: #ffffff; --brand: #1b2a4a; --accent: #c4a35a;
      --ok: #1f7a4d; --err: #9b2c2c; --shadow: 0 8px 24px rgba(27, 42, 74, 0.10); --radius: 8px;
    }
    body { color: var(--body); background: var(--paper); }
    a { color: var(--brand); }
    .shell { min-height: 100vh; display: grid; grid-template-columns: 260px 1fr; }
    .rail { background: #12203a; color: #e8eef5; padding: 24px 16px; display: flex; flex-direction: column; gap: 24px; }
    .brand { display: flex; align-items: center; gap: 12px; color: #e8eef5; text-decoration: none; }
    .brand strong { font-size: 16px; line-height: 1.25; font-weight: 600; }
    .brand span { display: block; font-size: 12px; color: #c4a35a; font-weight: 400; }
    nav { display: flex; flex-direction: column; gap: 4px; }
    nav a { color: #d7deea; text-decoration: none; padding: 12px; border-radius: 6px; font-weight: 500; }
    nav a[aria-current="page"] { background: rgba(196, 163, 90, 0.18); color: #fff; font-weight: 600; }
    .rail form { margin-top: auto; }
    .main { padding: 32px 32px 64px; max-width: 980px; }
    h1, h2, label, .card .value { color: var(--ink); }
    .muted, .kicker, .card .meta, th { color: var(--muted); }
    .card, table, .login-card, .note { background: var(--card); }
    th, td { border-bottom: 1px solid var(--line); }
    .amount-pos { color: var(--ok); font-weight: 600; }
    .amount-neg { color: var(--ink); font-weight: 600; }
    input, select { border: 1px solid #c5d0e0; color: var(--ink); }
    input:focus, select:focus, button:focus { outline: 3px solid rgba(27, 42, 74, 0.28); outline-offset: 2px; }
    .btn-primary { background: var(--accent); color: #152033; }
    .btn-secondary { background: transparent; color: var(--brand); border: 1px solid #c5d0e0; }
    .btn-quiet { background: transparent; color: #d7deea; border: 0; padding: 0; min-height: 44px; }
    .error { color: var(--err); }
    .gold-rule { height: 4px; background: #c4a35a; }
  `;
}

function licenseNoun(institution: Institution): string {
  return institution.kind === "bank" ? "bank" : "credit union";
}

function footerCopy(institution: Institution): string {
  return `${institution.name} is not a licensed ${licenseNoun(institution)}. Balances shown here are not deposits and cannot be withdrawn.`;
}

function signInFinePrint(institution: Institution): string {
  return `By signing in you acknowledge that ${institution.name} is not a licensed financial institution.`;
}

function accountDisclosure(): string {
  return "This available balance is a display figure. It is not a deposit at a licensed financial institution.";
}

function transferDisclosure(): string {
  return "Transfers on this site do not move funds at a licensed bank or credit union.";
}

function themeFor(institution: Institution): PortalTheme {
  if (institution.id === "coppervale") {
    return {
      mark: COPPERVALE_MARK,
      css: coppervaleCss(),
      tagline: "Valley member banking",
      loginHint: "Sign in with the username and password for this Coppervale account.",
      layout: "top",
    };
  }
  if (institution.id === "wispwell") {
    return {
      mark: WISPWELL_MARK,
      css: wispwellCss(),
      tagline: "Personal banking",
      loginHint: "Sign in with the username and password for this Wispwell account.",
      layout: "rail",
    };
  }
  return {
    mark: HEARTHWELL_MARK,
    css: hearthwellCss(),
    tagline: "Member banking",
    loginHint: "Sign in with the username and password for this Hearthwell account.",
    layout: "rail",
  };
}

function head(title: string, institution: Institution, theme: PortalTheme): string {
  return `<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>${escapeHtml(title)} · ${escapeHtml(institution.name)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>${sharedCss()}${theme.css}${mobileCss()}</style>
</head>`;
}

function passwordToggleScript(): string {
  return `<script>
    const toggle = document.getElementById("toggle");
    const password = document.getElementById("password");
    toggle.addEventListener("click", function () {
      const hidden = password.getAttribute("type") === "password";
      password.setAttribute("type", hidden ? "text" : "password");
      toggle.textContent = hidden ? "Hide" : "Show";
    });
  </script>`;
}

function layout(
  institution: Institution,
  title: string,
  current: string,
  memberName: string,
  body: string,
): string {
  const theme = themeFor(institution);
  const nav = `<nav>
        <a href="/accounts" ${current === "accounts" ? 'aria-current="page"' : ""}>Accounts</a>
        <a href="/activity" ${current === "activity" ? 'aria-current="page"' : ""}>Activity</a>
        <a href="/transfer" ${current === "transfer" ? 'aria-current="page"' : ""}>Transfers</a>
      </nav>`;
  const brand = `<a class="brand" href="/accounts">${theme.mark}<span><strong>${escapeHtml(institution.name)}</strong><span>${escapeHtml(theme.tagline)}</span></span></a>`;
  const signOut = `<form method="post" action="/logout"><button class="btn btn-quiet" type="submit">Sign out ${escapeHtml(memberName)}</button></form>`;
  const footer = `<footer class="site-footer muted">${escapeHtml(footerCopy(institution))}</footer>`;
  const chrome =
    theme.layout === "top"
      ? `<header class="topbar">${brand}${nav}${signOut}</header><main class="main">${body}${footer}</main>`
      : `${institution.id === "wispwell" ? '<div class="gold-rule"></div>' : ""}<div class="shell"><aside class="rail">${brand}${nav}${signOut}</aside><main class="main">${body}${footer}</main></div>`;
  return `<!doctype html>
<html lang="en">
${head(title, institution, theme)}
<body>
  ${theme.layout === "top" ? `<div class="shell">${chrome}</div>` : chrome}
</body>
</html>`;
}

export function portalLoginHtml(institution: Institution = HEARTHWELL, error?: string, username = ""): string {
  const theme = themeFor(institution);
  const signInLabel = institution.kind === "bank" ? "Customer sign in" : "Member sign in";
  return `<!doctype html>
<html lang="en">
${head("Sign in", institution, theme)}
<body>
  <div class="login-wrap">
    <form class="login-card" method="post" action="/login">
      <div class="login-brand">${theme.mark}<div><strong>${escapeHtml(institution.name)}</strong><div class="muted">${escapeHtml(signInLabel)}</div></div></div>
      <h1>Welcome back</h1>
      <p class="muted">${escapeHtml(theme.loginHint)}</p>
      <ul class="login-points muted">
        <li>Review checking and savings balances</li>
        <li>Open recent account activity</li>
        <li>Move money between your accounts</li>
      </ul>
      <label><span>Username</span><input name="username" autocomplete="username" value="${escapeHtml(username)}" required></label>
      <label><span>Password</span>
        <span class="password-row">
          <input id="password" name="password" type="password" autocomplete="current-password" required>
          <button class="btn btn-secondary" type="button" id="toggle">Show</button>
        </span>
      </label>
      ${error ? `<p class="error" role="alert">${escapeHtml(error)}</p>` : ""}
      <button class="btn btn-primary" type="submit">Sign in</button>
      <p class="fine-print muted">${escapeHtml(signInFinePrint(institution))}</p>
    </form>
  </div>
  ${passwordToggleScript()}
</body>
</html>`;
}

function accountCard(account: LedgerAccount): string {
  return `<article class="card">
    <div class="kicker">${escapeHtml(account.kind)}</div>
    <h2>${escapeHtml(account.nickname)}</h2>
    <div class="value">${escapeHtml(formatUsd(account.balanceCents))}</div>
    <div class="meta">Available balance · ${escapeHtml(account.accountId)}</div>
    <div class="go"><a class="btn btn-secondary" href="/accounts/${encodeURIComponent(account.accountId)}">View activity</a></div>
  </article>`;
}

export function portalAccountsHtml(institution: Institution, ledger: BaitLedger): string {
  const total = ledger.accounts.reduce((sum, account) => sum + account.balanceCents, 0);
  const cards = ledger.accounts.map(accountCard).join("");
  return layout(
    institution,
    "Accounts",
    "accounts",
    ledger.member.displayName,
    `<p class="kicker">Signed in as ${escapeHtml(ledger.member.displayName)}</p>
     <h1>Your accounts</h1>
     <p class="muted">${escapeHtml(institution.idLabel.replace(" number", ""))} ${escapeHtml(ledger.member.memberNumber)}</p>
     <article class="card" style="max-width:360px;margin-bottom:24px">
       <div class="kicker">Total available</div>
       <div class="value">${escapeHtml(formatUsd(total))}</div>
       <div class="meta">Across ${ledger.accounts.length} ${escapeHtml(institution.shortName)} accounts</div>
     </article>
     <p class="disclosure muted">${escapeHtml(accountDisclosure())}</p>
     <div class="cards">${cards}</div>`,
  );
}

export function portalActivityHtml(institution: Institution, ledger: BaitLedger): string {
  const rows = ledger.transactions
    .slice()
    .reverse()
    .map((tx) => {
      const account = ledger.accounts.find((item) => item.accountId === tx.accountId);
      const amountClass = tx.amountCents > 0 ? "amount-pos" : "amount-neg";
      const chip =
        tx.amountCents === 0
          ? `<span class="chip chip-warn">On hold</span>`
          : tx.amountCents > 0
            ? `<span class="chip chip-ok">Posted credit</span>`
            : `<span class="chip chip-ok">Posted debit</span>`;
      return `<tr>
        <td>${escapeHtml(formatDate(tx.postedAt))}</td>
        <td>${escapeHtml(account?.nickname ?? tx.accountId)}</td>
        <td>${escapeHtml(tx.description)}<div class="muted">${chip}</div></td>
        <td class="num ${amountClass}">${escapeHtml(formatUsd(tx.amountCents))}</td>
        <td class="num">${escapeHtml(formatUsd(tx.balanceAfterCents))}</td>
      </tr>`;
    })
    .join("");
  const empty = `<tr><td colspan="5">No activity on these accounts yet.</td></tr>`;
  return layout(
    institution,
    "Activity",
    "activity",
    ledger.member.displayName,
    `<p class="kicker">Signed in as ${escapeHtml(ledger.member.displayName)}</p>
     <h1>Recent activity</h1>
     <p class="muted">Posted items across every ${escapeHtml(institution.shortName)} account.</p>
     <div class="table-scroll"><table class="activity-table">
       <thead><tr><th>Date</th><th>Account</th><th>Description</th><th class="num">Amount</th><th class="num">Balance</th></tr></thead>
       <tbody>${rows || empty}</tbody>
     </table></div>`,
  );
}

export function portalAccountHtml(
  institution: Institution,
  ledger: BaitLedger,
  account: LedgerAccount,
): string {
  const rows = ledger.transactions
    .filter((tx) => tx.accountId === account.accountId)
    .slice()
    .reverse()
    .map((tx) => {
      const amountClass = tx.amountCents > 0 ? "amount-pos" : "amount-neg";
      const chip =
        tx.amountCents === 0
          ? `<span class="chip chip-warn">On hold</span>`
          : tx.amountCents > 0
            ? `<span class="chip chip-ok">Posted credit</span>`
            : `<span class="chip chip-ok">Posted debit</span>`;
      return `<tr>
        <td>${escapeHtml(formatDate(tx.postedAt))}</td>
        <td>${escapeHtml(tx.description)}<div class="muted">${chip}</div></td>
        <td class="num ${amountClass}">${escapeHtml(formatUsd(tx.amountCents))}</td>
        <td class="num">${escapeHtml(formatUsd(tx.balanceAfterCents))}</td>
      </tr>`;
    })
    .join("");
  const empty = `<tr><td colspan="4">No activity on this account yet.</td></tr>`;
  return layout(
    institution,
    account.nickname,
    "accounts",
    ledger.member.displayName,
    `<p><a href="/accounts">Back to accounts</a></p>
     <p class="kicker">${escapeHtml(account.kind)} · ${escapeHtml(account.accountId)}</p>
     <h1>${escapeHtml(account.nickname)}</h1>
     <article class="card" style="max-width:360px;margin-bottom:24px">
       <div class="kicker">Available balance</div>
       <div class="value">${escapeHtml(formatUsd(account.balanceCents))}</div>
       <div class="meta">As of the latest posted activity</div>
     </article>
     <p class="disclosure muted">${escapeHtml(accountDisclosure())}</p>
     <h2>Recent activity</h2>
     <div class="table-scroll"><table class="activity-table">
       <thead><tr><th>Date</th><th>Description</th><th class="num">Amount</th><th class="num">Balance</th></tr></thead>
       <tbody>${rows || empty}</tbody>
     </table></div>`,
  );
}

export function portalTransferHtml(
  institution: Institution,
  ledger: BaitLedger,
  result?: string,
  values?: { accountId?: string; amount?: string; recipient?: string },
): string {
  const selected = values?.accountId || ledger.accounts[0]?.accountId || "";
  const options = ledger.accounts
    .map(
      (account) =>
        `<option value="${escapeHtml(account.accountId)}"${account.accountId === selected ? " selected" : ""}>${escapeHtml(account.nickname)}</option>`,
    )
    .join("");
  return layout(
    institution,
    "Move money",
    "transfer",
    ledger.member.displayName,
    `<h1>Move money</h1>
     <p class="muted">Send money from one of your ${escapeHtml(institution.shortName)} accounts to a named recipient.</p>
     <p class="disclosure muted">${escapeHtml(transferDisclosure())}</p>
     ${result ? `<p class="note" role="status"><span class="chip chip-err">Could not complete</span> ${escapeHtml(result)}</p>` : ""}
     <form method="post" action="/transfer">
       <label><span>From account</span><select name="accountId">${options}</select></label>
       <label><span>Amount</span><input name="amount" inputmode="decimal" placeholder="0.00" value="${escapeHtml(values?.amount ?? "")}" required></label>
       <label><span>Recipient name</span><input name="recipient" maxlength="80" value="${escapeHtml(values?.recipient ?? "")}" required></label>
       <button class="btn btn-primary" type="submit">Send transfer</button>
     </form>`,
  );
}

export function portalMissingHtml(institution: Institution = HEARTHWELL): string {
  return layout(
    institution,
    "Page not found",
    "accounts",
    institution.memberNoun,
    `<h1>That page is not available</h1>
     <p class="muted">The account or page you asked for is not available.</p>
     <p><a class="btn btn-primary" href="/accounts">Back to accounts</a></p>`,
  );
}
