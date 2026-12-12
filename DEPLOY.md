# Deploy to Cloudflare (free plan)

You need a free Cloudflare account and Node 22 or newer. No payment card is needed. Run everything from this folder.

## 1. Log in and create the database and photo storage

```bash
npm install
npx wrangler login

npx wrangler d1 create sai-beads-db
#  → copy the "database_id" it prints into wrangler.toml (replace the placeholder)

npx wrangler kv namespace create PHOTOS
#  → copy the "id" it prints into the [[kv_namespaces]] block in wrangler.toml
```

Photos are stored in Workers KV, which needs no payment card. The free plan holds 1 GB
(about 3,000+ products with one photo each) and allows about 500 new photos a day.
If the shop outgrows that, switch on R2 later (it needs a card on the account, but stays free under 10 GB)
and un-comment the `[[r2_buckets]]` block in wrangler.toml.

## 2. Create the tables

```bash
npm run db:migrate:remote
```

This creates the tables and the starting categories: Necklaces, Earrings, Bangles, Rings and Sets.

## 3. Create the Pages project and set the admin secrets

```bash
npx wrangler pages project create sai-beads-corner --production-branch main

# The seller's admin password (pick a strong one and give it to her):
npx wrangler pages secret put ADMIN_PASSWORD --project-name sai-beads-corner

# A random key that signs login cookies. Generate one with: openssl rand -hex 32
npx wrangler pages secret put SESSION_SECRET --project-name sai-beads-corner
```

## 4. Deploy

```bash
npm run deploy
```

Wrangler prints the live address, for example `https://sai-beads-corner.pages.dev`.
Run `npm run deploy` again after any change.

## 5. Custom domain (optional, about ₹800–1,200 a year)

Buy a domain (Cloudflare Registrar sells them at cost), then go to **Workers & Pages → sai-beads-corner → Custom domains → Set up a domain**.

## 6. Set up the seller's phone (Android)

1. Open `https://<your-site>/admin` in **Chrome** and log in.
2. Chrome menu (⋮) → **Add to Home screen → Install**. An "SB Admin" icon appears on her home screen.
3. Open it once from the icon. After that, photos can be sent straight to it:
   Gallery/Photos → select pictures → **Share → SB Admin**.

On iPhone, open `/admin` in Safari → Share → **Add to Home Screen**, then use **Add photos** inside the app.

## 7. Product videos (Backblaze B2, free 10 GB)

Videos are optional. Until these steps are done, the admin simply shows "Video upload turns on once Backblaze B2 storage is connected".

1. Sign up at backblaze.com (B2 Cloud Storage).
2. **Buckets → Create a Bucket**: give it a unique name (e.g. `sai-beads-videos`), set it to **Private**. Leave encryption and object lock off.
   The bucket page shows an **Endpoint** like `s3.us-east-005.backblazeb2.com`.
3. **Application Keys → Add a New Application Key**: allow access to that one bucket only, type **Read and Write**.
   Copy the **keyID** and **applicationKey** straight away (the key is shown only once).
   Don't use the Master Application Key; it doesn't work with this kind of access.
4. In `wrangler.toml`, fill in the two public settings and commit them:
   ```toml
   B2_BUCKET = "sai-beads-videos"
   B2_ENDPOINT = "s3.us-east-005.backblazeb2.com"
   ```
5. In Cloudflare: **Workers & Pages → sai-beads-corner → Settings → Variables and Secrets → Add**, type **Secret**:
   - `B2_APPLICATION_KEY_ID` = the keyID
   - `B2_APPLICATION_KEY` = the applicationKey
   Then redeploy (push to GitHub, or **Deployments → Retry deployment**) so the site picks them up.
6. For testing on your laptop, put the same two lines in `.dev.vars` (wrangler reads `.env` only when there is no `.dev.vars`).
7. Create the video table: `npm run db:migrate:local` and `npm run db:migrate:remote`.

Limits: up to 50 MB and 3 videos per product (WhatsApp-sized videos are usually 2–15 MB). Videos go through the site to B2,
so the keys never reach the phone. Downloads from B2 to Cloudflare are free; B2's free plan also includes 2,500 download
calls a day, plenty for a small shop.

## Changing things later

- **WhatsApp number:** `WHATSAPP_NUMBER` in `wrangler.toml` (international format, no `+`), plus `DEFAULT_NUMBER` in `src/lib/whatsapp.js`.
- **Colours and fonts:** the `@theme` block in `src/index.css`.
- **Change the admin password:** in the admin, tap ⚙ → Change password.
- **Log out every device:** change `SESSION_SECRET`.

## What it costs

| Service | Free allowance | This site |
| --- | --- | --- |
| Pages (site) | Unlimited visits and bandwidth | ✓ |
| Functions (API) | 100,000 requests/day | Thousands of visitors a day |
| D1 (products) | 5 GB, 5M reads/day | Tens of thousands of products |
| KV (photos) | 1 GB, 1,000 writes and 100,000 reads a day | About 3,000+ photos; about 500 uploads a day. Photos are cached at the edge |
| Backblaze B2 (videos) | 10 GB, 2,500 download calls a day | About 1,000 short videos |

**Total: ₹0 a month**, plus a domain if you want one.
