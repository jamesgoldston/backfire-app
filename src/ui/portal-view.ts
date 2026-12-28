import { escapeHtml, formatDate, formatUsd } from "../html";
import { HEARTHWELL, type Institution } from "../institutions";
import type { BaitLedger, LedgerAccount } from "../types";

type PortalTheme = {
  mark: string;
  css: string;
  tagline: string;
  loginHint: string;
  fonts: string;
  layout: "hearthwell" | "coppervale" | "wispwell";
};

const HEARTHWELL_MARK = `<svg class="mark" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="6" fill="#122D21" stroke="#B48A3E"/><path d="M10 38H38" stroke="#E7C67A" stroke-width="2.2" stroke-linecap="round"/><path d="M14 38V22c0-6.6 4.5-12 10-12s10 5.4 10 12v16" fill="none" stroke="#FFFFFF" stroke-width="2.2"/><path d="M24 32c3.3 0 6-2.7 6-6 0-3.2-3.2-6.4-6-9-2.8 2.6-6 5.8-6 9 0 3.3 2.7 6 6 6Z" fill="#E7C67A"/></svg>`;
const COPPERVALE_MARK = `<svg class="mark" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="4" fill="#8C3B1E"/><path d="M12 36V22c0-6.6 5.4-12 12-12s12 5.4 12 12v14" fill="none" stroke="#F8E3D4" stroke-width="2.4"/><path d="M18 36V24c0-3.3 2.7-6 6-6s6 2.7 6 6v12" fill="none" stroke="#FFFFFF" stroke-width="2.2"/><path d="M8 36h32" stroke="#F8E3D4" stroke-width="2.2" stroke-linecap="round"/></svg>`;
const WISPWELL_MARK = `<svg class="mark" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="6" fill="#0D1E38" stroke="#3B5984"/><path d="M10 14l6.5 22L24 20l7.5 16L38 14" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 40h32" stroke="#D1A254" stroke-width="2.2" stroke-linecap="round"/></svg>`;

