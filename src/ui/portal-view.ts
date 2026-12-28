import { escapeHtml, formatDate, formatUsd } from "../html";
import { HEARTHWELL } from "../institutions";
import type { BaitLedger, LedgerAccount } from "../types";

const MARK = `<svg class="mark" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#1B4332"/><path d="M8 22V14.5L16 8l8 6.5V22H8z" fill="#F6F1E8"/><path d="M13 22v-5h6v5" fill="#B85C38"/></svg>`;

function portalCss(): string {
  return `
    :root {
      --ink: #243028;
      --body: #3d4a42;
      --muted: #5c6b62;
      --line: #e4ddd2;
      --paper: #f6f1e8;
      --card: #fffdf9;
      --pine: #1b4332;
      --clay: #b85c38;
      --ok: #1f7a4d;
      --err: #9b2c2c;
      --warn: #9a6700;
      --shadow: 0 8px 24px rgba(36, 48, 40, 0.08);
      --radius: 12px;
      --space-1: 4px;
      --space-2: 8px;
      --space-3: 16px;
      --space-4: 24px;
      --space-5: 32px;
      --space-6: 40px;
    }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; }
    body {
      font-family: Inter, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 16px;
      line-height: 1.55;
      color: var(--body);
      background: var(--paper);
    }
    a { color: var(--pine); }
    .shell { min-height: 100vh; display: grid; grid-template-columns: 240px 1fr; }
    .rail {
      background: var(--pine);
      color: #f6f1e8;
      padding: var(--space-4) var(--space-3);
      display: flex;
      flex-direction: column;
      gap: var(--space-4);
    }
    .brand { display: flex; align-items: center; gap: 12px; color: #f6f1e8; text-decoration: none; }
    .brand strong { font-size: 16px; line-height: 1.25; font-weight: 600; }
    .brand span { display: block; font-size: 12px; color: #d5e4db; font-weight: 400; }
    .mark { width: 32px; height: 32px; flex: none; }
    nav { display: flex; flex-direction: column; gap: 4px; }
    nav a {
      color: #e7f0ea;
      text-decoration: none;
      padding: 12px;
      border-radius: 8px;
      font-weight: 500;
    }
    nav a[aria-current="page"] { background: rgba(246, 241, 232, 0.14); color: #fff; font-weight: 600; }
    .rail form { margin-top: auto; }
    .main { padding: var(--space-5) var(--space-5) 64px; max-width: 960px; }
    h1 { margin: 0 0 8px; color: var(--ink); font-size: 28px; line-height: 1.25; font-weight: 700; }
    h2 { margin: 0 0 16px; color: var(--ink); font-size: 20px; line-height: 1.3; font-weight: 600; }
    p { margin: 0 0 16px; max-width: 68ch; }
    .muted { color: var(--muted); }
    .kicker { font-size: 13px; letter-spacing: 0.04em; text-transform: uppercase; color: var(--muted); font-weight: 600; }
    .cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; margin: 24px 0; }
    .card {
      background: var(--card);
      border-radius: var(--radius);
      box-shadow: var(--shadow);
      padding: 24px;
      display: flex;
      flex-direction: column;
      min-height: 160px;
    }
    .card .value { margin: 8px 0 4px; color: var(--ink); font-size: 32px; line-height: 1.2; font-weight: 700; }
    .card .meta { color: var(--muted); font-size: 14px; }
    .card .go { margin-top: auto; padding-top: 16px; }
    table { width: 100%; border-collapse: collapse; background: var(--card); border-radius: var(--radius); overflow: hidden; box-shadow: var(--shadow); }
    th, td { padding: 12px 16px; text-align: left; border-bottom: 1px solid var(--line); vertical-align: top; }
    th { font-size: 13px; color: var(--muted); font-weight: 600; }
    td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; }
    .amount-pos { color: var(--ok); font-weight: 600; }
    .amount-neg { color: var(--ink); font-weight: 600; }
    .chip {
      display: inline-flex; align-items: center; gap: 6px;
      border-radius: 999px; padding: 4px 8px; font-size: 13px; font-weight: 600;
    }
    .chip-ok { background: #e5f6ec; color: #146c43; }
    .chip-warn { background: #fff4d6; color: #7a5200; }
    .chip-err { background: #fde8e8; color: #9b2c2c; }
    label { display: block; margin: 0 0 16px; color: var(--ink); font-weight: 600; }
    label span { display: block; margin-bottom: 8px; }
    input, select {
      width: 100%; max-width: 360px; height: 44px; padding: 0 12px;
      border: 1px solid #cfc6b8; border-radius: 8px; font: inherit; color: var(--ink); background: #fff;
    }
    input:focus, select:focus, button:focus { outline: 3px solid rgba(27, 67, 50, 0.28); outline-offset: 2px; }
    .btn {
      display: inline-flex; align-items: center; justify-content: center;
      min-height: 44px; padding: 0 16px; border-radius: 8px; border: 0;
      font: inherit; font-weight: 600; cursor: pointer; text-decoration: none;
    }
    .btn-primary { background: var(--clay); color: #fff; }
    .btn-secondary { background: transparent; color: var(--pine); border: 1px solid #c5d5cb; }
    .btn-quiet { background: transparent; color: #d5e4db; border: 0; padding: 0; min-height: 44px; }
    .error { color: var(--err); font-weight: 600; }
    .login-wrap { min-height: 100vh; display: grid; place-items: center; padding: 24px; }
    .login-card { width: min(420px, 100%); background: var(--card); border-radius: 16px; box-shadow: var(--shadow); padding: 32px; }
    .login-brand { display: flex; align-items: center; gap: 12px; margin-bottom: 24px; }
    .password-row { display: flex; gap: 8px; align-items: center; max-width: 360px; }
    .password-row input { flex: 1; }
    .note { background: #fff; border-radius: var(--radius); padding: 16px; box-shadow: var(--shadow); }
    @media (max-width: 800px) {
      .shell { grid-template-columns: 1fr; }
      .rail { flex-direction: row; flex-wrap: wrap; align-items: center; }
      nav { flex-direction: row; flex-wrap: wrap; }
      .main { padding: 24px 16px 80px; }
      .cards { grid-template-columns: 1fr; }
    }
  `;
}

