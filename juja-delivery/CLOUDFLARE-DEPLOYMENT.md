# JujaDash — Cloudflare Workers deployment

This is a full-stack Next.js application (server-rendered routes, merchant dashboards, checkout and tracking). Deploy it to **Cloudflare Workers using OpenNext**, not as a static Cloudflare Pages export.

## 1. Connect the repository

Use the GitHub repository `selimrop-tech/jujadash`. The application root directory is `juja-delivery`. Use the reviewed branch `redesign/homepage-premium` for the first preview. Do not deploy the Vercel preview environment as production.

## 2. Build and preview locally

Use Node.js 22 or newer.

```bash
cd juja-delivery
npm install
npm run cf:preview
```

This builds the OpenNext Worker and starts a local Workers-runtime preview. Check sign-in, merchant storefronts, cart/checkout, order tracking, merchant delivery booking, parcel booking, rider actions and admin access against a staging Supabase project before production.

## 3. Configure Cloudflare Worker variables

In the Worker settings, add these runtime variables for the intended environment:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_SITE_URL`
- `NEXT_PUBLIC_PAYMENT_METHODS=cod`

Use the intended Supabase project values. The preview branch currently targets the isolated staging project. Do not copy its staging URL/key into production.

Keep payment-provider credentials, service-role keys and notification secrets out of browser-visible `NEXT_PUBLIC_*` variables. Configure private secrets only when the matching integration is ready and tested. The first release candidate is cash-on-delivery only.

## 4. Database and first-admin production gate

Before accepting real orders on production:

1. Confirm the production Supabase project and take a backup.
2. Apply migrations 015, 016, 017, 018, 019, 020, 021 and 022 in order.
3. Create and confirm the owner account.
4. Review `supabase/bootstrap_first_admin.sql`, replace its placeholder email, and run it once only if production has no existing administrator.
5. Create real delivery zones and pricing, approve actual merchants and riders, and add genuine product photos and prices.
6. Test a complete low-risk order and delivery workflow before public launch.

Do not run staging migrations or staging data against production.

## 5. Build and deploy

After the Worker has the correct environment variables and the staging preview passes:

```bash
npm run cf:build
npm run cf:deploy
```

The deploy command publishes a Cloudflare Worker. Attach the intended custom domain in Cloudflare only after checking the preview and confirming the production Supabase configuration.

## Release scope limitations

The current candidate does not yet provide passenger boda ride-hailing or a dedicated laundry pickup/return booking workflow. Parcel/boda courier dispatch is not passenger transport. M-Pesa/Paystack and automated notifications are not certified for production in the COD-only candidate. See `RELEASE-READINESS.md` for the full operational checklist.