function sharedCss(): string {
  return `
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; max-width: 100%; }
    [hidden] { display: none !important; }
    .shell, .main, .wrap, .login-shell, .login-card { min-width: 0; max-width: 100%; }
    .table-scroll { width: 100%; max-width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch; }
    .mark { width: 40px; height: 40px; flex: none; }
    .site-footer { margin-top: 40px; padding: 24px 0 8px; font-size: 13px; line-height: 1.5; }
    .fine-print, .disclosure { margin: 16px 0 0; font-size: 13px; line-height: 1.5; }
    .disclosure { margin: 0 0 16px; }
    h1 { margin: 0 0 8px; font-size: 28px; line-height: 1.25; font-weight: 700; }
    h2 { margin: 0 0 16px; font-size: 18px; line-height: 1.3; font-weight: 700; }
    p { margin: 0 0 16px; max-width: 68ch; }
    .kicker { font-size: 12px; letter-spacing: 0.04em; text-transform: uppercase; font-weight: 600; }
    .page-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; margin-bottom: 24px; }
    .page-head .copy { min-width: 0; }
    .overview { display: grid; grid-template-columns: minmax(240px, 320px) minmax(0, 1fr); gap: 16px; margin-bottom: 24px; }
    .cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; margin: 0 0 24px; }
    .workspace { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(280px, 0.8fr); gap: 24px; align-items: start; }
    .card {
      background: var(--card);
      border: 1px solid var(--line);
      border-radius: var(--radius);
      padding: 20px;
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .card .value { margin: 8px 0 4px; font-size: 32px; line-height: 1.2; font-weight: 700; font-variant-numeric: tabular-nums; }
    .card .meta { font-size: 14px; }
    .card .go { margin-top: auto; padding-top: 16px; }
    .panel { background: var(--card); border: 1px solid var(--line); border-radius: var(--radius); overflow: hidden; }
    .panel-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 12px 20px; background: var(--panel-head); border-bottom: 1px solid var(--line); }
    .panel-head h1, .panel-head h2 { margin: 0; font-size: 16px; }
    .split { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(280px, 0.8fr); gap: 24px; align-items: start; }
    .stack { display: grid; gap: 16px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 12px 16px; text-align: left; vertical-align: top; }
    th { font-size: 12px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; }
    td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; }
    td.row-actions, th.row-actions { text-align: right; white-space: nowrap; }
    .chip {
      display: inline-flex; align-items: center; gap: 6px;
      border-radius: 999px; padding: 4px 8px; font-size: 12px; font-weight: 600;
    }
    .chip-ok { background: #e5f6ec; color: #146c43; }
    .chip-warn { background: #fff4d6; color: #7a5200; }
    .chip-err { background: #fde8e8; color: #9b2c2c; }
    label { display: block; margin: 0 0 16px; font-weight: 600; }
    label span { display: block; margin-bottom: 8px; }
    input, select {
      width: 100%; max-width: 420px; height: 44px; padding: 0 12px;
      border-radius: 6px; font: inherit; background: #fff;
    }
    .btn {
      display: inline-flex; align-items: center; justify-content: center;
      min-height: 44px; padding: 0 16px; border-radius: 6px; border: 0;
      font: inherit; font-weight: 600; cursor: pointer; text-decoration: none;
    }
    .error { font-weight: 600; }
    .login-shell { min-height: 100vh; display: flex; flex-direction: column; }
    .login-main { flex: 1; display: grid; place-items: center; padding: 32px 24px; }
    .login-card { width: min(440px, 100%); background: var(--card); border: 1px solid var(--line); border-radius: var(--radius); padding: 32px; }
    .login-brand { display: flex; align-items: center; gap: 12px; margin-bottom: 24px; }
    .password-row { display: flex; gap: 8px; align-items: center; max-width: 420px; }
    .password-row input { flex: 1; max-width: none; }
    .note { border-radius: var(--radius); padding: 16px; border: 1px solid var(--line); background: var(--card); }
    .quiet-mark { font-size: 13px; }
    .balance-list { list-style: none; margin: 0; padding: 0; }
    .balance-list li { display: flex; justify-content: space-between; gap: 16px; padding: 12px 0; border-bottom: 1px solid var(--line); }
    .balance-list li:last-child { border-bottom: 0; }
    .balance-list strong { font-variant-numeric: tabular-nums; }
    .mono { font-family: "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    .wrap { width: min(1200px, 100%); margin: 0 auto; padding: 0 24px; }
    .utility { font-size: 12px; }
    .utility .wrap, .brandbar .wrap, .tabs .wrap { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
    .brand { display: flex; align-items: center; gap: 12px; text-decoration: none; }
    .brand strong { display: block; font-size: 20px; line-height: 1.2; }
    .brand span { display: block; font-size: 12px; font-weight: 400; }
    .who { text-align: right; font-size: 14px; }
    .tabs nav { display: flex; flex-wrap: wrap; gap: 4px; }
    .tabs a { text-decoration: none; font-weight: 600; font-size: 14px; }
    .account-table a { font-weight: 600; text-decoration: none; }
    .account-table a:hover { text-decoration: underline; }
    .footer-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 24px; margin-bottom: 24px; }
    .footer-grid h2 { font-size: 14px; margin-bottom: 8px; }
    .footer-grid p, .footer-grid li { margin: 0 0 8px; font-size: 13px; }
    .footer-grid ul { margin: 0; padding: 0; list-style: none; }
  `;
}

