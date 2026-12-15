# JujaDash Supabase backend

Project ref: `vvgtvtgnhgpiymnbpqxx`.

## Edge Functions

The six deployed Edge Function entrypoints have been recovered from the active Supabase project into `functions/`. No function secrets or service-role keys are stored in this repository.

JWT verification settings are recorded in `config.toml`. Callback and scheduled-dispatch endpoints perform their own secret/signature checks in code.

## Database migration history

The live database reports these applied migration records:

- 20261210145234 — 001_identity_roles_audit
- 20261210145303 — 002_zones_categories_merchants
- 20261210145327 — 003_riders_storage_admin_actions
- 20261210213706 — 004_explicit_table_grants
- 20261210213727 — 005_merchants_owner_select_fix
- 20261210214440 — 006_products_orders_checkout
- 20261210214918 — 007_delivery_dispatch
- 20261210215428 — 008_finance_trust_notifications
- 20261211064327 — 009_parcels_boda_schedule_search
- 20261211064731 — 010_surge_plans_card_search_notify
- 20261211113512 — 011_commission_only_model
- 20261211113524 — 012_earnings_only_when_delivered
- 20261211114157 — 013_rate_limits_indexes_hardening
- 20261211214730 — 014_cod_cash_and_push
- 20261214153329 — admin_merchant_commercial_settings_release
- 20261215055246 — release_security_hardening_20261215

The Supabase migration-history API returns version/name records, not the original SQL text. The original SQL files for 001–014 were not present in the uploaded application archive or this repository, so this repository does **not** fabricate them. The deployed merchant commercial-settings migration (015) has been reconstructed from the live function definitions and grants; the release security-hardening migration is checked in under its exact applied version. The current database TypeScript definitions are captured in `database.types.ts`.

Before treating this repository as the sole reproducible infrastructure source, use the Supabase CLI against a controlled copy to pull a schema baseline and reconcile it with this migration history. Never reset or re-seed the production database to reconstruct old migrations.

## Release hardening migration

`migrations/20261215055246_release_security_hardening_20261215.sql` narrows dangerous table privileges, limits self-service UPDATE columns, and restricts global redispatch to administrators or approved online riders. It was tested on the isolated staging project before any production application.

## Deployment safety

- Do not commit `.env.local`, service-role keys, payment credentials, webhook secrets, or VAPID private keys.
- Apply migrations to staging first.
- Production Edge Function deployment replaces live code immediately; review and test each function before deploying.
