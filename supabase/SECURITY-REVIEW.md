# JujaDash production security review

Reviewed against production Supabase project `vvgtvtgnhgpiymnbpqxx` on 15 December 2026.

## Verified controls

- The 15 public `admin_*` SECURITY DEFINER functions all contain an explicit `private.is_admin()` authorization check.
- All six public `rider_*` SECURITY DEFINER functions scope their data/actions using `auth.uid()` and rider assignment ownership.
- `expire_and_redispatch()` now rejects anonymous users and signed-in users who are neither administrators nor approved online riders.
- Direct authenticated UPDATE privileges on commercial settings in `public.merchants` are revoked. The admin UI calls `admin_update_merchant_commercial_settings`, whose private SECURITY DEFINER implementation checks `private.is_admin()`.
- Authenticated self-service UPDATE permissions are limited to the allowlisted profile, merchant, rider, and product columns. RLS policies still control the affected rows.
- `TRUNCATE`, `REFERENCES`, `TRIGGER`, and `MAINTAIN` table privileges were revoked from `anon`, `authenticated`, and `service_role` across public tables, with matching default-privilege restrictions.
- Anonymous execution of the commercial-settings RPC is revoked.

## Intentional public SECURITY DEFINER functions

The Supabase linter still reports two anonymous-executable SECURITY DEFINER functions:

- `current_delivery_fee(p_zone)`: returns the active zone's public delivery fee.
- `popular_searches()`: returns only the top eight aggregated search terms from the last 30 days; the home page uses it for public search suggestions.

These are intentionally public read-only outputs. Reconsider them if the product changes what search terms can contain or if fee visibility should become private.

## Remaining advisor notices

- `public.search_log` has RLS enabled with no client policies. This is intentional: clients cannot read raw search logs; authenticated search events are written through `log_search`, and the public widget reads only the aggregate function above.
- Supabase continues to report authenticated SECURITY DEFINER warnings because the linter identifies executable functions, not whether each body has an authorization check. Admin and rider groups were checked as noted above; other order, customer, merchant, and payment functions should remain subject to regression tests when changed.
- Performance advisors report multiple permissive RLS policies and unused indexes. No index or policy changes were made as part of this release because those are performance observations, not a reason to risk changing live authorization behavior.

## Scope

This review did not change customer, order, payment, merchant, rider, or finance records. The release hardening migration changes database privileges and the dispatch authorization guard only. The deployed Edge Functions were copied into GitHub for source control but were not redeployed.
