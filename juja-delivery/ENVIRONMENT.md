# JujaDash — Cloudflare and Supabase environment settings

This document is the environment-variable checklist for the Cloudflare Workers deployment. Keep values specific to each environment. Never commit real secrets to GitHub or paste them into public documentation.

## 1. Cloudflare Worker: required for initial COD launch

Set these in Cloudflare Workers **Build variables and secrets** and in the Worker runtime settings. The build needs the public Next.js variables; the deployed Worker also needs them at runtime.

| Name | Type | Preview value | Production value |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Variable | Staging Supabase URL | Production Supabase URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Variable | Staging publishable/anon key | Production publishable/anon key |
| `NEXT_PUBLIC_SITE_URL` | Variable | Cloudflare preview URL | Final HTTPS domain |
| `NEXT_PUBLIC_PAYMENT_METHODS` | Variable | `cod` | `cod` |

The Supabase URL and key must come from the same Supabase project. Never use a production key with the staging URL or vice versa.

## 2. Secrets that must never be public

- Supabase service-role key.
- Safaricom Daraja consumer secret and passkey.
- Paystack secret key.
- Resend API key.
- Africa's Talking API key.
- VAPID private key.
- Notification cron secret.
- Any callback signing or verification secret.

Do not name any secret `NEXT_PUBLIC_...`. Do not put secrets in source files, screenshots, GitHub issues, or this document.

## 3. Supabase Edge Function secrets — optional integrations

These values belong in **Supabase Dashboard → Edge Functions → Secrets**, not in the public website variables. Add them only when enabling the corresponding integration.

| Integration | Secret names |
|---|---|
| M-Pesa Daraja | `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`, `MPESA_SHORTCODE`, `MPESA_PASSKEY`, `MPESA_CALLBACK_SECRET`, `MPESA_ENV` |
| Paystack cards | `PAYSTACK_SECRET_KEY`, `SITE_URL` |
| Email | `RESEND_API_KEY`, `MAIL_FROM` |
| SMS | `AT_USERNAME`, `AT_API_KEY`, `AT_ENV` |
| Web push | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` |
| Notification scheduler | `NOTIFY_CRON_SECRET` |

Supabase automatically supplies its project URL and service-role credentials to Edge Functions. Do not copy those values into the browser app.

### M-Pesa

- Start with Daraja sandbox credentials.
- Configure and test the STK push and callback URL.
- Verify callback authenticity, amount matching and duplicate-callback handling.
- Change to production credentials only after sandbox tests pass and the business shortcode is approved.
- Do not enable `mpesa` in `NEXT_PUBLIC_PAYMENT_METHODS` until the full flow has passed.

### Paystack

- Configure the webhook URL shown in the project documentation:
  `https://<SUPABASE_PROJECT_REF>.supabase.co/functions/v1/card-webhook`
- Verify the webhook and server-side payment verification with test transactions before enabling `card`.

### Notifications

- Verify sender/domain credentials for email and SMS.
- Configure the scheduler to invoke the notification dispatcher with the required `x-cron-secret` header.
- Test delivery and retry behavior before claiming notifications are automatic.

## 4. Local development

Use a local `.env.local` file for Next.js development. Use staging Supabase credentials only. The repository's `.gitignore` excludes `.env.*`; keep real values local and never force-add them.

Example names only (replace values locally; do not commit this file):

```dotenv
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_PAYMENT_METHODS=cod
```

## 5. Initial launch rule

The first release is COD-only. Keep `NEXT_PUBLIC_PAYMENT_METHODS=cod` in both the build environment and Worker runtime until online payment methods have been configured and tested independently. A setting in Cloudflare does not create provider credentials or complete payment integration by itself.
