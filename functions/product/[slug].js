import { inr } from '../_lib/pricing.js'
import { loadPublicProduct } from '../api/products/[slug].js'

// Product pages are normal React pages, but WhatsApp, Instagram and Google read the HTML
// before any JavaScript runs. This adds the product's title, description and photo to the
// page <head>, so a shared product link shows a preview with the jewellery photo.
export async function onRequestGet({ request, env, params }) {
  const url = new URL(request.url)
  const page = await env.ASSETS.fetch(new URL('/', url))
  let product = null
  try {
    product = await loadPublicProduct(env, params.slug)
  } catch {
    // If the database is unreachable, still serve the page; the app shows its own error.
  }
  if (!product) return page

  const site = env.SITE_NAME || 'Sai Beads Corner'
  const title = `${product.name} | ${site}`
  const price = `${inr(product.price)}${product.discount_label ? ` (${product.discount_label})` : ''}`
  const desc = `${price} · Made to order · ${product.description || product.material || site}`
    .replace(/\s+/g, ' ')
    .slice(0, 200)
  const image = product.images[0] ? new URL(product.images[0].thumb, url).href : null
  const canonical = new URL(`/product/${product.slug}`, url).href
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

  const tags = [
    `<meta name="description" content="${esc(desc)}">`,
    `<link rel="canonical" href="${esc(canonical)}">`,
    `<meta property="og:type" content="product">`,
    `<meta property="og:site_name" content="${esc(site)}">`,
    `<meta property="og:title" content="${esc(product.name)} · ${esc(price)}">`,
    `<meta property="og:description" content="${esc(desc)}">`,
    `<meta property="og:url" content="${esc(canonical)}">`,
    image && `<meta property="og:image" content="${esc(image)}">`,
    image && `<meta property="og:image:type" content="image/jpeg">`,
    `<meta name="twitter:card" content="summary_large_image">`,
  ]
    .filter(Boolean)
    .join('')

  const res = new HTMLRewriter()
    .on('title', { element: (el) => el.setInnerContent(title) })
    .on('meta[name="description"], meta[property^="og:"]', { element: (el) => el.remove() })
    .on('head', { element: (el) => el.append(tags, { html: true }) })
    .transform(page)
  const out = new Response(res.body, res)
  out.headers.set('cache-control', 'public, max-age=60')
  return out
}
