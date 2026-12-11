-- Coded batch upload: price rules on each code, review drafts, and AI usage tracking.

-- Price rule for a code: take the digits after the code, drop some from the start/end,
-- then multiply. price_multiplier NULL = no rule (price typed by hand, e.g. RS).
ALTER TABLE code_groups ADD COLUMN price_multiplier REAL;
ALTER TABLE code_groups ADD COLUMN price_drop_first INTEGER NOT NULL DEFAULT 0;
ALTER TABLE code_groups ADD COLUMN price_drop_last INTEGER NOT NULL DEFAULT 0;
ALTER TABLE code_groups ADD COLUMN price_digits INTEGER; -- expected digit count (warning if different)

-- Drafts waiting for the seller's review. Prices may have paise (e.g. 878.5); no rounding.
ALTER TABLE products ADD COLUMN review_status TEXT;      -- 'pending' while waiting for review
ALTER TABLE products ADD COLUMN ai_text TEXT;            -- text the AI read from the photo
ALTER TABLE products ADD COLUMN price_breakdown TEXT;    -- JSON: how the price was worked out
CREATE INDEX idx_products_review ON products(review_status);

-- Daily Workers AI usage (estimated neurons), shown in the admin.
CREATE TABLE ai_usage (
  day TEXT PRIMARY KEY,          -- UTC date, matches Cloudflare's daily reset
  calls INTEGER NOT NULL DEFAULT 0,
  neurons REAL NOT NULL DEFAULT 0
);

-- Codes from codes.md. Existing codes with the same name keep their shipping charge.
INSERT OR IGNORE INTO code_groups (code, name, shipping_charge, sort_order) VALUES
  ('RS', 'RS (no code)', 100, 1),
  ('PC', '', 100, 2),
  ('LC', '', 100, 3),
  ('DP', '', 100, 4),
  ('SSG', '', 100, 5),
  ('O', '', 100, 6),
  ('ANI', '', 100, 7);

UPDATE code_groups SET price_multiplier = 2,   price_drop_first = 0, price_drop_last = 0, price_digits = NULL WHERE code = 'PC';
UPDATE code_groups SET price_multiplier = 10,  price_drop_first = 2, price_drop_last = 2, price_digits = 7    WHERE code = 'LC';
UPDATE code_groups SET price_multiplier = 1,   price_drop_first = 1, price_drop_last = 1, price_digits = 6    WHERE code = 'DP';
UPDATE code_groups SET price_multiplier = 1,   price_drop_first = 2, price_drop_last = 0, price_digits = 6    WHERE code = 'SSG';
UPDATE code_groups SET price_multiplier = 3.5, price_drop_first = 0, price_drop_last = 0, price_digits = NULL WHERE code = 'O';
UPDATE code_groups SET price_multiplier = 2,   price_drop_first = 0, price_drop_last = 0, price_digits = NULL WHERE code = 'ANI';
