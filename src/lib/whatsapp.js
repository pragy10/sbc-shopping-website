import { rupees as inr, addPrices } from './format.js'

// Builds wa.me links with a message already typed for the shopper.
// WhatsApp links can't attach images, so we include the product link: WhatsApp turns it
// into a preview card with the product photo, so the seller sees exactly which piece it is.

export const SHOP_NAME = 'Sai Beads Corner'
export const DEFAULT_NUMBER = '917305559891'

export function waLink(number, text) {
  return `https://wa.me/${number || DEFAULT_NUMBER}?text=${encodeURIComponent(text)}`
}


export function productMessage(product, url) {
  const g = product.group
  const lines = [`Hi ${SHOP_NAME}! I'd like to order this piece:`, '', `*${product.name}*`, `Price: ${inr(product.price)}${product.discount_label ? ` (${product.discount_label}, was ${inr(product.was_price)})` : ''}`]
  if (g) {
    lines.push(`Shipping${g.code ? ` (${g.code})` : ''}: ${g.shipping_charge === 0 ? 'Free' : inr(g.shipping_charge)}`)
    lines.push(`Total: ${inr(addPrices(product.price, g.shipping_charge))}`)
  }
  lines.push(`Item no: ${product.code}${g?.code ? ` · Code ${g.code}` : ''}`, '', url, '', `I've read the shipping & returns policy.`)
  return lines.join('\n')
}

export const generalMessage = `Hi ${SHOP_NAME}! I have a question about your jewellery.`
