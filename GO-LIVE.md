# Go-live guide (about 60-90 minutes)

The backend is already live on Supabase. What remains is hosting the website and configuring your business.
Launch default is **cash on delivery only**; M-Pesa and cards are switched on later, one at a time.

## A. Put the website online
1. Install Node.js 20+, then in this folder: `npm install` and `npm run dev` -> open http://localhost:3000. Fix/report any build error now.
2. `npm run build` must succeed (it is the real production build; I could not run it).
3. Push the folder to a private GitHub repo (`.env.local` is git-ignored). Import it in Vercel. Add the variables from `.env.example`
   (`NEXT_PUBLIC_SITE_URL` = your domain). Deploy, then attach your domain.
4. Supabase > Authentication > URL configuration: set Site URL to your domain. Turn ON "Leaked password protection" and keep "Confirm email" ON.

## B. Make yourself admin (once)
Sign up on the live site, then in Supabase > SQL editor:
`insert into public.user_roles (user_id, role) select id, 'super_admin' from auth.users where email = 'YOUR-EMAIL';`

## C. Configure the business (/admin)
1. **Delivery zones** (/admin/zones): stand at each area (Juja, Gate A, Gate B...) and press "Use my location"; set radius, delivery fee, rider share %.
2. **Commission** (/admin/pricing): set the default % per category (all start at 0%). Merchants are free to join; only delivered orders earn commission.
3. **Parcel & boda pricing** (/admin/requests): base fee, per-km, minimum, rider share. Customers cannot book until this is set.
4. **Launch promotion**: on each merchant card press "Promo rate" (for example 0% for 90 days).

## D. Onboard first people
- Merchants: `/merchant/apply` (you approve at /admin). They then tick their delivery areas, add products, upload photos, and open the store.
- Riders: `/rider` (approve at /admin/riders, check their documents).
- Place a real cash-on-delivery test order yourself and walk it through (README flow) before announcing.

## E. Turn on extras when ready (each is optional)
| Feature | What you need | Then |
|---|---|---|
| M-Pesa | Safaricom Daraja account + credentials | add MPESA_* secrets, set `NEXT_PUBLIC_PAYMENT_METHODS=cod,mpesa`, redeploy |
| Cards | Paystack account | add PAYSTACK_SECRET_KEY + webhook URL, set `...=cod,mpesa,card` |
| Email/SMS | Resend and/or Africa's Talking | add secrets, schedule `notify-dispatch` every minute |
| Push when closed | VAPID keys (`npx web-push generate-vapid-keys`) | add VAPID_* secrets + `NEXT_PUBLIC_VAPID_PUBLIC_KEY` |
Details and secret names: ENVIRONMENT.md. Test each with SANDBOX credentials first.

## F. Daily operations
- /admin/orders for live orders; /admin/trust for refunds, disputes, fraud alerts and support tickets.
- /admin/finance: record rider cash handovers, generate settlements and payouts, mark them paid with a reference after you pay.
- Back up: enable Supabase backups (Pro plan) before real volume.

## G. Before you announce
- Run `npm run test:ui` (should pass). When you have a staging project, run `npm run test:e2e` (see tests/e2e/README.md).
- Confirm no secret keys are in the repo or Vercel `NEXT_PUBLIC_*` variables.
