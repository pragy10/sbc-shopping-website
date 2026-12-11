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

**Total: ₹0 a month**, plus a domain if you want one.
