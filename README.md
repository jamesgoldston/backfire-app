# Backfire

Multi-tenant scam-baiting SaaS for [backfire.app](https://backfire.app).

Baiters sign in on `backfire.app`, start a session, and unlock a fictional bank portal on a purchased institution domain. The dashboard never serves bank UI. Institution pages stay blank or return 404 unless the request carries a valid session token.

## Status

This repository was reset for the SaaS. The previous Android TV app, rebrand scripts, APK portal, and media site are gone.

The TypeScript Worker, Wrangler config, and SQLite Durable Object bindings are in place. This revision adds email/password accounts, dashboard session cookies, bait-session creation, hashed portal tokens, the hostname directory, an admin role, the Hearthwell Credit Union portal UI, an operator console with a bait-tool catalog, session workspace, private notes, a session timeline, hosts-file helpers, and a restyled admin view.

## Surfaces

- `backfire.app` and `www.backfire.app`: marketing site, signup, operator console, and admin
- Institution domains such as `hearthwellcu.com` and `online.hearthwellcu.com`: token-gated portal, after those zones are added to the Cloudflare account that already holds `backfire.app`

## Auth and sessions

- Signup, login, and logout use email and password. Passwords are hashed with PBKDF2-SHA-256 in the Worker.
- Successful login sets an HttpOnly session cookie. On `backfire.app` the cookie is scoped to that domain.
- Dashboard APIs require that cookie and only touch the signed-in user's bait sessions, notes, and timeline.
- `GET /api/tools` returns the bait-tool catalog. Fake institution is the first available tool.
- `POST /api/sessions` creates a Hearthwell Credit Union session, seeds a fictional member ledger, mints hashed portal and unlock tokens, attaches the Fake institution tool, records a session-created timeline event, and registers institution hostnames in the Directory Durable Object.
- `GET /api/sessions/:id` returns the session workspace: status, attached tools, notes, timeline, and the ledger while the session is active.
- `POST /api/sessions/:id/notes` stores a private operator note on a session the signed-in user owns.
- `PUT /api/sessions/:id/ledger` updates the fake member, accounts, and transactions for an active session the signed-in user owns, and records a ledger-edit timeline event.
- `POST /api/sessions/:id/unlock` issues a new one-time unlock link.
- Unlock use, portal login, and session revoke append timeline events on that session.
- Bait sessions expire after 12 hours by default and can be revoked.
- Login and unlock endpoints are rate-limited.
- Signed-in users can download hosts-file helpers from `/helpers/hosts?os=windows|macos|linux`.
- `npm test` runs the Phase 1 gate and isolation checks plus console workspace checks: unauthenticated and wrong-token portal requests return a blank 404, a valid token shows Hearthwell, one session cannot read another session's ledger or notes, and the dashboard is not served on the institution host.

## First admin

No admin password lives in this repository. Bootstrap uses Worker secrets:

- `ADMIN_BOOTSTRAP_EMAIL`
- `ADMIN_BOOTSTRAP_PASSWORD`

Set both on the deployed Worker before the first admin exists:

```bash
npx wrangler secret put ADMIN_BOOTSTRAP_EMAIL
npx wrangler secret put ADMIN_BOOTSTRAP_PASSWORD
```

For local development, put the same names in `.dev.vars` (gitignored). After the secrets are present, the next request to the dashboard host creates the first admin if none exists. If that email already belongs to a user, that account is promoted to admin and keeps its current password. Once any admin exists, the bootstrap secrets are ignored.

Sign in at `/admin` or with `POST /api/login`. Admins can list users, inspect each user's bait sessions, and disable or re-enable accounts. Regular users receive 403 from admin APIs.

## Safety

- Fictional institution names and original UI only
- No real money movement; ledgers live only in the bait session
- Bank HTML is served only with a valid session token. Missing or invalid tokens return a blank 404 with `Cache-Control: no-store` and `X-Robots-Tag: noindex`.
- ScambaitToolkit stays inside Windows VMs and is never uploaded here
