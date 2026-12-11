// Rupees as calculated, never rounded: 1810 → ₹1,810 and 878.5 → ₹878.50
export const rupees = (n) => {
  const v = Math.round(Number(n || 0) * 100) / 100
  const whole = Number.isInteger(v)
  return `₹${v.toLocaleString('en-IN', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 })}`
}

// Adds prices without float noise (878.5 + 100.1 = 978.6, not 978.5999…)
export const addPrices = (a, b) => Math.round((Number(a || 0) + Number(b || 0)) * 100) / 100

// Shipping text for a product's code, or null when the product has no code.
export const shippingLabel = (group) =>
  !group ? null : group.shipping_charge === 0 ? 'Free shipping' : `Shipping ${rupees(group.shipping_charge)}`
