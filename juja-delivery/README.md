# JujaDash

Start with **CLOUDFLARE-DEPLOYMENT.md** for hosting setup. Then use **ENVIRONMENT.md** for environment variables and secrets, **GO-LIVE.md** for the production checklist, and **TESTING.md** for test coverage and limitations.

JujaDash is a Next.js + Supabase application. The application root is `juja-delivery/`. The current Cloudflare target is **Workers using the existing OpenNext adapter**.

## Run locally

```bash
cd juja-delivery
npm ci
npm run dev
```

Open http://localhost:3000. Use staging Supabase credentials for development and testing. Keep `.env.local` out of GitHub. Never put the Supabase service-role key in browser code or a `NEXT_PUBLIC_*` variable.

## Preview on Cloudflare

See `CLOUDFLARE-DEPLOYMENT.md`. The first Cloudflare preview must use the reviewed `redesign/homepage-premium` branch and an isolated staging Supabase project. Do not use preview credentials for production.

## Initial payment mode

The launch configuration is COD-only (`NEXT_PUBLIC_PAYMENT_METHODS=cod`). M-Pesa and card payments require separate provider configuration and transaction testing. Merchant settlements and rider payouts are recorded in the admin Finance area; actual transfers are made separately and their references are recorded.

## Important launch distinction

A successful build or deployment does not mean the marketplace is ready for real orders. Complete `GO-LIVE.md`, including production database checks, merchant/rider onboarding, service-area pricing and a full controlled COD order, before public launch.
