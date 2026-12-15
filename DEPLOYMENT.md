# Deployment guide — Cloudflare Workers

## 1. Hosting target

Deploy this Next.js 15 App Router application to **Cloudflare Workers** using the OpenNext Cloudflare adapter. Do not use Cloudflare Pages for this full-stack app.

- Build adapter: `@opennextjs/cloudflare`
- Worker config: `wrangler.jsonc`
- Node.js: 22.19.0 or newer
- Preview branch: `release/jujadash-2026-12-14`
- Keep the GitHub pull request in draft until preview and staging end-to-end tests pass.

## 2. Preview environment first

Create a Cloudflare Worker from the GitHub repository `selimrop-tech/jujadash`, using branch `release/jujadash-2026-12-14`.

Build command: `npm run build:cloudflare`

Deploy command: `npx opennextjs-cloudflare deploy`

Set the build/runtime Node.js version to 22.19.0 or newer.

Configure these Worker variables for the **staging** Supabase project only:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_SITE_URL` (the Cloudflare preview URL after the first deployment)
- `NEXT_PUBLIC_PAYMENT_METHODS=cod`

Do not place Supabase service-role keys, M-Pesa secrets, card-provider secrets, or private VAPID keys in any `NEXT_PUBLIC_*` variable. Payment-provider secrets remain in Supabase Edge Function secrets. Start with COD only.

## 3. Supabase Auth

In the staging Supabase project, set the Site URL to the Cloudflare preview URL and add the exact preview URL plus required auth callback paths to the allowed redirect URLs. Verify signup, login, logout, password reset, and session persistence.

## 4. Required staging acceptance test

Before production:
1. Customer signup/login.
2. Customer places a COD order.
3. Merchant receives and accepts the order.
4. Rider is assigned and sees the delivery.
5. Rider marks pickup and completion.
6. Customer can see the correct order status.
7. Admin can see the order and financial records.
8. Confirm no test data was written to production.

## 5. Production cutover

Only after staging passes and the owner approves:
- Set production Supabase URL and publishable/anon key as Worker variables.
- Set production `NEXT_PUBLIC_SITE_URL` and Supabase Auth Site URL/redirect allowlist to the production domain.
- Keep `NEXT_PUBLIC_PAYMENT_METHODS=cod` until M-Pesa/card credentials and provider callbacks have been separately verified.
- Do not merge the release PR or switch production traffic without explicit owner approval.

## 6. Supabase backend status

Production Supabase project `vvgtvtgnhgpiymnbpqxx` has migrations 001–014, the merchant commercial-settings migration, and the 15 Dec 2026 release security-hardening migration applied. Six deployed Edge Function sources and configuration are tracked under `supabase/functions/` and `supabase/config.toml`.

Original SQL files 001–014 were not included in the supplied archive; see `supabase/README.md` for the migration-history limitation and safe schema-baseline recovery steps.

## 7. Launch configuration after acceptance

- Configure Juja zones, coordinates, radii, delivery fees and rider shares in `/admin/zones`.
- Set category commissions and pricing in `/admin/pricing`.
- Set parcel and boda pricing in `/admin/requests`.
- Configure launch merchant promotions in `/admin`.
- Keep COD as the initial payment method. Do not enable live online payments until separately tested.
- Schedule `notify-dispatch` every minute using the configured `x-cron-secret` in Supabase.
