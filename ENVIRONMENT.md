# Environment variables and secrets

## Website (Next.js) — `.env.local` / Vercel project settings
| Name | Public? | Purpose |
|---|---|---|
| NEXT_PUBLIC_SUPABASE_URL | yes | Supabase project URL |
| NEXT_PUBLIC_SUPABASE_ANON_KEY | yes | Publishable (anon) key. Safe for browsers; all protection is database RLS |
| NEXT_PUBLIC_SITE_URL | yes | Your real domain (sitemap/robots), e.g. https://jujadash.co.ke |
| NEXT_PUBLIC_VAPID_PUBLIC_KEY | yes | Web-push public key (optional). Generate a pair with `npx web-push generate-vapid-keys` |

NEVER put the service-role key in the website or in any `NEXT_PUBLIC_*` variable.

## Supabase Edge Function secrets (Dashboard > Edge Functions > Secrets)
Supabase injects SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY automatically.

| Secret | Function | Notes |
|---|---|---|
| MPESA_CONSUMER_KEY, MPESA_CONSUMER_SECRET, MPESA_SHORTCODE, MPESA_PASSKEY | mpesa-stk-push, mpesa-status | From developer.safaricom.co.ke (sandbox first) |
| MPESA_CALLBACK_SECRET | mpesa-stk-push, mpesa-callback | Any long random string; embedded in the callback URL |
| MPESA_ENV | mpesa-* | `sandbox` (default) or `production` |
| PAYSTACK_SECRET_KEY, SITE_URL | card-checkout, card-webhook | Paystack dashboard; webhook URL: https://<project>.supabase.co/functions/v1/card-webhook |
| RESEND_API_KEY, MAIL_FROM | notify-dispatch | Email sending (verified sender domain) |
| AT_USERNAME, AT_API_KEY, AT_ENV | notify-dispatch | Africa's Talking SMS (`sandbox` or `production`) |
| VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT | notify-dispatch | Web push when the site is closed. Public key must equal NEXT_PUBLIC_VAPID_PUBLIC_KEY; subject like `mailto:you@yourdomain.com`. Keep the private key secret |
| NOTIFY_CRON_SECRET | notify-dispatch | Random string; the scheduler sends it as header `x-cron-secret` |

Functions respond HTTP 501 ("not configured") until their secrets exist. Nothing pretends to be live.
