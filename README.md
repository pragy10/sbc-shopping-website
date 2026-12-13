# Sai Beads Corner

Jewellery catalog for Sai Beads Corner. Shoppers browse, open a piece and tap
**Order on WhatsApp**, which opens a chat with the seller (+91 73055 59891) with the
product name, price, code and link already typed. There's no cart or checkout:
everything is made to order.

**Stack:** React + Vite + Tailwind CSS, hosted on Cloudflare Pages.
The API runs on Cloudflare Pages Functions, products are stored in Cloudflare D1, and photos are stored in Cloudflare Workers KV (no card needed; R2 can be switched on later).
All of it fits in Cloudflare's free plan.

## What's inside

| Path | What it is |
| --- | --- |
| `src/shop/` | Shopper site: Home, Shop (category, price filter, sort), Product, How to order, 404, floating WhatsApp button |
| `src/admin/` | Seller's admin app at `/admin`, built phone-first |
| `functions/api/` | API: public catalog and product endpoints, plus admin endpoints that need a login |
| `functions/product/[slug].js` | Adds the product photo, title and price to the page `<head>` so WhatsApp shows a preview card |
| `functions/img/` | Serves photos (KV or R2) with long-lived edge caching |
| `migrations/` | D1 database schema and the starting categories |
| `public/admin.webmanifest`, `public/admin-sw.js` | Lets the admin be installed as an app, and adds Android "Share → SB Admin" |
| `scripts/make-icons.py` | Regenerates the app icons and social preview image |

## Admin features

- **Login:** a password, then she stays logged in on her phone for 90 days. Failed attempts are rate-limited.
- **Change password:** the ⚙ on the Products screen opens Settings. The new password is stored as a salted hash in the database,
  and every other phone is logged out. Forgot it? Run
  `npx wrangler d1 execute sai-beads-db --remote --command "DELETE FROM settings WHERE key='admin_password'"`
  (use `--local` when testing) and the `ADMIN_PASSWORD` secret works again.
- **Delete a product** from the ⋯ menu on the product list, or at the bottom of its edit screen. Its photos are deleted too.
- **Add a product:** tap **+**, then **Add photos** and pick several at once from the gallery. Only **name** and **price** are required.
  Category, description, material, care and delivery time are optional. The last-used material, care and delivery text are filled in automatically next time.
- Photos are **compressed on the phone** before upload (max 1600px; a 4 MB photo becomes about 250 KB), and a 600px thumbnail is made at the same time.
- **Android share target:** once the admin is installed on her home screen, she can select photos in the Gallery/Photos app
  (WhatsApp saves them to the "WhatsApp Images" album), tap **Share → SB Admin**, and Coded photos opens with those photos already loaded.
  iPhone doesn't support share targets, so on iPhone she uses **Add photos**.
- **Coded photos (batch):** tap **+ → Coded photos** and pick many supplier photos at once. Each photo becomes a hidden draft.
  A free vision model (Llama 3.2 11B Vision on Cloudflare Workers AI) copies the text printed on the photo, and the code's
  price rule (set on the **Codes** tab: drop first/last digits, multiply) works out the price, with a step-by-step breakdown.
  Prices are never rounded, so ₹878.50 stays ₹878.50. In **Review drafts** she approves each one (or "Approve all Ready"),
  taps **Fix** to edit by hand, or deletes it. Photos with no code, or read when the free limit is used up, need the price typed in.
- **Free AI meter:** the Products screen shows today's use of the free 10,000 neurons a day (about 10 per photo, so roughly 900 photos a day).
  It resets at 00:00 UTC (5:30 AM in India). The count covers this site's photo reads; Cloudflare's dashboard is the final word.
- **Review drafts:** tick the drafts that look right (or "Select Ready") and publish them together; fix the rest by hand.
- **Nothing is lost on reload:** picked photos are saved on the phone (IndexedDB) before upload. After a reload, crash or lost
  connection, unfinished photos carry on by themselves, and half-filled product forms come back. Uploads and drafts use a
  per-photo id, so retries never create duplicates.
- **Discounts:** each product can have ₹ off or % off (blank by default). Shoppers see the new price, the old one crossed out, and the label.
- **Customer reviews:** the Reviews tab in the admin adds shop-wide reviews (name, city, stars, text, optional photo).
  They show on the /reviews page and the newest three on the home page.
- **Videos (optional, needs Backblaze B2, see DEPLOY.md step 7):** add up to 3 videos (50 MB each) on the product form or on a
  draft card. In **Coded photos** she can pick photos and videos together: each video is paired with the photo saved just before it
  (WhatsApp saves a product's photo and video one after the other) and attached once that photo's draft exists. She checks the pairs
  on Review and removes a wrong one with ×. Shoppers see videos as extra slides (▶) in the product gallery.
- **Codes and price rules:** stored in the database (`code_groups` table) and edited on the admin **Codes** tab. The starting rules come from
  `migrations/0003_coded_batch.sql` and `migrations/0006_more_codes.sql`; the maths is in `functions/_lib/pricing.js`
  (test it with `npm run test:pricing`). For a new code, type the rule in plain words on the Codes tab and tap
  **✨ Fill in the boxes**: a free Llama 3.3 text model (`functions/_lib/rule-words.js`) fills in the rule, and she checks the worked examples before saving. Current rules: PC ×2 · LC drop first 2 and last 2, ×10 · DP drop first and last · SSG after "10" ·
  O ×3.5 · ANI ×2 · Labella: the number after "NO" (not "D NO") ×4.5 · SBR after "10" · RC ×4 · AK after "10" · RS ×10.
- **Edit, hide, mark sold out, delete**, **drag to reorder** the shop, and **add or rename categories**.
- Product codes are given automatically (SBC-001, SBC-002, …). Renaming a product never breaks links that were already shared, because links are matched by their code.

## Run it locally

```bash
npm install
cp .dev.vars.example .dev.vars          # local admin password: change-me-local
npm run db:migrate:local                # creates the local D1 database
npm run preview                         # builds, then serves site + API at http://localhost:8788
```

For hot reload while editing the UI, run `npx wrangler pages dev dist --port 8788` in one terminal
and `npm run dev` in another. Vite forwards `/api` and `/img` to wrangler.

Deploying is covered in [DEPLOY.md](DEPLOY.md).