function mobileCss(): string {
  return `
    @media (max-width: 800px) {
      .wrap { padding: 0 16px; }
      .utility .wrap, .brandbar .wrap, .tabs .wrap, .who { flex-wrap: wrap; text-align: left; }
      .main { padding: 24px 0 64px; }
      .cards, .overview, .split, .workspace, .footer-grid { grid-template-columns: 1fr; }
      .table-scroll { overflow: visible; }
      th, td { padding: 10px 8px; }
      .account-table, .account-table tbody, .account-table tr, .account-table td,
      .activity-table, .activity-table tbody, .activity-table tr, .activity-table td { display: block; width: 100%; }
      .account-table thead, .activity-table thead { display: none; }
      .account-table tr, .activity-table tr {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        gap: 4px 12px;
        padding: 12px 16px;
        border-bottom: 1px solid var(--line);
      }
      .account-table td, .activity-table td { padding: 0; border: 0; }
      .activity-table .col-date { grid-column: 1; grid-row: 1; color: var(--muted); font-size: 13px; }
      .activity-table .col-amount { grid-column: 2; grid-row: 1; text-align: right; font-weight: 600; }
      .activity-table .col-account { grid-column: 1; grid-row: 2; }
      .activity-table .col-balance { grid-column: 2; grid-row: 2; text-align: right; }
      .activity-table .col-desc { grid-column: 1 / -1; grid-row: 3; }
      .account-table .col-name { grid-column: 1; grid-row: 1; }
      .account-table .col-balance { grid-column: 2; grid-row: 1; text-align: right; font-weight: 600; }
      .account-table .col-id { grid-column: 1; grid-row: 2; }
      .account-table .row-actions { grid-column: 2; grid-row: 2; text-align: right; }
      input, select, .password-row { max-width: none; }
      .login-card { padding: 24px 16px; }
    }
  `;
}

function hearthwellCss(): string {
  return `
    :root {
      --ink: #1E2421; --body: #1E2421; --muted: #526058; --line: #D4DBD6;
      --paper: #F6F7F4; --card: #ffffff; --brand: #1B4332; --accent: #1B4332;
      --ok: #1B4332; --err: #9b2c2c; --radius: 6px; --panel-head: #EFF2EE;
    }
    body { color: var(--body); background: var(--paper); font-family: "Source Sans 3", "Segoe UI", sans-serif; font-size: 16px; line-height: 1.55; }
    a { color: var(--brand); }
    h1, h2, .brand strong, .panel-head h1, .panel-head h2 { font-family: Merriweather, Georgia, serif; color: var(--brand); }
    .utility { background: #122D21; color: #D7E4DC; }
    .utility .wrap { padding-top: 8px; padding-bottom: 8px; }
    .brandbar { background: #1B4332; color: #fff; border-bottom: 4px solid #B48A3E; }
    .brandbar .wrap { padding-top: 16px; padding-bottom: 16px; }
    .brand { color: #fff; }
    .brandbar .brand strong { color: #fff; }
    .brand span, .who, .who .muted, .brandbar .quiet-mark { color: #C4D6CB; }
    .tabs { background: #153628; border-top: 1px solid #2A5A45; }
    .tabs .wrap { padding: 0; justify-content: flex-start; }
    .tabs a { color: #D7E4DC; padding: 12px 16px; }
    .tabs a[aria-current="page"] { background: #F6F7F4; color: #1B4332; border-top: 2px solid #B48A3E; }
    .main { padding: 28px 0 48px; }
    .muted, .kicker, .card .meta, th { color: var(--muted); }
    .brandbar .who, .brandbar .who .muted, .brandbar .quiet-mark { color: #E7F0EA; }
    th, td { border-bottom: 1px solid #E8ECE9; }
    .amount-pos { color: var(--ok); font-weight: 600; }
    .amount-neg { color: var(--ink); font-weight: 600; }
    input, select { border: 1px solid #C6CFC9; color: var(--ink); }
    input:focus, select:focus, button:focus, a:focus { outline: 3px solid rgba(27, 67, 50, 0.28); outline-offset: 2px; }
    .btn-primary { background: #1B4332; color: #fff; }
    .btn-secondary { background: #fff; color: #1B4332; border: 1px solid #C6CFC9; }
    .btn-quiet { background: transparent; color: #E7C67A; border: 0; padding: 0; min-height: 44px; }
    .error { color: var(--err); }
    .login-shell { background: var(--paper); }
    .site-footer { border-top: 1px solid var(--line); color: var(--muted); }
  `;
}

