-- The price rule in the seller's own words (e.g. "code number × 4"), kept next to the rule
-- the AI filled in from it, so anyone can see how each code's price is worked out.
ALTER TABLE code_groups ADD COLUMN price_rule_text TEXT NOT NULL DEFAULT '';

UPDATE code_groups SET price_rule_text = 'code number × 2' WHERE code IN ('PC', 'ANI') AND price_rule_text = '';
UPDATE code_groups SET price_rule_text = 'drop the first 2 and last 2 digits, then × 10' WHERE code = 'LC' AND price_rule_text = '';
UPDATE code_groups SET price_rule_text = 'drop the first and last digit' WHERE code = 'DP' AND price_rule_text = '';
UPDATE code_groups SET price_rule_text = 'after the number 10, the rest is the price' WHERE code IN ('SSG', 'SBR', 'AK') AND price_rule_text = '';
UPDATE code_groups SET price_rule_text = 'code number × 3.5' WHERE code = 'O' AND price_rule_text = '';
UPDATE code_groups SET price_rule_text = 'code number × 4' WHERE code = 'RC' AND price_rule_text = '';
UPDATE code_groups SET price_rule_text = 'code number × 10' WHERE code = 'RS' AND price_rule_text = '';
UPDATE code_groups SET price_rule_text = 'use the number after NO (not D NO), × 4.5' WHERE code = 'LABELLA' AND price_rule_text = '';
