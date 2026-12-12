-- Product videos. Not read by the AI; just stored and played on the product page.
CREATE TABLE product_videos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  mime TEXT NOT NULL DEFAULT 'video/mp4',
  size INTEGER,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_product_videos_product ON product_videos(product_id, sort_order);
