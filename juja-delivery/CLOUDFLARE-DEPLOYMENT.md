# JujaDash — Cloudflare Workers deployment guide

**Application:** `juja-delivery/`  
**Repository:** `selimrop-tech/jujadash`  
**Current deployment adapter:** Next.js 15 + `@opennextjs/cloudflare` + Wrangler  
**Target:** Cloudflare Workers (not a static Cloudflare Pages export)

## Important: preserve the existing deployment adapter

This repository is already configured for OpenNext. Keep the existing `open-next.config.ts`, `wrangler.jsonc`, and `cf:*` scripts for this deployment. Do not run `wrangler setup`, `wrangler deploy` auto-detection, `cf init`, or a framework migration as part of this release; those may change the adapter or project configuration.

Cloudflare currently recommends vinext for new Next.js projects, while documenting OpenNext as an option for maintaining an existing OpenNext project. Reconsider migration only as a separate, tested engineering task—not during this deployment.

## 1. What you need

- Access to the Cloudflare account that will own the JujaDash Worker.
- Access to the GitHub repository.
- Access to the correct Supabase project for the environment being deployed.
- The production domain and permission to edit its DNS.
- Node.js 22 or newer for local builds.
- A separate staging Supabase project for preview/testing. Never use production customer data for test orders.

## 2. Confirm the project files

The application lives in `juja-delivery/`, not the repository root.

The repository already contains:
- `wrangler.jsonc` — Worker name, entry point, compatibility settings and static assets binding.
- `open-next.config.ts` — OpenNext Cloudflare adapter configuration.
- `package.json` — `cf:build`, `cf:preview`, `cf:deploy` and `cf:typegen` scripts.
- `.gitignore` — excludes local environment files, build output and Wrangler state.

Do not upload `.env.local`, `.dev.vars`, service-role keys, provider credentials, or other secrets to GitHub.

## 3. Connect GitHub to Cloudflare Workers Builds

In the Cloudflare dashboard:

1. Open **Workers & Pages** and choose to create a Worker using **Workers Builds / Connect to Git**.
2. Connect GitHub and select `selimrop-tech/jujadash`.
3. Set the application root directory to `juja-delivery`.
4. Select the reviewed branch `redesign/homepage-premium` for the first preview. Do not connect the production branch for the first test.
5. Use the existing OpenNext build and deploy commands:
   - Build command: `npx @opennextjs/cloudflare build`
   - Deploy command: `npx @opennextjs/cloudflare deploy`
6. Use the Node.js version supported by the project dependencies (Node 22 or newer).
7. Configure the build variables and secrets in Cloudflare before the first build (Section 4).

If Cloudflare offers to automatically convert or reconfigure the project, do not accept changes that replace OpenNext or rewrite the Wrangler configuration. Stop and review the proposed changes first.

## 4. Environment variables

For the first preview, use the **staging Supabase project**. Set the public variables in Cloudflare's **Build variables and secrets** so Next.js can include them during the build, and in the Worker runtime environment so server-side requests can use them at runtime.

Required launch values:

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Staging Supabase project URL for preview; production URL only for production |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Matching project's publishable/anon key |
| `NEXT_PUBLIC_SITE_URL` | Preview URL for preview; final HTTPS domain for production |
| `NEXT_PUBLIC_PAYMENT_METHODS` | `cod` for the initial launch |

Never put a Supabase service-role key in a `NEXT_PUBLIC_*` variable or in browser code. The website does not need a service-role key as a public setting.

Provider credentials for M-Pesa, Paystack, Resend, Africa's Talking and web push are not required for the initial COD-only launch. Their secrets belong in the relevant Supabase Edge Function secret settings, not in public Worker variables. See `ENVIRONMENT.md`.

**Environment separation:** preview Worker = staging Supabase; production Worker = production Supabase. Do not copy staging values into production or production secrets into preview.

## 5. Build and test before publishing

Run these commands from the `juja-delivery/` folder on a clean copy of the selected branch:

```bash
npm ci
npm run test:ui
npm run cf:preview
```

The OpenNext preview command builds the Worker and runs it in a local Workers-compatible environment. Test at least:

