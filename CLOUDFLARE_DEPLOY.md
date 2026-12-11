# Deploying Mononote on Cloudflare

Mononote supports **both** Cloudflare Workers (with Static Assets) and Cloudflare Pages (with Pages Functions).

## Option 1: Cloudflare Workers (`wrangler.worker.toml`)
1. Build and deploy:
   ```bash
   npm run deploy:worker
   ```
2. Set your Gemini API key secret:
   ```bash
   npx wrangler secret put GEMINI_API_KEY -c wrangler.worker.toml
   ```

## Option 2: Cloudflare Pages (`wrangler.pages.toml` + `functions/`)
### Via CLI:
1. Build and deploy:
   ```bash
   npm run deploy:pages
   ```
2. Set your Gemini API key secret:
   ```bash
   npx wrangler pages secret put GEMINI_API_KEY --project-name=mononote
   ```

### Via GitHub Dashboard (Cloudflare Pages):
- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Environment variables (Secrets):** Add `GEMINI_API_KEY`
- Cloudflare Pages automatically detects and deploys `/functions/api/**`.

## Required Firebase Step (Both Options)
Add your deployed `*.workers.dev`, `*.pages.dev`, or custom domain to:
**Firebase Console → Authentication → Settings → Authorized domains**
so Google Sign-In works on your live Cloudflare URL.
