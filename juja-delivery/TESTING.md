# Testing

Database logic was tested with rolled-back SQL transactions using synthetic users (never committed). Covered: RLS isolation between
customers/merchants/riders/admins, privilege-escalation attempts, checkout math, stock races, status transitions, dispatch, delivery
codes, payments (duplicate/wrong-amount callbacks), ledger balance, settlements, refunds, disputes, reviews, fraud scan, rate limits,
commission rules (promo/override/category, zero on failed orders), parcel pricing, search.

## Website UI smoke tests (`npm install && npm run test:ui`)
`tests/ui-smoke/run.cjs` bundles the real pages with esbuild and runs them in headless Chromium against an in-memory mock of Supabase
(`mock-supabase.js`). 58 checks cover: home + search, storefront cart/surge/discount/checkout, customer orders (pay, cancel, review, refund,
tracking map), merchant dashboard (accept, add product), rider app (offer, cash owed), admin (approve, handover), parcel booking, navigation roles,
push opt-in. The suite was mutation-checked: deliberately breaking the surge fee, exposing a phone number early, or crashing a page makes it fail.
It does NOT prove the real Supabase wiring (RLS, network, auth): that needs the first real run below.

Also done during development: all files parse (esbuild) and have no undefined identifiers (TypeScript checkJs).

## End-to-end tests (`npm run test:e2e`) — WRITTEN, NOT RUN
`tests/e2e/workflows.spec.cjs` has the 22 workflows from the brief, driving the real site against a STAGING Supabase project. It has been
loaded by the Playwright runner (22 tests discovered) and syntax-checked, but it has never been executed, so treat it as unproven until it passes
on your machine. It refuses to run against production. Setup and instructions: tests/e2e/README.md.

## Still required: first real run
`npm install && npm run dev`, then walk the README flows against your Supabase project. Recommended next: Playwright end-to-end tests against a
STAGING Supabase project (never production) covering the 22 workflows in the brief.

Manual smoke test after deploy: customer signup -> merchant apply -> admin approve -> add zone -> merchant sets area + product + opens store ->
customer orders (COD) -> merchant accepts/prepares/ready -> rider accepts/picks up -> customer gives code -> delivered -> admin generates settlement.
