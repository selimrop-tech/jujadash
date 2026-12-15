# JujaDash deployment entry point

The active hosting target for this project is **Cloudflare Workers using the existing OpenNext adapter**.

Use these documents in order:

1. `CLOUDFLARE-DEPLOYMENT.md` — connect GitHub, configure Workers Builds, preview, deploy, domain and rollback.
2. `ENVIRONMENT.md` — Cloudflare build/runtime variables and Supabase Edge Function secrets.
3. `GO-LIVE.md` — staging, production database, controlled real-order and public-launch gates.
4. `TESTING.md` — what the existing automated tests prove and what still needs a real staging run.

Do not follow older Vercel-specific instructions for this release. Do not deploy the preview branch against production Supabase. The initial payment configuration is COD-only.

**Important:** the current project has not been certified for unrestricted real production orders. A successful Worker deployment is not the same as a completed operational launch.
