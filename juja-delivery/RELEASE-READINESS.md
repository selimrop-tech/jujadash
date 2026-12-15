# JujaDash release readiness

## Current candidate

- Preview branch: `redesign/homepage-premium`
- Preview: https://jujadash-git-redesign-homepage-premium-selimrop-tech.vercel.app
- Production is unchanged: `main` remains on the existing deployment.
- Automated validation on the candidate revision: 77 UI checks passed, 0 failed; Next.js production build passed.
- UI tests use a mocked Supabase client. A separate real staging-database SQL exercise verified merchant Express booking, tracking-reference creation, fee calculation and cancellation. The full authenticated end-to-end suite and live payment-provider transactions have not been run because service-role test credentials and provider secrets are not available in this release environment.
- The preview uses the isolated staging Supabase project. Do not promote this preview deployment directly to production.

## Included in this release candidate

- Premium customer homepage and responsive navigation.
- Merchant storefronts, product catalogue, cart, checkout, order history and tracking.
- Merchant application, dashboard, product/order management and merchant staff access.
- Merchant Express dispatch: quote and book; the delivery appears to every approved online rider in the pickup service area, and the first rider to claim it wins. Track the rider, share the handover code and view history.
- Open rider marketplace: ready merchant orders and customer/merchant parcel requests are visible to all eligible online riders in the relevant service area. Claims are serialized with database row locks and protected by unique active-assignment indexes; each rider can hold one active delivery at a time. Riders can release an accepted job before pickup, returning it to the shared pool for another rider.
- Revenue model: merchant orders calculate category/merchant commission on the product subtotal. Customers pay the configured delivery fee; the rider receives the configured zone/service share, and JujaDash retains the commission plus the delivery-fee margin. Parcel/Express requests earn the delivery-fee margin after rider pay.
- Customer parcel/boda courier requests, rider workspace, delivery OTP and admin dispatch controls.
- Ten active local-shopping categories: Restaurants & Food, Fresh Groceries, Supermarkets, Cooking Gas, Fast Food, Drinks & Juices, Bakery & Snacks, Dairy, Breakfast and Meals.
- Customer account profile and saved delivery addresses, including checkout prefill.
- Customer wishlist and public deals page.
- Admin discount-code management, category activation, parcel/boda pricing, delivery zones, finance and trust tools.
- SEO category landing pages and sitemap entries.
- Additive database migrations 015 through 020.

## Required before real production orders

The production database was inspected and currently has:
- No registered users and no administrator role.
- No approved riders or active merchants.
- No available products.
- No active delivery zones.
- No active parcel/boda pricing rules.

This is why a successful build is not the same as a live, order-ready marketplace.

1. Create and confirm the owner account after the production deployment is available.
2. Run `supabase/bootstrap_first_admin.sql` in the production SQL Editor after replacing the placeholder email. This grants the first account the super-admin role only if no admin exists.
3. Apply migrations 015, 016, 017, 018, 019 and 020 to the production database in that order before deploying code that uses them.
4. Sign in to the admin area, create the real Juja delivery zones and configure parcel/boda pricing. Do not activate a zone or rate until the actual coverage and fees are decided.
5. Onboard and approve real merchants, upload genuine product photos/prices, and approve riders with the required documents.
6. The current production payment-method setting is cash on delivery. The M-Pesa and Paystack Edge Functions exist, but their secrets must be verified before enabling them. M-Pesa expects `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`, `MPESA_SHORTCODE`, `MPESA_PASSKEY`, `MPESA_CALLBACK_SECRET`, `MPESA_ENV`, plus the Supabase URL, anon key and service-role key. Paystack expects `PAYSTACK_SECRET_KEY`, `SITE_URL`, plus the Supabase URL, anon key and service-role key. Configure callback/webhook URLs and complete a real low-value test transaction before changing `NEXT_PUBLIC_PAYMENT_METHODS`.
7. The notification Edge Function exists, but the production database does not currently have `pg_cron` or `pg_net` enabled, so there is no verified scheduled dispatcher. Configure and test the schedule and secrets (`NOTIFY_CRON_SECRET`, `RESEND_API_KEY`, `MAIL_FROM`, Africa's Talking credentials and VAPID keys) before promising automatic SMS/email/push notifications.

## Scope still not represented as a live service

- Passenger boda-boda ride-hailing is not the same as courier dispatch. This release supports parcel/boda courier jobs, not passenger rides. Passenger rides should be added only after a separate driver-licence, passenger-insurance and safety workflow is verified.
- The Laundry category exists in the database but is currently hidden from customer browsing. A dedicated laundry pickup/return booking, provider workflow and pricing flow are not yet implemented. Keep it hidden until that workflow is built and tested.
- A customer wallet and native Android/iOS apps are not part of this release. The website is a responsive installable PWA.
- The support-ticket workflow exists, but a staffed 24/7 phone/WhatsApp support channel and WhatsApp ordering are not configured; they need an official business contact and an operating support rota.
- Affiliate and paid-advertising programmes are not included.
- Liquor is not included. It requires a verified age gate and appropriate licensing before it can be offered.
- Live external payment and automated messaging are not certified by the current COD-only preview.

## Deployment safety

Merge the reviewed branch to `main` only after approval. Build the production deployment from `main` using the existing production Supabase environment variables. Do not use the preview deployment as the production deployment because its branch-scoped variables intentionally point to staging.
