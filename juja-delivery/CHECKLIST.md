# JujaDash — development and release checklist

## Implemented in the current codebase
- [x] Customer, merchant, rider and admin application areas.
- [x] Merchant onboarding, admin approval, catalogue and order management.
- [x] Customer cart, checkout, order history and tracking.
- [x] Rider onboarding, approval, dispatch, job claiming and delivery-code proof.
- [x] Parcel/boda courier requests, pricing configuration and tracking.
- [x] COD workflow and payment integration code for M-Pesa and Paystack.
- [x] Finance ledger, merchant settlements, rider payouts and COD cash handover records.
- [x] Discount codes, commission configuration, trust/support tools and SEO.
- [x] Cloudflare Workers deployment configuration using OpenNext.
- [x] UI smoke tests and Playwright end-to-end test suite are present in the repository.

## Still needs accounts, configuration or real-world verification
- [ ] Cloudflare Workers preview deployed and tested against staging Supabase.
- [ ] Cloudflare production Worker configured with production-only environment variables.
- [ ] Production domain and HTTPS configured.
- [ ] Production Supabase migration history checked; confirm base migrations 001–014 and review/apply missing release migrations 015–022 in order.
- [ ] Production admin account and role verified.
- [ ] Real delivery zones, delivery pricing and parcel/boda pricing configured.
- [ ] Real merchants and riders onboarded and approved.
- [ ] Real products, photos and prices loaded.
- [ ] Authenticated end-to-end tests run against staging (never production).
- [ ] Controlled COD order, delivery, cash handover and settlement reconciliation completed.
- [ ] Safaricom Daraja sandbox and then live transaction testing completed before enabling M-Pesa.
- [ ] Paystack test and live webhook verification completed before enabling cards.
- [ ] Email/SMS providers and notification scheduler configured and tested before promising automated notifications.

## Launch limitations
- Automated bank/M-Pesa merchant and rider payouts are not included; Finance records are updated after manual transfers.
- Automated refunds are not the same as an actual money transfer.
- Passenger boda ride-hailing is not included; courier/parcel dispatch is separate.
- Dedicated laundry pickup/return booking is not ready for launch.
- Do not announce that live M-Pesa, cards, SMS, email or push are active until their complete provider flows have been tested.

## Test interpretation
UI smoke tests use a mocked Supabase client and do not prove live authentication, RLS, network behavior or provider integrations. The Playwright suite must be run against a dedicated staging Supabase project. See `TESTING.md` and `tests/e2e/README.md`.
