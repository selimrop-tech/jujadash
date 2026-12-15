# JujaDash release readiness

## Current candidate

- Candidate branch: `redesign/homepage-premium`.
- Hosting target: Cloudflare Workers using the existing OpenNext adapter.
- Application root: `juja-delivery`.
- The previously shared Vercel preview is historical and does not include the latest footer commit. It is not the Cloudflare preview and must not be treated as the current release preview.
- The latest documented footer-only change is on the candidate branch. A Cloudflare preview still needs to be created and verified.
- Automated test results recorded in earlier release checks are not a substitute for a fresh build and staging end-to-end run of the exact candidate commit.
- The preview environment must use the isolated staging Supabase project. Do not deploy preview configuration to production.

## Included in this release candidate

- Premium customer homepage and responsive navigation.
- Merchant storefronts, product catalogue, cart, checkout, order history and tracking.
- Merchant application, dashboard, product/order management and merchant staff access.
- Merchant Express dispatch and open rider marketplace for eligible online riders.
- First-claim-wins rider assignment with database locking and one active job per rider.
- Rider release of an accepted job before pickup.
- Customer parcel/boda courier requests, rider workspace, delivery OTP and admin dispatch controls.
- Customer account profile and saved delivery addresses.
- Customer wishlist and public deals page.
- Admin discount-code management, category activation, parcel/boda pricing, delivery zones, finance and trust tools.
- SEO category landing pages and sitemap entries.
- Database release migrations 015 through 022 are present in the repository.

## Required before real production orders

The last production-readiness inspection recorded no registered users/admin, approved riders, active merchants, available products, active delivery zones or active parcel/boda pricing. Recheck the current production database before acting on this historical inspection.

1. Confirm the exact production Supabase project and take a backup.
2. Inspect migration history. The repository currently contains release migrations 015–022; confirm foundational migrations 001–014 are already present in the target database. Apply only missing migrations, in order, after review. Never blindly re-run migrations against production.
3. Create and confirm the owner account.
4. Review `supabase/bootstrap_first_admin.sql`, replace its placeholder email, and use it only if no administrator already exists.
5. Create real Juja delivery zones and configure parcel/boda pricing.
6. Onboard and approve real merchants, upload genuine product photos/prices, and approve riders with the required documents.
7. Keep customer payment methods COD-only until M-Pesa or Paystack has been separately configured and tested.
8. Verify actual cash collection, rider handover, merchant settlement and rider payout reconciliation with a controlled low-value order.
9. Configure and test the notification scheduler and provider secrets before promising automatic SMS/email/push.

## Payment and operational scope

- Initial launch payment mode is cash on delivery.
- M-Pesa and Paystack integrations require their credentials, callbacks/webhooks and real transaction tests.
- Merchant settlements, rider payouts and refunds are records in the platform; actual transfers are carried out separately and references recorded.
- Automated notification dispatch must be configured and tested before it is described as active.
- Passenger boda-boda ride-hailing is not included. The current service is courier/parcel dispatch.
- The Laundry category is hidden until a dedicated laundry pickup/return workflow and pricing are ready.
- A customer wallet and native Android/iOS apps are not part of this release; the website is a responsive installable PWA.
- A staffed 24/7 phone/WhatsApp support channel and WhatsApp ordering are not configured.

## Deployment safety

1. Complete and test the Cloudflare preview using staging Supabase.
2. Review the exact candidate commit and approve production release explicitly.
3. Configure the production Worker with production-only environment variables and secrets.
4. Apply only reviewed, missing database migrations after backup.
5. Do not treat a successful build as proof of production readiness.
6. Do not promote a preview configured for staging directly to production.