function coppervaleCss(): string {
  return `
    :root {
      --ink: #22262A; --body: #22262A; --muted: #5E5852; --line: #D5CEC5;
      --paper: #F4F2EE; --card: #ffffff; --brand: #6E2B14; --accent: #8C3B1E;
      --ok: #1f7a4d; --err: #9b2c2c; --radius: 4px; --panel-head: #EFECE7;
    }
    body { color: var(--body); background: var(--paper); font-family: "PT Sans", Arial, sans-serif; font-size: 16px; line-height: 1.55; }
    a { color: var(--brand); }
    h1, h2, .brand strong, .panel-head h1, .panel-head h2 { font-family: "Libre Baskerville", Georgia, serif; color: #2C3E50; }
    .brandbar { background: #fff; border-bottom: 1px solid var(--line); }
    .brandbar .wrap { padding-top: 16px; padding-bottom: 16px; }
    .brand { color: #6E2B14; }
    .brand span, .who .muted { color: #5E5852; }
    .tabs { background: #8C3B1E; color: #fff; }
    .tabs .wrap { padding: 0; justify-content: flex-start; }
    .tabs nav { gap: 0; }
    .tabs a { color: #fff; padding: 12px 20px; border-right: 1px solid #A34D2E; }
    .tabs a[aria-current="page"] { background: #6E2B14; }
    .main { padding: 20px 0 48px; }
    .muted, .kicker, .card .meta, th { color: var(--muted); }
    th, td { border-bottom: 1px solid #E7E2DC; }
    .amount-pos { color: var(--ok); font-weight: 600; }
    .amount-neg { color: #8C3B1E; font-weight: 600; }
    input, select { border: 1px solid #D5CEC5; color: var(--ink); }
    input:focus, select:focus, button:focus, a:focus { outline: 3px solid rgba(140, 59, 30, 0.28); outline-offset: 2px; }
    .btn-primary { background: #8C3B1E; color: #fff; }
    .btn-secondary { background: #fff; color: #2C3E50; border: 1px solid #D5CEC5; }
    .btn-quiet { background: #2C3E50; color: #fff; }
    .error { color: var(--err); }
    .login-shell { background: var(--paper); }
    .site-footer { border-top: 1px solid var(--line); color: var(--muted); }
    .notice { background: #FDF8EC; border: 1px solid #E2CFA2; color: #5B4514; border-radius: 4px; padding: 12px 16px; margin: 20px 0 0; }
  `;
}

function wispwellCss(): string {
  return `
    :root {
      --ink: #1A2230; --body: #1A2230; --muted: #526277; --line: #CFD6E0;
      --paper: #F2F4F7; --card: #ffffff; --brand: #13294B; --accent: #8B1E3F;
      --ok: #1f7a4d; --err: #9b2c2c; --radius: 6px; --panel-head: #F7F8FA;
    }
    body { color: var(--body); background: var(--paper); font-family: Inter, "Segoe UI", sans-serif; font-size: 16px; line-height: 1.55; }
    a { color: #8B1E3F; }
    h1, h2, .brand strong, .panel-head h1, .panel-head h2 { font-family: "PT Serif", Georgia, serif; color: #13294B; }
    .brandbar { background: #13294B; color: #fff; }
    .brandbar .wrap { padding-top: 16px; padding-bottom: 16px; }
    .brand { color: #fff; }
    .brandbar .brand strong { color: #fff; }
    .brand span, .who, .who .muted { color: #B9C8DF; }
    .tabs { background: #fff; border-bottom: 1px solid var(--line); }
    .tabs .wrap { padding: 0; justify-content: flex-start; }
    .tabs a { color: #354458; padding: 12px 0; margin-right: 24px; border-bottom: 2px solid transparent; }
    .tabs a[aria-current="page"] { color: #13294B; border-bottom-color: #8B1E3F; }
    .main { padding: 28px 0 48px; }
    .muted, .kicker, .card .meta, th { color: var(--muted); }
    .brandbar .who, .brandbar .who .muted { color: #E8EEF5; }
    th, td { border-bottom: 1px solid #E4E8EE; }
    .amount-pos { color: var(--ok); font-weight: 600; }
    .amount-neg { color: var(--ink); font-weight: 600; }
    input, select { border: 1px solid #CFD6E0; color: var(--ink); }
    input:focus, select:focus, button:focus, a:focus { outline: 3px solid rgba(19, 41, 75, 0.28); outline-offset: 2px; }
    .btn-primary { background: #13294B; color: #fff; }
    .btn-secondary { background: #fff; color: #13294B; border: 1px solid #CFD6E0; }
    .btn-quiet { background: transparent; color: #fff; border: 1px solid #4D6C99; }
    .error { color: var(--err); }
    .login-shell { background: var(--paper); }
    .site-footer { border-top: 1px solid var(--line); color: var(--muted); }
    .wisp-cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; margin-bottom: 24px; }
    @media (max-width: 800px) { .wisp-cards { grid-template-columns: 1fr; } }
  `;
}

