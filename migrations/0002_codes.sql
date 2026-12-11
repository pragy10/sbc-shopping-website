-- Jewellery "codes" (e.g. LC, P, K): groups of products from the same supplier.
-- The only thing that differs between codes is the shipping charge.
CREATE TABLE code_groups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,              -- short label, e.g. LC
  name TEXT NOT NULL DEFAULT '',          -- optional display name, e.g. "LC Collection"
  shipping_charge INTEGER NOT NULL DEFAULT 0, -- rupees; 0 = free shipping
  admin_note TEXT NOT NULL DEFAULT '',    -- private notes for the seller (supplier contact etc.)
  public INTEGER NOT NULL DEFAULT 1,      -- 1 = shoppers can see and filter by this code
  sort_order INTEGER NOT NULL DEFAULT 0
);

ALTER TABLE products ADD COLUMN code_group_id INTEGER REFERENCES code_groups(id) ON DELETE SET NULL;
ALTER TABLE products ADD COLUMN supplier_ref TEXT NOT NULL DEFAULT ''; -- supplier's own item number (admin only)
CREATE INDEX idx_products_code_group ON products(code_group_id);
