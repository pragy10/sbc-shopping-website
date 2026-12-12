-- Discounts on products: blank by default. 'amount' = ₹ off, 'percent' = % off.
ALTER TABLE products ADD COLUMN discount_type TEXT;   -- NULL | 'amount' | 'percent'
ALTER TABLE products ADD COLUMN discount_value REAL;  -- e.g. 150 or 10

-- Lets the phone safely retry creating an AI draft without making duplicates.
ALTER TABLE products ADD COLUMN client_ref TEXT;
CREATE UNIQUE INDEX idx_products_client_ref ON products(client_ref) WHERE client_ref IS NOT NULL;

-- Customer reviews: a shop-wide section, not tied to products. Added by the seller in the admin.
CREATE TABLE reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  place TEXT NOT NULL DEFAULT '',
  rating INTEGER NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
  text TEXT NOT NULL,
  photo_key TEXT,          -- optional photo (e.g. customer wearing the piece or a WhatsApp screenshot)
  thumb_key TEXT,
  visible INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX idx_reviews_visible ON reviews(visible, sort_order);
