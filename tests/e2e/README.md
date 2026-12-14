# End-to-end tests (22 workflows)

**Status: WRITTEN, NOT YET RUN.** The tests were authored without access to a running copy of the site. Expect to fix a selector or two
on the first run. Do not treat them as passed until you have seen them pass.

## Safety
- They create users, orders, payments and more. Run them ONLY against a disposable STAGING Supabase project.
- `helpers.cjs` refuses to run if the Supabase URL is the production project, and requires `E2E_CONFIRM_STAGING=yes`.
- They never contact Safaricom: M-Pesa results are simulated with the service role (the same database function the real callback calls).
  No real payments are made; use sandbox credentials only if you set `E2E_MPESA_CONFIGURED=yes`.

## One-time staging setup
1. Create a new Supabase project (e.g. `juja-delivery-staging`).
2. Copy the schema: with the Supabase CLI: `supabase link --project-ref <PRODUCTION_REF>` then `supabase db pull`, then
   `supabase link --project-ref <STAGING_REF>` and `supabase db push`. (Reading production with `db pull` changes nothing.)
3. Deploy the edge functions to staging: `supabase functions download <name>` from production, then `supabase functions deploy <name> --project-ref <STAGING_REF>` (6 functions).
4. Staging > Authentication: turn OFF "Confirm email" so test users can sign in.
5. Point the site at staging: set `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` to the STAGING values in `.env.local`, then `npm run dev`.

## Run
    npm install
    npx playwright install chromium
    export E2E_BASE_URL=http://localhost:3000
    export E2E_SUPABASE_URL=https://<STAGING_REF>.supabase.co
    export E2E_ANON_KEY=<staging anon/publishable key>
    export E2E_SERVICE_ROLE_KEY=<staging service-role key>      # test setup only; never commit or share
    export E2E_CONFIRM_STAGING=yes
    npm run test:e2e

Report: `playwright-report/index.html`. Tests run in order and share state, so fix the first failure first.
Staging data is disposable; delete or recreate the staging project when finished.

## What each test checks
01 registration · 02 login · 03 merchant application · 04 admin approval · 05 product creation · 06 price edit · 07 availability toggle ·
08 checkout (server-side totals) · 09 M-Pesa path (unpaid order blocked, wrong amount flagged, duplicate callback ignored) ·
10 order acceptance · 11 rider dispatch · 12 rider acceptance + fee · 13 tracking + privacy · 14 delivery code (wrong then right) ·
15 completion + balanced ledger · 16 commission · 17 settlement · 18 rider earnings + cash owed · 19 refund request ·
20 dispute resolution · 21 access control · 22 mobile layout.