function layout(title: string, current: string, memberName: string, body: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>${escapeHtml(title)} · ${escapeHtml(HEARTHWELL.name)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>${portalCss()}</style>
</head>
<body>
  <div class="shell">
    <aside class="rail">
      <a class="brand" href="/accounts">${MARK}<span><strong>${escapeHtml(HEARTHWELL.name)}</strong><span>Member banking</span></span></a>
      <nav>
        <a href="/accounts" ${current === "accounts" ? 'aria-current="page"' : ""}>Accounts</a>
        <a href="/transfer" ${current === "transfer" ? 'aria-current="page"' : ""}>Move money</a>
      </nav>
      <form method="post" action="/logout">
        <button class="btn btn-quiet" type="submit">Sign out ${escapeHtml(memberName)}</button>
      </form>
    </aside>
    <main class="main">${body}</main>
  </div>
</body>
</html>`;
}

export function portalLoginHtml(error?: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>Sign in · ${escapeHtml(HEARTHWELL.name)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>${portalCss()}</style>
</head>
<body>
  <div class="login-wrap">
    <form class="login-card" method="post" action="/login">
      <div class="login-brand">${MARK}<div><strong>${escapeHtml(HEARTHWELL.name)}</strong><div class="muted">Member sign in</div></div></div>
      <h1>Welcome back</h1>
      <p class="muted">Use the member number from your Hearthwell welcome packet.</p>
      <label><span>Member number</span><input name="memberNumber" autocomplete="username" required></label>
      <label><span>Password</span>
        <span class="password-row">
          <input id="password" name="password" type="password" autocomplete="current-password" required>
          <button class="btn btn-secondary" type="button" id="toggle">Show</button>
        </span>
      </label>
      ${error ? `<p class="error" role="alert">${escapeHtml(error)}</p>` : ""}
      <button class="btn btn-primary" type="submit">Sign in</button>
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
  </script>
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

export function portalAccountsHtml(ledger: BaitLedger): string {
  const total = ledger.accounts.reduce((sum, account) => sum + account.balanceCents, 0);
  const cards = ledger.accounts.map(accountCard).join("");
  return layout(
    "Accounts",
    "accounts",
    ledger.member.displayName,
    `<p class="kicker">Signed in as ${escapeHtml(ledger.member.displayName)}</p>
     <h1>Your accounts</h1>
     <p class="muted">Member ${escapeHtml(ledger.member.memberNumber)}</p>
     <article class="card" style="max-width:360px;margin-bottom:24px">
       <div class="kicker">Total available</div>
       <div class="value">${escapeHtml(formatUsd(total))}</div>
       <div class="meta">Across ${ledger.accounts.length} Hearthwell accounts</div>
     </article>
     <div class="cards">${cards}</div>`,
  );
}

export function portalAccountHtml(ledger: BaitLedger, account: LedgerAccount): string {
  const rows = ledger.transactions
    .filter((tx) => tx.accountId === account.accountId)
    .slice()
    .reverse()
    .map((tx) => {
      const amountClass = tx.amountCents > 0 ? "amount-pos" : "amount-neg";
      const chip =
        tx.amountCents === 0
          ? `<span class="chip chip-warn">Hold · no funds moved</span>`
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
    account.nickname,
    "accounts",
    ledger.member.displayName,
    `<p><a href="/accounts">Back to accounts</a></p>
     <p class="kicker">${escapeHtml(account.kind)} · ${escapeHtml(account.accountId)}</p>
     <h1>${escapeHtml(account.nickname)}</h1>
     <article class="card" style="max-width:360px;margin-bottom:24px">
       <div class="kicker">Available balance</div>
       <div class="value">${escapeHtml(formatUsd(account.balanceCents))}</div>
       <div class="meta">Updated from the session ledger</div>
     </article>
     <h2>Recent activity</h2>
     <table>
       <thead><tr><th>Date</th><th>Description</th><th class="num">Amount</th><th class="num">Balance</th></tr></thead>
       <tbody>${rows || empty}</tbody>
     </table>`,
  );
}

export function portalTransferHtml(
  ledger: BaitLedger,
  result?: string,
  values?: { accountId?: string; amount?: string; recipient?: string },
): string {
  const selected = values?.accountId ?? "";
  const options = ledger.accounts
    .map(
      (account) =>
        `<option value="${escapeHtml(account.accountId)}"${account.accountId === selected ? " selected" : ""}>${escapeHtml(account.nickname)}</option>`,
    )
    .join("");
  return layout(
    "Move money",
    "transfer",
    ledger.member.displayName,
    `<h1>Move money</h1>
     <p class="muted">Transfers stay inside this Hearthwell session. Outside payments are not available.</p>
     ${result ? `<p class="note" role="status"><span class="chip chip-err">Could not complete</span> ${escapeHtml(result)}</p>` : ""}
     <form method="post" action="/transfer">
       <label><span>From account</span><select name="accountId">${options}</select></label>
       <label><span>Amount</span><input name="amount" inputmode="decimal" placeholder="0.00" value="${escapeHtml(values?.amount ?? "")}" required></label>
       <label><span>Recipient name</span><input name="recipient" maxlength="80" value="${escapeHtml(values?.recipient ?? "")}" required></label>
       <button class="btn btn-primary" type="submit">Send transfer</button>
     </form>`,
  );
}

export function portalMissingHtml(): string {
  return layout(
    "Page not found",
    "accounts",
    "member",
    `<h1>That page is not in this session</h1>
     <p class="muted">The account or page you asked for is not available.</p>
     <p><a class="btn btn-primary" href="/accounts">Back to accounts</a></p>`,
  );
}
