# JujaDash release readiness

Updated: 15 December 2026

## Verified
- Release branch: `release/jujadash-2026-12-14`
- Pull request: [#1](https://github.com/selimrop-tech/jujadash/pull/1), still draft; `main` has not been changed.
- Production Supabase project is active.
- Production security migration `20261215055246_release_security_hardening_20261215` applied successfully.
- Verified in production: authenticated users cannot update merchant commercial fields directly; permitted self-service fields remain updateable; anon/authenticated cannot TRUNCATE public tables; only authenticated can invoke the commercial-settings RPC; dispatch function includes the approved-online-rider/admin check.
- Same security migration was applied to staging first and its resulting permissions were inspected.
- Six currently deployed Edge Function sources recovered into this repository; live functions were not redeployed.
- Generated production database types are included.
- Production app dependency versions are pinned, with an audit step in CI.

## Outstanding
- Latest CI run must pass dependency audit, Next.js production build, and browser UI smoke suite.
- Original SQL source for migration history 001–014 was not included in the supplied project archive. Do not invent or backfill fake historical SQL; use a controlled schema pull/baseline before treating Git as the sole database reconstruction source.
- Real staging customer → merchant → rider COD journey has not yet been executed end to end.
- Vercel project is not yet connected/configured; production URL, preview URL, build settings, and environment variables are unverified.
- Supabase Auth Site URL/redirects, first admin account, merchant coverage, zones, COD operations, and backup plan must be confirmed before public launch.
- M-Pesa, card, SMS, email and push are optional and must remain disabled unless their provider credentials and callbacks are verified. Default payment mode remains COD.

## Release rule
Do not merge this draft PR or announce JujaDash publicly until the outstanding release gates are completed. Production security hardening is already applied independently; no payment or order data was modified by that migration.