function themeFor(institution: Institution): PortalTheme {
  if (institution.id === "coppervale") {
    return {
      mark: COPPERVALE_MARK,
      css: coppervaleCss(),
      tagline: "Member banking",
      loginHint: "Sign in with the username and password for this Coppervale account.",
      fonts:
        "https://fonts.googleapis.com/css2?family=Libre+Baskerville:wght@700&family=PT+Sans:wght@400;700&family=IBM+Plex+Mono:wght@400;500&display=swap",
      layout: "coppervale",
    };
  }
  if (institution.id === "wispwell") {
    return {
      mark: WISPWELL_MARK,
      css: wispwellCss(),
      tagline: "Personal banking",
      loginHint: "Sign in with the username and password for this Wispwell account.",
      fonts:
        "https://fonts.googleapis.com/css2?family=PT+Serif:wght@700&family=Inter:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap",
      layout: "wispwell",
    };
  }
  return {
    mark: HEARTHWELL_MARK,
    css: hearthwellCss(),
    tagline: "Online member banking",
    loginHint: "Sign in with the username and password for this Hearthwell account.",
    fonts:
      "https://fonts.googleapis.com/css2?family=Merriweather:wght@700&family=Source+Sans+3:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap",
    layout: "hearthwell",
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
  <link href="${theme.fonts}" rel="stylesheet">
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

function quietTagline(institution: Institution, theme: PortalTheme): string {
  return `${theme.tagline} · Not a licensed ${licenseNoun(institution)}`;
}

function chromeHeader(
  institution: Institution,
  theme: PortalTheme,
  current: string,
  memberName: string,
  memberNumber: string,
  signedIn: boolean,
): string {
  const nav = signedIn
    ? `<nav>
        <a href="/accounts" ${current === "accounts" ? 'aria-current="page"' : ""}>Accounts</a>
        <a href="/activity" ${current === "activity" ? 'aria-current="page"' : ""}>Activity</a>
        <a href="/transfer" ${current === "transfer" ? 'aria-current="page"' : ""}>Transfers</a>
      </nav>`
    : "";
  const who = signedIn
    ? `<div class="who"><div>Welcome, ${escapeHtml(memberName)}</div><div class="muted">${escapeHtml(institution.idLabel)} ${escapeHtml(memberNumber)}</div></div>
       <form method="post" action="/logout"><button class="btn btn-quiet" type="submit">Sign out</button></form>`
    : `<div class="who muted">${escapeHtml(institution.kind === "bank" ? "Customer sign in" : "Member sign in")}</div>`;
  const brand = `<a class="brand" href="${signedIn ? "/accounts" : "/"}">${theme.mark}<span><strong>${escapeHtml(institution.name)}</strong><span>${escapeHtml(quietTagline(institution, theme))}</span></span></a>`;
  const utility =
    theme.layout === "hearthwell"
      ? `<div class="utility"><div class="wrap"><span>${escapeHtml(institution.name)}</span><span class="quiet-mark">Not a licensed credit union</span></div></div>`
      : "";
  const notice =
    theme.layout === "coppervale" && signedIn
      ? `<div class="wrap"><p class="notice"><strong>Account notice:</strong> ${escapeHtml(footerCopy(institution))}</p></div>`
      : "";
  return `${utility}<header class="brandbar"><div class="wrap">${brand}${who}</div></header>${signedIn ? `<div class="tabs"><div class="wrap">${nav}</div></div>` : ""}${notice}`;
}

function footer(institution: Institution): string {
  return `<footer class="site-footer"><div class="wrap"><p class="muted">${escapeHtml(footerCopy(institution))}</p></div></footer>`;
}

function layout(
  institution: Institution,
  title: string,
  current: string,
  memberName: string,
  memberNumber: string,
  body: string,
): string {
  const theme = themeFor(institution);
  return `<!doctype html>
<html lang="en">
${head(title, institution, theme)}
<body>
  <div class="shell">
    ${chromeHeader(institution, theme, current, memberName, memberNumber, true)}
    <main class="main"><div class="wrap">${body}</div></main>
    ${footer(institution)}
  </div>
</body>
</html>`;
}

function activityRows(ledger: BaitLedger, accountId?: string): string {
  return ledger.transactions
    .filter((tx) => !accountId || tx.accountId === accountId)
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
      const accountCell = accountId ? "" : `<td class="col-account">${escapeHtml(account?.nickname ?? tx.accountId)}</td>`;
      return `<tr>
        <td class="col-date">${escapeHtml(formatDate(tx.postedAt))}</td>
        ${accountCell}
        <td class="col-desc">${escapeHtml(tx.description)}<div class="muted">${chip}</div></td>
        <td class="num col-amount ${amountClass}">${escapeHtml(formatUsd(tx.amountCents))}</td>
        <td class="num col-balance">${escapeHtml(formatUsd(tx.balanceAfterCents))}</td>
      </tr>`;
    })
    .join("");
}

