# Development checklist

## Built and database-tested (rolled-back synthetic tests, about 135 checks)
- [x] Auth, profiles, roles (separate table), audit log, RLS on every table
- [x] Merchant onboarding + admin approval, documents, free to join, no subscriptions
- [x] Products, stock, atomic checkout (server-side prices, fees, commission, discounts), order lifecycle with valid transitions
- [x] Rider onboarding + approval, dispatch (nearest free rider, 120 s offers, decline/timeout reassign, manual assign), live location, delivery-code proof of delivery
- [x] Parcel + boda: quotes from admin pricing, service-area check, booking, tracking, cancellation
- [x] Payments: M-Pesa (callback + reconciliation), card (HMAC-verified webhook), COD; idempotent, amount-verified
- [x] Ledger (balanced, delivered orders only), merchant settlements, rider payouts, refunds, disputes, support tickets, reviews
- [x] Commission-only model: category/merchant/promo rates; zero commission on cancelled/rejected orders
- [x] Fraud scan, account suspension, audit logs, rate limits, discount codes, peak-hour surcharge
- [x] Search (typo tolerant, area filter, price filter), popular searches, SEO (sitemap, robots, metadata, JSON-LD), PWA manifest
- [x] Notifications: in-app realtime, browser alerts while open, web push when closed (VAPID), email (Resend) + SMS (Africa's Talking) via scheduler
- [x] Cash-on-delivery reconciliation: riders see cash owed, admin records handovers (audited, cannot exceed owed)
- [x] Rider location map preview for customers; navigation links for riders
- [x] 58-check headless-browser UI smoke suite (mock backend), mutation-checked
- [x] Launch default is cash-on-delivery only (NEXT_PUBLIC_PAYMENT_METHODS); admin pages gated for non-admins
- [x] 22 Playwright end-to-end tests written (NOT yet run) with a production-refusal guard

## Needs your accounts / decisions (integration code exists, inactive until configured)
- [ ] Safaricom Daraja credentials (sandbox -> production)
- [ ] Paystack account (cards)
- [ ] Resend and/or Africa's Talking account
- [ ] Domain + Vercel deployment
- [ ] VAPID key pair for push (`npx web-push generate-vapid-keys`)

## Not built (be aware)
- [ ] In-app turn-by-turn routing (riders open Google Maps; customers see an OpenStreetMap position preview)
- [ ] Automated bank/M-Pesa payouts and refunds (recorded with a reference after manual payment)
- [ ] Run the 22 e2e tests against a staging Supabase project (needs a staging project: free project or Pro-plan branch); web push and edge functions have not run against live providers
- [ ] `npm run build` and first real run of the site have not been executed by me
