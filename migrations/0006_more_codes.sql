-- More supplier codes (2026-12-13) and two new kinds of price rule:
--   price_prefix:       digits that must come first and are dropped, e.g. SBR 101500 → after "10" → 1500
--   price_number_label: the price number is the one after this label instead of after the code,
--                       e.g. Labella photos show "D NO 4567" and "NO 123"; the price uses NO 123.
ALTER TABLE code_groups ADD COLUMN price_prefix TEXT;
ALTER TABLE code_groups ADD COLUMN price_number_label TEXT;

INSERT OR IGNORE INTO code_groups (code, name, shipping_charge, sort_order) VALUES
  ('LABELLA', 'Labella', 100, 8),
  ('SBR', '', 100, 9),
  ('RC', '', 100, 10),
  ('AK', '', 100, 11);

UPDATE code_groups SET price_multiplier = 4.5, price_drop_first = 0, price_drop_last = 0, price_digits = NULL, price_number_label = 'NO' WHERE code = 'LABELLA';
UPDATE code_groups SET price_multiplier = 1,   price_drop_first = 0, price_drop_last = 0, price_digits = NULL, price_prefix = '10'      WHERE code = 'SBR';
UPDATE code_groups SET price_multiplier = 4,   price_drop_first = 0, price_drop_last = 0, price_digits = NULL                           WHERE code = 'RC';
UPDATE code_groups SET price_multiplier = 1,   price_drop_first = 0, price_drop_last = 0, price_digits = NULL, price_prefix = '10'      WHERE code = 'AK';
-- RS used to mean "no code, type the price"; it now has a rule too: number × 10.
UPDATE code_groups SET price_multiplier = 10,  price_drop_first = 0, price_drop_last = 0, price_digits = NULL, name = CASE WHEN name = 'RS (no code)' THEN '' ELSE name END WHERE code = 'RS';
