# Backfire

Multi-tenant scam-baiting SaaS for [backfire.app](https://backfire.app).

Baiters sign in on `backfire.app`, start a session, and unlock a fictional bank portal on a purchased institution domain. The dashboard never serves bank UI. Institution pages stay blank or return 404 unless the request carries a valid session token.

## Status

This repository was reset for the SaaS. The previous Android TV app, rebrand scripts, APK portal, and media site are gone.

The TypeScript Worker, Wrangler config, and SQLite Durable Object bindings are in place. This revision adds email/password accounts, dashboard session cookies, bait-session creation, hashed portal tokens, the hostname directory, an admin role, the Hearthwell Credit Union portal UI, an operator console with a bait-tool catalog, session workspace, private notes, a session timeline, operator-owned evidence capture, fictional persona kits, generated bait documents, and hosts-file helpers. Admins manage member accounts from that same signed-in console.

## Surfaces

- `backfire.app` and `www.backfire.app`: marketing site, signup, and operator console
- Institution domains such as `hearthwellcu.com` and `online.hearthwellcu.com`: token-gated portal, after those zones are added to the Cloudflare account that already holds `backfire.app`

## Auth and sessions

- Signup, login, and logout use email and password. Passwords are hashed with PBKDF2-SHA-256 in the Worker.
- Successful login sets an HttpOnly session cookie. On `backfire.app` the cookie is scoped to that domain.
- Dashboard APIs require that cookie and only touch the signed-in user's bait sessions, notes, timeline, evidence, persona, and bait documents.
- `GET /api/tools` returns the bait-tool catalog. Fake institution, evidence capture, and persona kits are available.
- `POST /api/sessions` creates a Hearthwell Credit Union session, seeds a fictional member ledger and persona kit, mints hashed portal and unlock tokens, attaches the Fake institution tool, records a session-created timeline event, and registers institution hostnames in the Directory Durable Object.
- `GET /api/sessions/:id` returns the session workspace: status, attached tools, persona, bait documents, notes, timeline, evidence metadata, portal events, and the ledger while the session is active.
- `PUT /api/sessions/:id/persona` saves the fictional display name, address, occupation, member number, and phone alias, and reuses the name and member number on the Hearthwell ledger.
- `GET /api/sessions/:id/documents/:kind` downloads a generated welcome letter, statement PDF, invoice, or shipping notice. The files are original fictional layouts, marked fictional in the console, and are not valid identity documents.
- `POST /api/sessions/:id/notes` stores a private operator note on a session the signed-in user owns.
- `POST /api/sessions/:id/evidence` uploads a screenshot, chat log, or PDF to R2 under `users/{userId}/sessions/{sessionId}/`. The upload endpoint is rate-limited.
- `GET /api/sessions/:id/evidence/:evidenceId` downloads one evidence file. The request needs the dashboard cookie. There are no public evidence URLs.
- `GET /api/sessions/:id/export` downloads notes, the timeline, portal events, and evidence metadata for a session the signed-in user owns.
- `PUT /api/sessions/:id/ledger` updates the fake member, accounts, and transactions for an active session the signed-in user owns, and records a ledger-edit timeline event.
- `POST /api/sessions/:id/unlock` issues a new one-time unlock link.
- Unlock use, portal login, page views, failed transfers, evidence uploads, and session revoke append session records. Portal events are stored automatically.
- Evidence files live in the `backfire-assets` R2 bucket. If that binding is missing, uploads and file downloads fail closed.
- Bait sessions expire after 12 hours by default and can be revoked.
- Login and unlock endpoints are rate-limited.
- Signed-in users can download hosts-file helpers from `/helpers/hosts?os=windows|macos|linux`.
- `npm test` runs the Phase 1 gate and isolation checks plus console workspace, evidence, persona, and admin-console checks: unauthenticated and wrong-token portal requests return a blank 404, a valid token shows Hearthwell, one session cannot read another session's ledger, notes, evidence, persona, or bait documents, evidence and document downloads require the dashboard cookie, there is no separate `/admin` page, and the dashboard is not served on the institution host.

## Admin

The admin account is `james@goldston.net`. When that user exists, the Worker promotes it to admin and keeps the account's current password. Signup with that email also creates the account as admin. Other accounts stay non-admin. There is no secret-based admin login and no separate `/admin` page.

Admins sign in on the operator console like every other user. The console then shows user management: list accounts, inspect bait-session metadata, and disable or re-enable accounts. An admin cannot disable their own account. Regular users do not see those tools, and admin APIs return 403.

## Safety

- Fictional institution names and original UI only
- No real money movement; ledgers live only in the bait session
- Bank HTML is served only with a valid session token. Missing or invalid tokens return a blank 404 with `Cache-Control: no-store` and `X-Robots-Tag: noindex`.
- Persona kits and generated bait documents stay inside the owning session. They use original fictional layouts and are not valid identity documents.
- ScambaitToolkit stays inside Windows VMs and is never uploaded here
