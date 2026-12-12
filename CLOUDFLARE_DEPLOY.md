# Deploying Mononote on Cloudflare

Mononote supports **both** Cloudflare Workers (with Static Assets) and Cloudflare Pages (with Pages Functions).

## Option 1: Cloudflare Workers (`wrangler.worker.toml`)
1. Build and deploy:
   ```bash
   npm run deploy:worker
   ```
   *(If connecting GitHub via Cloudflare Workers Dashboard, set Build command to `npm run build` and Deploy command to `npx wrangler deploy -c wrangler.worker.toml`.)*
2. Set your secrets (`GEMINI_API_KEY` and `GITHUB_TOKEN` for Galaxy Nodes sync):
   ```bash
   npx wrangler secret put GEMINI_API_KEY -c wrangler.worker.toml
   npx wrangler secret put GITHUB_TOKEN -c wrangler.worker.toml
   ```

## Option 2: Cloudflare Pages (`wrangler.pages.toml` + `functions/`)
### Via CLI:
1. Build and deploy:
   ```bash
   npm run deploy:pages
   ```
2. Set your secrets (`GEMINI_API_KEY` and `GITHUB_TOKEN`):
   ```bash
   npx wrangler pages secret put GEMINI_API_KEY --project-name=mononote
   npx wrangler pages secret put GITHUB_TOKEN --project-name=mononote
   ```

### Via GitHub Dashboard (Cloudflare Pages):
- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Environment variables (Secrets):** Add `GEMINI_API_KEY` and `GITHUB_TOKEN` (Fine-grained token with Contents read/write access on `proxzero/galaxy-subdomain`)
- Cloudflare Pages automatically detects and deploys `/functions/api/**`.

## Troubleshooting Error 1101
- Never set `server.ts` (Express) as the Cloudflare Worker entry point; always use `wrangler.worker.toml` (`cloudflare/worker.ts`) for Workers or `dist` + `functions/` for Pages.
- Ensure `npm run build` runs before deploying so `./dist` exists for the `ASSETS` binding.
- Ensure `GEMINI_API_KEY` is configured in Cloudflare Secrets / Environment Variables.

## Required Firebase Step (Both Options)
Add your deployed `*.workers.dev`, `*.pages.dev`, or custom domain to:
**Firebase Console → Authentication → Settings → Authorized domains**
so Google Sign-In works on your live Cloudflare URL.
