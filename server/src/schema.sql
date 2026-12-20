CREATE TABLE IF NOT EXISTS categories (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  slug        TEXT NOT NULL UNIQUE,
  image_url   TEXT,
  sort_order  INT NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS products (
  id             SERIAL PRIMARY KEY,
  title          TEXT NOT NULL,
  slug           TEXT NOT NULL UNIQUE,
  description    TEXT NOT NULL DEFAULT '',
  category_id    INT REFERENCES categories(id) ON DELETE SET NULL,
  price          NUMERIC(10,2) NOT NULL CHECK (price >= 0),
  mrp            NUMERIC(10,2) CHECK (mrp >= 0),
  color          TEXT NOT NULL DEFAULT '',
  fabric         TEXT NOT NULL DEFAULT '',
  fit            TEXT NOT NULL DEFAULT '',
  is_active      BOOLEAN NOT NULL DEFAULT true,
  is_new         BOOLEAN NOT NULL DEFAULT true,
  is_bestseller  BOOLEAN NOT NULL DEFAULT false,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS products_category_idx ON products(category_id);

CREATE TABLE IF NOT EXISTS product_images (
  id          SERIAL PRIMARY KEY,
  product_id  INT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  url         TEXT NOT NULL,
  position    INT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS product_images_product_idx ON product_images(product_id);

CREATE TABLE IF NOT EXISTS product_variants (
  id          SERIAL PRIMARY KEY,
  product_id  INT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  size        TEXT NOT NULL,
  sku         TEXT NOT NULL DEFAULT '',
  stock       INT NOT NULL DEFAULT 0 CHECK (stock >= 0),
  sort_order  INT NOT NULL DEFAULT 0,
  UNIQUE (product_id, size)
);

CREATE TABLE IF NOT EXISTS banners (
  id          SERIAL PRIMARY KEY,
  title       TEXT NOT NULL DEFAULT '',
  subtitle    TEXT NOT NULL DEFAULT '',
  image_url   TEXT NOT NULL,
  link        TEXT NOT NULL DEFAULT '/collections/all',
  position    INT NOT NULL DEFAULT 0,
  is_active   BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS orders (
  id              SERIAL PRIMARY KEY,
  order_number    TEXT NOT NULL UNIQUE,
  customer_name   TEXT NOT NULL,
  email           TEXT NOT NULL,
  phone           TEXT NOT NULL,
  address_line    TEXT NOT NULL,
  city            TEXT NOT NULL,
  state           TEXT NOT NULL,
  pincode         TEXT NOT NULL,
  payment_method  TEXT NOT NULL DEFAULT 'COD',
  status          TEXT NOT NULL DEFAULT 'PLACED',
  subtotal        NUMERIC(10,2) NOT NULL,
  shipping        NUMERIC(10,2) NOT NULL DEFAULT 0,
  total           NUMERIC(10,2) NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS order_items (
  id          SERIAL PRIMARY KEY,
  order_id    INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id  INT REFERENCES products(id) ON DELETE SET NULL,
  variant_id  INT,
  title       TEXT NOT NULL,
  size        TEXT NOT NULL,
  price       NUMERIC(10,2) NOT NULL,
  quantity    INT NOT NULL CHECK (quantity > 0),
  image_url   TEXT
);

-- ---------- v2: customer accounts, OTP login, banner placements, category badges ----------
ALTER TABLE categories ADD COLUMN IF NOT EXISTS badge TEXT NOT NULL DEFAULT '';
-- placement: hero | menu | promo | search | login
ALTER TABLE banners ADD COLUMN IF NOT EXISTS placement TEXT NOT NULL DEFAULT 'hero';

CREATE TABLE IF NOT EXISTS customers (
  id             SERIAL PRIMARY KEY,
  phone          TEXT NOT NULL UNIQUE,
  name           TEXT NOT NULL DEFAULT '',
  email          TEXT NOT NULL DEFAULT '',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_login_at  TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS customer_addresses (
  id            SERIAL PRIMARY KEY,
  customer_id   INT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  phone         TEXT NOT NULL,
  address_line  TEXT NOT NULL,
  city          TEXT NOT NULL,
  state         TEXT NOT NULL,
  pincode       TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS otp_codes (
  id          SERIAL PRIMARY KEY,
  phone       TEXT NOT NULL,
  code_hash   TEXT NOT NULL,
  attempts    INT NOT NULL DEFAULT 0,
  used        BOOLEAN NOT NULL DEFAULT false,
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS otp_codes_phone_idx ON otp_codes(phone, created_at DESC);

ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_id INT REFERENCES customers(id) ON DELETE SET NULL;

-- ---------- v3: email OTP login (account identity = verified email) ----------
ALTER TABLE customers ALTER COLUMN phone DROP NOT NULL;
ALTER TABLE customers DROP CONSTRAINT IF EXISTS customers_phone_key;
CREATE UNIQUE INDEX IF NOT EXISTS customers_email_unique ON customers (lower(email)) WHERE email <> '';
ALTER TABLE otp_codes ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE otp_codes ALTER COLUMN phone DROP NOT NULL;
CREATE INDEX IF NOT EXISTS otp_codes_email_idx ON otp_codes (email, created_at DESC);
