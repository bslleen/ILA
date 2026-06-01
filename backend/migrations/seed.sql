-- Wipe existing data and reset sequences so the seed is idempotent.
TRUNCATE order_items, orders, product_variants, products RESTART IDENTITY CASCADE;

-- ── 1. SILK WIDE-LEG TROUSERS ──────────────────────────────────────────────
WITH p AS (
  INSERT INTO products (name, description, category, price, images) VALUES (
    'SILK WIDE-LEG TROUSERS',
    'High-waist wide-leg trousers with a fluid drape. Side zip closure with concealed hook fastening.',
    'PANTS', 8900,
    ARRAY[
      'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?w=600&q=80',
      'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=600&q=80'
    ]
  ) RETURNING id
)
INSERT INTO product_variants (product_id, color, stock_quantity)
SELECT p.id, v.color, v.qty FROM p,
  (VALUES ('BLACK', 12), ('IVORY', 5), ('CAMEL', 8)) AS v(color, qty);

-- ── 2. LINEN BLAZER ────────────────────────────────────────────────────────
WITH p AS (
  INSERT INTO products (name, description, category, price, images) VALUES (
    'LINEN BLAZER',
    'Relaxed single-breasted blazer. Notched lapel, welt pockets, unlined for a lightweight feel.',
    'JACKETS', 12500,
    ARRAY[
      'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=600&q=80',
      'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?w=600&q=80'
    ]
  ) RETURNING id
)
INSERT INTO product_variants (product_id, color, stock_quantity)
SELECT p.id, v.color, v.qty FROM p,
  (VALUES ('SAND', 3), ('BLACK', 9), ('OLIVE', 2)) AS v(color, qty);

-- ── 3. ASYMMETRIC MIDI DRESS ───────────────────────────────────────────────
WITH p AS (
  INSERT INTO products (name, description, category, price, images) VALUES (
    'ASYMMETRIC MIDI DRESS',
    'Asymmetric hemline midi dress with ruched bodice. Invisible side zipper. Lined.',
    'DRESSES', 10200,
    ARRAY[
      'https://images.unsplash.com/photo-1496747611176-843222e1e57c?w=600&q=80',
      'https://images.unsplash.com/photo-1469334031218-e382a71b716b?w=600&q=80'
    ]
  ) RETURNING id
)
INSERT INTO product_variants (product_id, color, stock_quantity)
SELECT p.id, v.color, v.qty FROM p,
  (VALUES ('WHITE', 7), ('BLACK', 11)) AS v(color, qty);

-- ── 4. STRUCTURED MINI BAG ─────────────────────────────────────────────────
WITH p AS (
  INSERT INTO products (name, description, category, price, images) VALUES (
    'STRUCTURED MINI BAG',
    'Compact structured bag with top handle and detachable chain strap. Zip closure.',
    'ACCESSORIES', 5600,
    ARRAY[
      'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=600&q=80',
      'https://images.unsplash.com/photo-1566150905458-1bf1fc113f0d?w=600&q=80'
    ]
  ) RETURNING id
)
INSERT INTO product_variants (product_id, color, stock_quantity)
SELECT p.id, v.color, v.qty FROM p,
  (VALUES ('BLACK', 15), ('TAN', 6), ('BURGUNDY', 4)) AS v(color, qty);

-- ── 5. CROPPED CASHMERE KNIT ───────────────────────────────────────────────
WITH p AS (
  INSERT INTO products (name, description, category, price, images) VALUES (
    'CROPPED CASHMERE KNIT',
    'Cropped V-neck knit with ribbed trims. Relaxed fit with dropped shoulder seam.',
    'KNITWEAR', 9800,
    ARRAY[
      'https://images.unsplash.com/photo-1434389677669-e08b4cac3105?w=600&q=80',
      'https://images.unsplash.com/photo-1469334031218-e382a71b716b?w=600&q=80'
    ]
  ) RETURNING id
)
INSERT INTO product_variants (product_id, color, stock_quantity)
SELECT p.id, v.color, v.qty FROM p,
  (VALUES ('CREAM', 8), ('CHARCOAL', 4), ('BLUSH', 6)) AS v(color, qty);

-- ── 6. TAILORED WIDE PANTS ─────────────────────────────────────────────────
WITH p AS (
  INSERT INTO products (name, description, category, price, images) VALUES (
    'TAILORED WIDE PANTS',
    'Mid-rise tailored pants with pleat detailing. Wide-leg silhouette, side pockets.',
    'PANTS', 7400,
    ARRAY[
      'https://images.unsplash.com/photo-1509631179647-0177331693ae?w=600&q=80',
      'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=600&q=80'
    ]
  ) RETURNING id
)
INSERT INTO product_variants (product_id, color, stock_quantity)
SELECT p.id, v.color, v.qty FROM p,
  (VALUES ('ECRU', 10), ('BLACK', 14), ('BROWN', 3)) AS v(color, qty);
