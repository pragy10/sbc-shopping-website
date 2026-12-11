-- Categories shown on the shop (Necklaces, Earrings, ...)
CREATE TABLE categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- Products. status: 'active' (visible), 'hidden' (admin only), 'soldout' (visible, cannot order)
CREATE TABLE products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  price INTEGER NOT NULL,            -- rupees
  compare_price INTEGER,             -- optional "was" price
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  description TEXT NOT NULL DEFAULT '',
  material TEXT NOT NULL DEFAULT '',
  care TEXT NOT NULL DEFAULT '',
  delivery_days TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','hidden','soldout')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX idx_products_listing ON products(status, sort_order);
CREATE INDEX idx_products_category ON products(category_id);

-- Photos for each product, stored in R2. key = full photo, thumb_key = small photo for grids/previews.
CREATE TABLE product_images (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  thumb_key TEXT NOT NULL,
  width INTEGER,
  height INTEGER,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_images_product ON product_images(product_id, sort_order);

-- Failed admin logins, for simple brute-force protection.
CREATE TABLE login_attempts (
  ip TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX idx_login_attempts ON login_attempts(ip, at);

-- Simple key/value settings (e.g. next product code).
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

INSERT INTO categories (slug, name, sort_order) VALUES
  ('necklaces', 'Necklaces', 1),
  ('earrings', 'Earrings', 2),
  ('bangles', 'Bangles', 3),
  ('rings', 'Rings', 4),
  ('sets', 'Sets', 5);

INSERT INTO settings (key, value) VALUES ('next_code', '1');
