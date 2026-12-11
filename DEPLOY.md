# Deploy to Cloudflare (free plan)

You need a free Cloudflare account and Node 20 or newer. Run everything from this folder.

## 1. Log in and create the database and photo storage

```bash
npm install
npx wrangler login

npx wrangler d1 create sai-beads-db
#  → copy the "database_id" it prints into wrangler.toml (replace the 0000… placeholder)

npx wrangler r2 bucket create sai-beads-images
```

> R2 must be switched on once in the Cloudflare dashboard (**R2 → Purchase R2 / Get started**).
> Cloudflare asks for a card to do that, but usage under 10 GB storage is free, and this site will stay well under that.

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
- **Change the admin password:** run `wrangler pages secret put ADMIN_PASSWORD …` again, then redeploy.
- **Log out every device:** change `SESSION_SECRET`.

## What it costs

| Service | Free allowance | This site |
| --- | --- | --- |
| Pages (site) | Unlimited visits and bandwidth | ✓ |
| Functions (API) | 100,000 requests/day | Thousands of visitors a day |
| D1 (products) | 5 GB, 5M reads/day | Tens of thousands of products |
| R2 (photos) | 10 GB, 10M reads/month | About 30,000+ compressed photos. Photos are also cached at the edge |

**Total: ₹0 a month**, plus a domain if you want one.