- Homepage, navigation and responsive layout.
- Customer sign-up/sign-in and account access.
- Merchant application and admin approval.
- Merchant storefront, product listing, cart and checkout.
- Customer order history and tracking.
- Merchant order preparation and ready-for-pickup flow.
- Rider application, approval, online/offline status and job claiming.
- Rider pickup and delivery-code completion.
- Parcel booking and tracking.
- Admin orders, delivery zones, pricing and Finance pages.
- COD collection, rider cash handover and settlement calculations.

The UI smoke suite uses a mocked Supabase client; it is not proof that the live database, authentication, RLS or payment providers work. Run the Playwright end-to-end suite against staging only, following `tests/e2e/README.md`. Do not point tests at production.

## 6. Preview deployment

Allow Cloudflare Workers Builds to build and deploy the selected preview branch. Open the preview URL Cloudflare provides.

Confirm the preview is connected to staging Supabase and that the Worker build completed successfully. Test the workflows above. A successful build alone does not mean the marketplace is ready to accept orders.

## 7. Production release gates

Do not deploy the production environment until all of these have been checked:

1. Confirm the exact production Supabase project reference and take a backup.
2. Inspect Supabase migration history. This repository contains release migrations 015–022; the earlier base migrations 001–014 are not included in this repository's current migration folder and must already exist in the target database. Confirm each migration's state before applying anything. Apply missing migrations in numeric order only after reviewing them. Never blindly re-run SQL against production.
3. Create and confirm the owner account. Review `supabase/bootstrap_first_admin.sql`, replace the placeholder email, and use it only if no administrator already exists.
4. Create and verify delivery zones, delivery fees, rider shares and parcel/boda pricing.
5. Approve real merchants and riders; add real products, photos and prices.
6. Verify Supabase Auth Site URL and allowed redirect URLs for the final domain.
7. Keep `NEXT_PUBLIC_PAYMENT_METHODS=cod` until M-Pesa or card payments have separately passed provider sandbox and live low-value transaction tests.
8. Complete at least one end-to-end COD order on the production environment with the owner/operator present, then reconcile the rider's cash and the merchant/rider amounts before inviting the public.

The current release-readiness notes say production has no approved merchants/riders, products, active zones or parcel pricing, and that live payment-provider transactions and the authenticated end-to-end suite have not been verified. Treat production as **not yet order-ready** until those gates are completed.

## 8. Attach the production domain

Only after the production Worker has the correct production environment variables and has passed the release gates:

1. Open the Worker in Cloudflare.
2. Add the intended custom domain under the Worker’s domain/route settings.
3. Follow Cloudflare's DNS instructions. Do not delete or replace unrelated DNS records.
4. Set `NEXT_PUBLIC_SITE_URL` to the final HTTPS URL and redeploy if it was different during the build.
5. In Supabase Authentication URL configuration, set the production Site URL and add only the required production redirect URLs.
6. Test the domain over HTTPS, sign-in redirects, checkout and order tracking.

## 9. Rollback

If a production release causes an outage:

1. Open the JujaDash Worker in Cloudflare.
2. Open its **Deployments** history.
3. Select the last known-good deployment and use Cloudflare's rollback action.
4. Confirm the domain responds and the application can read the intended Supabase project.
5. Do not reverse database migrations automatically. A code rollback does not undo database changes; assess database compatibility separately.

## 10. Launch limitations to communicate honestly

- Initial payment method is cash on delivery.
- Merchant settlements and rider payouts are calculated/recorded in the admin Finance area; actual M-Pesa/bank transfers are made separately and their references are recorded. They are not automatic payouts.
- M-Pesa and Paystack must remain disabled until their credentials, callbacks/webhooks and real transaction tests are complete.
- Automated notifications must not be promised until their provider secrets and scheduler are configured and tested.
- Parcel/boda courier dispatch is not passenger ride-hailing.
- A dedicated laundry pickup/return workflow is not included in this release candidate.

## Official references

- [Cloudflare: OpenNext adapter for Workers](https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/)
- [OpenNext: Cloudflare deployment](https://opennext.js.org/cloudflare/howtos/dev-deploy)
- [OpenNext: environment variables](https://opennext.js.org/cloudflare/howtos/env-vars)
