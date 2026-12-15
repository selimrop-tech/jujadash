# JujaDash
Start with GO-LIVE.md. See also DEPLOYMENT.md, ENVIRONMENT.md, CHECKLIST.md and TESTING.md.

Next.js + Supabase. Backend: separate Supabase project (migrations 001–014 already applied).

## Run
    npm install
    npm run dev      # http://localhost:3000
`.env.local` already holds the PUBLIC URL + publishable key (safe for browsers). Never put the service-role key in this app.

## Make yourself the first admin
1. Sign up in the app. 2. In Supabase SQL editor run (replace the email):
    insert into public.user_roles (user_id, role)
    select id, 'super_admin' from auth.users where email = 'you@example.com';
3. Reload — an "Admin" link appears.

## Try the flow
Sign up (customer) -> /merchant/apply -> sign in as admin -> /admin -> Approve -> merchant appears on the homepage.

## Phase 2 flow (try it)
1. Admin: /admin/zones -> add a zone (e.g. Gate A, fee 100). Set commission % per category in Supabase (merchant_categories.default_commission_bps; 1000 = 10%).
2. Merchant: apply, admin approves, then /merchant/dashboard -> tick delivery areas, add products, click "Closed -> open".
3. Customer: open the merchant from the homepage, add items, choose area, place order (cash on delivery).
4. Merchant accepts/prepares/marks ready (live). Admin: /admin/orders -> out for delivery -> delivered. Customer sees status + delivery code at /orders.

## Phase 3 flow (delivery)
1. Rider: sign up -> /rider -> apply. Admin: /admin/riders -> approve.
2. Rider: /rider -> go online (allow location). Merchant marks an order Ready -> the nearest free online rider gets a 2-minute offer; decline/timeout offers it to the next rider. Admin can also assign manually in /admin/orders.
3. Rider accepts -> sees pickup + customer phone -> "Picked up" (only once Ready) -> enters the customer's 6-digit code to confirm delivery. Customer sees rider name and last location at /orders.
4. Rider fee = zone delivery fee x rider share % (set per zone in /admin/zones).

## Phase 4: payments, finance, trust
- M-Pesa (Daraja) uses 3 Edge Functions already deployed to your Supabase project: mpesa-stk-push, mpesa-callback, mpesa-status.
  They stay inactive (HTTP 501) until you add these secrets in Supabase > Edge Functions > Secrets:
  MPESA_CONSUMER_KEY, MPESA_CONSUMER_SECRET, MPESA_SHORTCODE, MPESA_PASSKEY, MPESA_CALLBACK_SECRET (any long random string), MPESA_ENV (sandbox | production; default sandbox).
  Sandbox test credentials come from https://developer.safaricom.co.ke . Callbacks are protected by the secret token in the callback URL, matched to a payment we created, amount-checked and idempotent.
- Admin: /admin (real metrics), /admin/finance (settlements, payouts, discount codes, CSV export), /admin/trust (refunds, disputes, fraud scan, tickets, audit log). Customers: refunds/reviews/disputes on /orders, help at /support.
- Refund and payout "processed/paid" are records; the actual money movement (M-Pesa B2C / bank) is done outside the app and the reference is stored.

## Phase 5: parcels, boda, search, uploads, SEO
- /admin/requests: set pricing for parcel and boda (customers cannot book until you do), assign riders, cancel. Customers book at /send (quote -> book -> rider offer -> delivery code -> tracking).
- Distance is a straight-line estimate between the two points; both must be inside an active delivery zone.
- Laundry shops get a pickup/delivery time picker; gas shops show a safety notice. Merchants upload logo, cover and product photos; merchants and riders upload documents that only they and admins can open.
- Search (home page) is typo-tolerant and respects the selected delivery area. /sitemap.xml and /robots.txt are generated; set NEXT_PUBLIC_SITE_URL to your real domain in production.

## Business model (commission-only)
- Merchants join, list products and use the dashboard for free. There are NO subscriptions, monthly fees or hidden merchant fees.
- Revenue = commission on delivered orders + delivery revenue. Commission is zeroed on cancelled/rejected orders and appears in no ledger, settlement or earnings figure unless the order is delivered.
- Commission precedence: active promotional rate > merchant-specific rate > category default (all in /admin/pricing and the merchant cards on /admin). Everything starts at 0% until you set it.
- Optional peak-hour delivery surcharges: /admin/pricing. "Sponsor 30 days" on merchants is a manual admin toggle with no billing attached; ignore it if you do not want sponsored placement.

## Phase 6 integrations (all inactive until you add secrets; Supabase > Edge Functions > Secrets)
- Card payments (Paystack, KES): PAYSTACK_SECRET_KEY, SITE_URL. Set the Paystack webhook URL to https://<project>.supabase.co/functions/v1/card-webhook. Webhooks are HMAC-verified and re-verified with Paystack before payment is recorded.
- Email (Resend): RESEND_API_KEY, MAIL_FROM. SMS (Africa's Talking): AT_USERNAME, AT_API_KEY, AT_ENV (sandbox|production). Both send unsent notifications via function notify-dispatch; set NOTIFY_CRON_SECRET and call it every minute (Supabase scheduled job) with header x-cron-secret.

## Notes
- If email confirmation is on (Auth settings), confirm the email before signing in; turn it off for local testing.
- Not built yet: browser push notifications, a native map with turn-by-turn routing, automated M-Pesa/bank payouts (settlements, payouts and refunds are recorded with a reference after you pay manually).
