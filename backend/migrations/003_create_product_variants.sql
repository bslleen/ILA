CREATE TABLE IF NOT EXISTS product_variants (
    id             BIGSERIAL    PRIMARY KEY,
    product_id     BIGINT       NOT NULL REFERENCES products (id) ON DELETE CASCADE,
    color          VARCHAR(100) NOT NULL,
    stock_quantity INTEGER      NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
    UNIQUE (product_id, color)
);

CREATE INDEX IF NOT EXISTS idx_variants_product_id ON product_variants (product_id);
