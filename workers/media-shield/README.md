# Dreamerize Media Shield (Cloudflare R2 Edge Worker)

Serves private R2 audio tracks as XOR-masked `application/octet-stream` responses using short-lived HMAC tickets issued by the Express backend (`POST /api/media/ticket`).

## Setup

1. Disable public `r2.dev` / custom-domain public access on the `dreamerize-media` bucket.
2. Update `ALLOWED_ORIGINS` in `wrangler.jsonc` to your production frontend origin(s), comma-separated.
3. Generate a shared signing secret (at least 32 random characters) and store it in Cloudflare:

   ```bash
   cd workers/media-shield
   npx wrangler secret put MEDIA_SIGNING_SECRET
   ```

4. Deploy the Worker:

   ```bash
   npx wrangler deploy
   ```

5. Set the matching environment variables on your Express server:

   ```env
   MEDIA_SIGNING_SECRET=<same-secret-as-worker>
   MEDIA_WORKER_URL=https://dreamerize-media-shield.<your-subdomain>.workers.dev
   MUSIC_PROTECT_DIRECT=1
   ```