export function portalLoginHtml(institution: Institution = HEARTHWELL, error?: string, username = ""): string {
  const theme = themeFor(institution);
  const signInLabel = institution.kind === "bank" ? "Customer sign in" : "Member sign in";
  return `<!doctype html>
<html lang="en">
${head("Sign in", institution, theme)}
<body>
  <div class="login-shell">
    ${chromeHeader(institution, theme, "login", "", "", false)}
    <div class="login-main">
      <form class="login-card" method="post" action="/login">
        <div class="login-brand">${theme.mark}<div><strong>${escapeHtml(institution.name)}</strong><div class="muted">${escapeHtml(signInLabel)}</div></div></div>
        <h1>Sign in</h1>
        <p class="muted">${escapeHtml(theme.loginHint)}</p>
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
    ${footer(institution)}
  </div>
  ${passwordToggleScript()}
</body>
</html>`;
}

function accountTable(ledger: BaitLedger): string {
  const rows = ledger.accounts
    .map(
      (account) => `<tr>
        <td class="col-name"><a href="/accounts/${encodeURIComponent(account.accountId)}">${escapeHtml(account.nickname)}</a><div class="muted">${escapeHtml(account.kind)}</div></td>
        <td class="mono col-id">${escapeHtml(account.accountId)}</td>
        <td class="num col-balance">${escapeHtml(formatUsd(account.balanceCents))}</td>
        <td class="row-actions"><a href="/accounts/${encodeURIComponent(account.accountId)}">View activity</a></td>
      </tr>`,
    )
    .join("");
  return `<section class="panel">
    <div class="panel-head"><h1>My accounts</h1></div>
    <div class="table-scroll"><table class="account-table">
      <thead><tr><th>Account name</th><th>Account</th><th class="num">Available balance</th><th class="row-actions">Actions</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>
  </section>`;
}

function wispwellCards(ledger: BaitLedger): string {
  return `<section class="wisp-cards">${ledger.accounts
    .map(
      (account) => `<article class="card">
        <div class="kicker">${escapeHtml(account.kind)}</div>
        <div class="mono muted">${escapeHtml(account.accountId)}</div>
        <div class="value">${escapeHtml(formatUsd(account.balanceCents))}</div>
        <div class="meta">${escapeHtml(account.nickname)}</div>
        <div class="go"><a href="/accounts/${encodeURIComponent(account.accountId)}">View transactions</a></div>
      </article>`,
    )
    .join("")}</section>`;
}

