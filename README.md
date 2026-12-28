# Backfire

Multi-tenant scam-baiting SaaS for [backfire.app](https://backfire.app).

Baiters sign in on `backfire.app`, start a session, and open a fictional bank portal on a `backfire.app` subdomain. The dashboard never serves bank UI. Each session has an operator-generated username and password. The bank site shows a normal sign-in form. A correct username and password opens that session's fictional accounts.

## Status

This repository was reset for the SaaS. The previous Android TV app, rebrand scripts, APK portal, and media site are gone.

The TypeScript Worker, Wrangler config, and SQLite Durable Object bindings are in place. This revision adds email/password accounts, dashboard session cookies, bait-session creation, typed or generated persona names, operator-generated bank usernames and passwords, optional Windows machine requests, per-user phone numbers, the hostname directory, an admin role, original Hearthwell, Coppervale, and Wispwell portal UIs, an operator console with a bait-tool catalog, session workspace, private notes, a session timeline, operator-owned evidence capture, fictional persona kits, generated bait documents, and hosts-file helpers. Admins manage member accounts, invite codes, and the audit log from that same signed-in console. Signup is invite-only, and each account has active-session and evidence-storage caps. Live SMS stays blocked until a number provider is connected.

## Surfaces

- `backfire.app` and `www.backfire.app`: marketing site, signup, and operator console. Never serves bait-site HTML.
- Institution hosts: fictional bank portals on `backfire.app` subdomains
  - Hearthwell Credit Union: `hearthwell.backfire.app`
  - Coppervale Credit Union: `coppervale.backfire.app`
  - Wispwell Bank: `wispwell.backfire.app`

Each institution advertises its `backfire.app` subdomain as the current login host. Portal cookies are scoped to the bank label, such as `Domain=hearthwell.backfire.app`, so they stay off `backfire.app` and off the other banks. Bank pages use the institution name and original design. They do not show Backfire branding. Quiet footer, sign-in, and account wording marks each site as not a licensed bank or credit union. The operator console still labels the institutions as fictional.

The later own-domain names stay in the catalog for the switch, and the Worker still routes them if they are requested. They are not advertised as the current login host:

- Hearthwell: `hearthwellcu.com`, `www.hearthwellcu.com`
- Coppervale: `coppervalecu.com`, `www.coppervalecu.com`
- Wispwell: `wispwellbank.com`, `www.wispwellbank.com`

## DNS and Worker routes still needed

The `backfire.app` zone is already on the Cloudflare account. Bank names are attached as Worker custom domains. Universal SSL covers `backfire.app` and `*.backfire.app`.

Do not purchase the later own-domain zones for this revision. Hosts-file mode can still map the current `backfire.app` bank names on the bait machine.

## Auth and sessions

- Signup is invite-only. Member accounts need an unused invite code created by the admin. The designated admin email can still create that one account without a code. Login and logout use email and password. Passwords are hashed with PBKDF2-SHA-256 in the Worker.
- Successful login sets an HttpOnly session cookie. On `backfire.app` the cookie is scoped to that domain.
- Dashboard APIs require that cookie and only touch the signed-in user's bait sessions, notes, timeline, evidence, persona, and bait documents.
- `GET /api/tools` returns the bait-tool catalog. Fake institution, evidence capture, persona kits, and phone numbers are available.
- `GET /api/institutions` lists Hearthwell Credit Union, Coppervale Credit Union, and Wispwell Bank.
- `GET /api/persona/generate` returns a fictional persona the operator can edit. Session create also accepts a typed persona name and the other persona fields.
- `GET /api/numbers` lists phone numbers assigned to the signed-in user only. `POST /api/numbers` assigns a new number to that user. A user cannot see or send from another user's numbers.
- `POST /api/sessions` creates a session for the chosen institution, saves a typed or generated persona, generates or stores the bank username and password, attaches the Fake institution tool, optionally records a Windows machine request without starting a machine, optionally assigns or reuses a phone number owned by that user, records a session-created timeline event, and registers the institution bank hostnames in the Directory Durable Object.
- `GET /api/sessions/:id` returns the session workspace: status, bank username and password, attached tools, persona, bait documents, notes, timeline, evidence metadata, portal events, assigned phone number, SMS history, and the ledger while the session is active.
- `POST /api/sessions/:id/sms` records an outbound text on the session. Live send and receive stay blocked with `A number provider is not connected.` until a provider account exists.
- `POST /api/sessions/:id/credentials` lets the signed-in operator set or generate a new bank username and password. The password is never placed in a URL.
- `PUT /api/sessions/:id/persona` saves the fictional display name, address, occupation, member number, and phone alias, and reuses the name and member number on the session ledger.
- `GET /api/sessions/:id/documents/:kind` downloads a generated welcome letter, statement PDF, invoice, or shipping notice. The files are original fictional layouts, marked fictional in the console, and are not valid identity documents.
- `POST /api/sessions/:id/notes` stores a private operator note on a session the signed-in user owns.
- `POST /api/sessions/:id/evidence` uploads a screenshot, chat log, or PDF to R2 under `users/{userId}/sessions/{sessionId}/`. The upload endpoint is rate-limited.
- `GET /api/sessions/:id/evidence/:evidenceId` downloads one evidence file. The request needs the dashboard cookie. There are no public evidence URLs.
- `GET /api/sessions/:id/export` downloads notes, the timeline, portal events, and evidence metadata for a session the signed-in user owns.
- `PUT /api/sessions/:id/ledger` updates the fake member, accounts, and transactions for an active session the signed-in user owns, and records a ledger-edit timeline event.
- Portal login, page views, failed transfers, evidence uploads, and session revoke append session records. Portal events are stored automatically.
- Evidence files live in the `backfire-assets` R2 bucket. If that binding is missing, uploads and file downloads fail closed.
- Bait sessions expire after 12 hours by default and can be revoked. Expiry alarms unregister institution hostnames so another session can use them.
- Each account can keep 3 bait sessions active and store 64 MB of evidence.
- Login and bank sign-in endpoints are rate-limited.
- Signed-in users can download hosts-file helpers from `/helpers/hosts?os=windows|macos|linux`. Pass `institution=hearthwell|coppervale|wispwell` to map one session's hostnames.
- `npm test` runs the Phase 1 gate and isolation checks plus console, evidence, persona, admin-console, extra-portal, and hardening checks: a bank host shows a sign-in form, a wrong password stays on that form, a correct username and password shows the chosen institution, mail and help hosts return a blank 404, one session cannot read another session's ledger, notes, evidence, persona, or bait documents, evidence and document downloads require the dashboard cookie, signup without an invite is rejected, session and storage caps hold, expired sessions release hostnames, there is no separate `/admin` page, and `backfire.app` does not serve bait-site HTML.

## Admin

The admin account is `james@goldston.net`. When that user exists, the Worker promotes it to admin and keeps the account's current password. Signup with that email also creates the account as admin. Other accounts stay non-admin. There is no secret-based admin login and no separate `/admin` page.

Admins sign in on the operator console like every other user. The console then shows user management, invite codes, and the audit log: list accounts, inspect bait-session metadata, disable or re-enable accounts, and create or revoke unused invite codes. Disable revokes that user's active bait sessions. An admin cannot disable their own account. Admin views do not include another tenant's notes, portal cookies, or evidence files. Regular users do not see those tools, and admin APIs return 403.

## Production deploys

Production deploys from `main`. There is no separate product environment. Cloudflare Workers Builds is connected to `jamesgoldston/backfire-app` and runs `npx wrangler deploy` on every push to `main`. Pull requests run GitHub Actions CI (`npm test` and `npm run typecheck`) and do not deploy production. After a merge to `main`, verify the console, invite-only signup, admin tools, and gated bait pages on production, including empty, error, and logged-out states.

## Safety

- Fictional institution names and original UI only
- No real money movement; ledgers live only in the bait session
- Bank hosts show the institution sign-in page. A wrong username or password stays on that form with an error. A correct username and password opens the mapped session. Quiet wording on the sign-in form, account pages, transfer screen, and footer marks the site as not a licensed bank or credit union. Unknown hosts, including former mail and help names, return a blank 404 with `Cache-Control: no-store` and `X-Robots-Tag: noindex`.
- Persona kits and generated bait documents stay inside the owning session. They use original fictional layouts and are not valid identity documents.
- ScambaitToolkit stays inside Windows VMs and is never uploaded here
