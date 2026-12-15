# JujaDash — production go-live checklist

Use this checklist only after the Cloudflare preview has been reviewed. It is deliberately conservative: publishing the website and opening the marketplace for real orders are separate decisions.

## Stage 1 — safe preview

- [ ] Cloudflare account access confirmed.
- [ ] GitHub repository connected: `selimrop-tech/jujadash`.
- [ ] Worker application root set to `juja-delivery`.
- [ ] Existing OpenNext adapter retained; no automatic framework migration accepted.
- [ ] Preview built from `redesign/homepage-premium`.
- [ ] Preview Worker uses staging Supabase URL and publishable key.
- [ ] `NEXT_PUBLIC_SITE_URL` points to the preview URL.
- [ ] `NEXT_PUBLIC_PAYMENT_METHODS=cod`.
- [ ] Build completes successfully.
- [ ] UI smoke tests pass.
- [ ] Real staging sign-in, checkout, merchant, rider and admin workflows tested.
- [ ] Playwright end-to-end suite run against staging (not production).
- [ ] No secrets or `.env.local` files committed to GitHub.

## Stage 2 — production backend preparation

- [ ] Confirm the exact production Supabase project reference.
- [ ] Take a database backup before schema changes.
- [ ] Inspect migration history. Confirm base migrations 001–014 are already present.
- [ ] Review migrations 015–022 and apply only those that are missing, in order.
- [ ] Confirm RLS policies and required Edge Functions exist.
- [ ] Create the owner account and confirm its email.
- [ ] Grant the first super-admin role only if no administrator already exists; use the reviewed `supabase/bootstrap_first_admin.sql` procedure.
- [ ] Configure Supabase Auth Site URL and redirect URLs for the final domain.
- [ ] Configure real delivery zones and test service-area boundaries.
- [ ] Configure delivery pricing and rider shares.
- [ ] Configure parcel/boda pricing if that service will be offered at launch.
- [ ] Approve real merchants and riders and verify their details/documents.
- [ ] Add genuine merchant products, photos and prices.

## Stage 3 — Cloudflare production Worker

- [ ] Production Worker configured separately from the preview environment.
- [ ] Production build variables use production Supabase URL and matching publishable key.
- [ ] Runtime variables use the same production project.
- [ ] `NEXT_PUBLIC_SITE_URL` is the final HTTPS domain.
- [ ] `NEXT_PUBLIC_PAYMENT_METHODS=cod`.
- [ ] No Supabase service-role key or provider secret is exposed as a public variable.
- [ ] Deploy production Worker only after review approval.
- [ ] Attach the custom domain and verify DNS/HTTPS.
- [ ] Test sign-in redirects, customer pages, merchant pages, rider pages and admin access on the production domain.

## Stage 4 — controlled real-world test

- [ ] Use a real low-value COD order with an approved merchant.
- [ ] Merchant receives and prepares the order.
- [ ] Eligible rider claims the order.
- [ ] Rider pickup and delivery confirmation work.
- [ ] Customer order status updates correctly.
- [ ] Rider collects the correct COD amount.
- [ ] Admin records the rider's cash handover.
- [ ] Admin generates merchant settlement and rider payout records.
- [ ] Actual merchant/rider payments are made separately and references recorded.
- [ ] Order, ledger, settlement and cash records reconcile.

## Stage 5 — public launch decision

Do not announce the marketplace as operational until Stages 1–4 pass and someone is available to handle customer support, merchant issues, rider dispatch and cash reconciliation.

### Keep disabled at first

- M-Pesa and card payments until provider credentials, callbacks/webhooks and real test transactions pass.
- Automated email/SMS/push promises until provider secrets and scheduling are configured and verified.
- Passenger boda rides; this release supports courier/parcel dispatch, not passenger transport.
- Laundry pickup/return service until its dedicated workflow and pricing are implemented and tested.

## Rollback

If the Worker deployment fails, use Cloudflare's Worker Deployments history to restore the last known-good version. Do not automatically reverse Supabase migrations; database rollback needs a separate compatibility and backup review.

## Release status reminder

A successful Cloudflare build only proves that the application was packaged and deployed. It does not prove production Supabase setup, live payments, merchant/rider onboarding, service zones, real delivery operations or financial reconciliation.