function transferAside(institution: Institution, ledger: BaitLedger): string {
  const balances = ledger.accounts
    .map(
      (account) =>
        `<li><span>${escapeHtml(account.nickname)}<div class="muted">${escapeHtml(account.kind)}</div></span><strong>${escapeHtml(formatUsd(account.balanceCents))}</strong></li>`,
    )
    .join("");
  return `<aside class="stack">
    <section class="card">
      <h2>Transfers</h2>
      <p class="muted">Send a transfer from one of your ${escapeHtml(institution.shortName)} accounts.</p>
      <p class="disclosure muted">${escapeHtml(transferDisclosure())}</p>
      <a class="btn btn-primary" href="/transfer">Open transfers</a>
    </section>
    <section class="card">
      <h2>Available balances</h2>
      <ul class="balance-list">${balances}</ul>
    </section>
  </aside>`;
}

export function portalAccountsHtml(institution: Institution, ledger: BaitLedger): string {
  const total = ledger.accounts.reduce((sum, account) => sum + account.balanceCents, 0);
  const recent = activityRows(ledger);
  const theme = themeFor(institution);
  const accountsBlock = theme.layout === "wispwell" ? wispwellCards(ledger) : accountTable(ledger);
  return layout(
    institution,
    "Accounts",
    "accounts",
    ledger.member.displayName,
    ledger.member.memberNumber,
    `<div class="page-head">
       <div class="copy">
         <p class="kicker">Signed in as ${escapeHtml(ledger.member.displayName)}</p>
         <h1>Your accounts</h1>
         <p class="muted">${escapeHtml(institution.idLabel.replace(" number", ""))} ${escapeHtml(ledger.member.memberNumber)}</p>
       </div>
       <a class="btn btn-primary" href="/transfer">Move money</a>
     </div>
     <div class="overview">
       <article class="card">
         <div class="kicker">Total available</div>
         <div class="value">${escapeHtml(formatUsd(total))}</div>
         <div class="meta">Across ${ledger.accounts.length} ${escapeHtml(institution.shortName)} accounts</div>
       </article>
       <article class="card">
         <div class="kicker">${escapeHtml(institution.memberNoun)}</div>
         <h2>${escapeHtml(ledger.member.displayName)}</h2>
         <div class="meta">${escapeHtml(institution.idLabel)} ${escapeHtml(ledger.member.memberNumber)}</div>
         <div class="go"><a class="btn btn-secondary" href="/activity">View all activity</a></div>
       </article>
     </div>
     <p class="disclosure muted">${escapeHtml(accountDisclosure())}</p>
     <div class="workspace">
       <div class="stack">
         ${accountsBlock}
         <section class="panel">
           <div class="panel-head"><h2>Recent activity</h2></div>
           <div class="table-scroll"><table class="activity-table">
             <thead><tr><th>Date</th><th class="col-account">Account</th><th>Description</th><th class="num">Amount</th><th class="num">Balance</th></tr></thead>
             <tbody>${recent || `<tr><td colspan="5">No activity on these accounts yet.</td></tr>`}</tbody>
           </table></div>
         </section>
       </div>
       ${transferAside(institution, ledger)}
     </div>`,
  );
}

export function portalActivityHtml(institution: Institution, ledger: BaitLedger): string {
  const rows = activityRows(ledger);
  const empty = `<tr><td colspan="5">No activity on these accounts yet.</td></tr>`;
  return layout(
    institution,
    "Activity",
    "activity",
    ledger.member.displayName,
    ledger.member.memberNumber,
    `<div class="page-head">
       <div class="copy">
         <p class="kicker">Signed in as ${escapeHtml(ledger.member.displayName)}</p>
         <h1>Recent activity</h1>
         <p class="muted">Posted items across every ${escapeHtml(institution.shortName)} account.</p>
       </div>
     </div>
     <section class="panel">
       <div class="table-scroll"><table class="activity-table">
         <thead><tr><th>Date</th><th class="col-account">Account</th><th>Description</th><th class="num">Amount</th><th class="num">Balance</th></tr></thead>
         <tbody>${rows || empty}</tbody>
       </table></div>
     </section>`,
  );
}

