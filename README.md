# Backfire

Multi-tenant scam-baiting SaaS for [backfire.app](https://backfire.app).

Baiters sign in on `backfire.app`, start a session, and unlock a fictional bank portal on a purchased institution domain. The dashboard never serves bank UI. Institution pages stay blank or return 404 unless the request carries a valid session token.

## Status

This repository was reset for the SaaS. The previous Android TV app, rebrand scripts, APK portal, and media site are gone.

The TypeScript Worker, Wrangler config, and SQLite Durable Object bindings are in place. Auth, the dashboard, and the first institution portal are later work. Phase 1 ships accounts, bait sessions, and the Hearthwell Credit Union template.

## Surfaces

- `backfire.app` and `www.backfire.app`: marketing site, signup, and dashboard
- Institution domains such as `hearthwellcu.com` and `online.hearthwellcu.com`: token-gated portal, after those zones are added to the Cloudflare account that already holds `backfire.app`

## Safety

- Fictional institution names and original UI only
- No real money movement; ledgers live only in the bait session
- Bank HTML is served only with a valid session token
- ScambaitToolkit stays inside Windows VMs and is never uploaded here
