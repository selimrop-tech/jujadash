# Deployment guide

1. **Backend.** Supabase project `vvgtvtgnhgpiymnbpqxx` has migrations 001-014, the merchant commercial-settings migration, and the 15 Dec 2026 release security-hardening migration applied. The six deployed Edge Function sources and configuration are now tracked under `supabase/functions/` and `supabase/config.toml`.
   (mpesa-stk-push, mpesa-callback, mpesa-status, card-checkout, card-webhook, notify-dispatch). Original SQL files 001-014 were not included in the supplied archive; see `supabase/README.md` for the migration-history limitation and safe schema-baseline recovery steps.
2. **Website.** Push this folder to GitHub, import it in Vercel (framework: Next.js). Add the three variables from ENVIRONMENT.md.
3. **Auth settings (Supabase > Authentication).** Site URL = your domain; add `http://localhost:3000` as a redirect URL for dev.
   Turn on "Leaked password protection". Keep email confirmation ON in production.
4. **First admin.** Sign up in the app, then in the SQL editor:
   `insert into public.user_roles (user_id, role) select id, 'super_admin' from auth.users where email = 'you@example.com';`
5. **Launch configuration (as admin).**
   - /admin/zones: add Juja, Gate A, etc. with coordinates, radius, delivery fee and rider share %.
   - /admin/pricing: set category commission % (all start at 0%). Optional peak-hour surcharges.
   - /admin/requests: set parcel and boda pricing (customers cannot book until set).
   - Give launch merchants a promotional commission (e.g. 0% for 90 days) from the merchant card in /admin.
6. **Payments.** Add secrets (ENVIRONMENT.md). M-Pesa: sandbox end-to-end first, then switch MPESA_ENV=production with your live shortcode.
7. **Notifications.** Schedule `notify-dispatch` every minute (Supabase > Integrations > Cron, or any scheduler) with header `x-cron-secret`.
8. **Before real money.** Use a separate Supabase project for staging; never run tests against production data. Enable daily backups (Supabase Pro) once you have real orders.
9. **Cash on delivery.** Riders collect cash. /admin/finance > "Rider cash to collect" shows what each rider owes; record each handover (amount + M-Pesa/bank reference) there. Rider payouts (their fee share) are paid separately from Settlements & payouts.
10. **Push.** Generate keys with `npx web-push generate-vapid-keys`; set NEXT_PUBLIC_VAPID_PUBLIC_KEY in Vercel and VAPID_* secrets in Supabase. Push needs https.
11. **Tests.** `npm run test:ui` before each deploy. Migrations now run 001-014.