export function portalAccountHtml(
  institution: Institution,
  ledger: BaitLedger,
  account: LedgerAccount,
): string {
  const rows = activityRows(ledger, account.accountId);
  const empty = `<tr><td colspan="4">No activity on this account yet.</td></tr>`;
  return layout(
    institution,
    account.nickname,
    "accounts",
    ledger.member.displayName,
    ledger.member.memberNumber,
    `<p><a href="/accounts">Back to accounts</a></p>
     <div class="page-head">
       <div class="copy">
         <p class="kicker">${escapeHtml(account.kind)} · ${escapeHtml(account.accountId)}</p>
         <h1>${escapeHtml(account.nickname)}</h1>
       </div>
     </div>
     <div class="overview">
       <article class="card">
         <div class="kicker">Available balance</div>
         <div class="value">${escapeHtml(formatUsd(account.balanceCents))}</div>
         <div class="meta">As of the latest posted activity</div>
       </article>
       <article class="card">
         <div class="kicker">${escapeHtml(institution.shortName)}</div>
         <h2>${escapeHtml(ledger.member.displayName)}</h2>
         <div class="meta">${escapeHtml(institution.idLabel)} ${escapeHtml(ledger.member.memberNumber)}</div>
       </article>
     </div>
     <p class="disclosure muted">${escapeHtml(accountDisclosure())}</p>
     <section class="panel">
       <div class="panel-head"><h2>Recent activity</h2></div>
       <div class="table-scroll"><table class="activity-table">
         <thead><tr><th>Date</th><th>Description</th><th class="num">Amount</th><th class="num">Balance</th></tr></thead>
         <tbody>${rows || empty}</tbody>
       </table></div>
     </section>`,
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
  const balances = ledger.accounts
    .map(
      (account) =>
        `<li><span>${escapeHtml(account.nickname)}<div class="muted">${escapeHtml(account.kind)}</div></span><strong>${escapeHtml(formatUsd(account.balanceCents))}</strong></li>`,
    )
    .join("");
  return layout(
    institution,
    "Move money",
    "transfer",
    ledger.member.displayName,
    ledger.member.memberNumber,
    `<div class="page-head">
       <div class="copy">
         <h1>Move money</h1>
         <p class="muted">Send money from one of your ${escapeHtml(institution.shortName)} accounts to a named recipient.</p>
         <p class="disclosure muted">${escapeHtml(transferDisclosure())}</p>
       </div>
     </div>
     ${result ? `<p class="note" role="status"><span class="chip chip-err">Could not complete</span> ${escapeHtml(result)}</p>` : ""}
     <div class="split">
       <section class="card">
         <h2>Transfer details</h2>
         <form method="post" action="/transfer">
           <label><span>From account</span><select name="accountId">${options}</select></label>
           <label><span>Amount</span><input name="amount" inputmode="decimal" placeholder="0.00" value="${escapeHtml(values?.amount ?? "")}" required></label>
           <label><span>Recipient name</span><input name="recipient" maxlength="80" value="${escapeHtml(values?.recipient ?? "")}" required></label>
           <button class="btn btn-primary" type="submit">Send transfer</button>
         </form>
       </section>
       <aside class="card">
         <h2>Available balances</h2>
         <ul class="balance-list">${balances}</ul>
       </aside>
     </div>`,
  );
}

export function portalMissingHtml(institution: Institution = HEARTHWELL): string {
  return layout(
    institution,
    "Page not found",
    "accounts",
    institution.memberNoun,
    "",
    `<h1>That page is not available</h1>
     <p class="muted">The account or page you asked for is not available.</p>
     <p><a class="btn btn-primary" href="/accounts">Back to accounts</a></p>`,
  );
}
