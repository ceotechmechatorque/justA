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

-- ---------- v4: 3D T-shirt studio, saved designs, DTF production ----------
-- A customizable product is a blank garment customers can design in the studio.
-- custom_config: { "colors": [{name, hex}], "fit": "regular"|"oversized", "printAreas": {surface: {w, h}} }
ALTER TABLE products ADD COLUMN IF NOT EXISTS is_customizable BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS custom_config JSONB NOT NULL DEFAULT '{}';

-- Artwork customers upload (kept at original resolution for printing).
CREATE TABLE IF NOT EXISTS design_assets (
  id             SERIAL PRIMARY KEY,
  customer_id    INT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  file           TEXT NOT NULL,            -- path under uploads/, e.g. designs/12/abc.png
  mime           TEXT NOT NULL,
  width_px       INT NOT NULL DEFAULT 0,
  height_px      INT NOT NULL DEFAULT 0,
  bytes          INT NOT NULL DEFAULT 0,
  original_name  TEXT NOT NULL DEFAULT '',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS design_assets_customer_idx ON design_assets(customer_id);
-- A copy made from another upload (e.g. its background removed); the original, to restore or redo it.
ALTER TABLE design_assets ADD COLUMN IF NOT EXISTS derived_from INT REFERENCES design_assets(id) ON DELETE SET NULL;

-- Editable designs ("My Designs").
CREATE TABLE IF NOT EXISTS designs (
  id               SERIAL PRIMARY KEY,
  customer_id      INT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  product_id       INT REFERENCES products(id) ON DELETE SET NULL,
  name             TEXT NOT NULL DEFAULT 'My design',
  color_name       TEXT NOT NULL DEFAULT '',
  color_hex        TEXT NOT NULL DEFAULT '#ffffff',
  size             TEXT NOT NULL DEFAULT '',
  config           JSONB NOT NULL,
  preview_url      TEXT,
  back_preview_url TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS designs_customer_idx ON designs(customer_id, updated_at DESC);

-- Frozen, immutable copy of a design made when it goes into the bag. Orders point at snapshots, so editing or
-- deleting the design later never changes what was bought. Assets are copied into uploads/snapshots/<uuid>/.
CREATE TABLE IF NOT EXISTS design_snapshots (
  id                   SERIAL PRIMARY KEY,
  uuid                 TEXT NOT NULL UNIQUE,
  design_id            INT REFERENCES designs(id) ON DELETE SET NULL,
  customer_id          INT REFERENCES customers(id) ON DELETE SET NULL,
  product_id           INT REFERENCES products(id) ON DELETE SET NULL,
  product_title        TEXT NOT NULL,
  design_name          TEXT NOT NULL,
  color_name           TEXT NOT NULL,
  color_hex            TEXT NOT NULL,
  config               JSONB NOT NULL,
  surfaces             TEXT[] NOT NULL DEFAULT '{}',
  customization_price  NUMERIC(10,2) NOT NULL DEFAULT 0,
  preview_url          TEXT,
  back_preview_url     TEXT,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS design_snapshots_design_idx ON design_snapshots(design_id);

ALTER TABLE order_items ADD COLUMN IF NOT EXISTS snapshot_id INT REFERENCES design_snapshots(id) ON DELETE RESTRICT;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS customization_price NUMERIC(10,2) NOT NULL DEFAULT 0;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS color_name TEXT;
-- Production status for orders that contain customized items (NULL for normal orders).
ALTER TABLE orders ADD COLUMN IF NOT EXISTS production_status TEXT;

CREATE TABLE IF NOT EXISTS production_events (
  id          SERIAL PRIMARY KEY,
  order_id    INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status      TEXT NOT NULL,
  note        TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS production_events_order_idx ON production_events(order_id, id);

-- Admin-editable settings: 'customizer' (charges per printed surface) and 'print' (DTF export settings).
CREATE TABLE IF NOT EXISTS settings (
  key         TEXT PRIMARY KEY,
  value       JSONB NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Generated print files (cached on disk in server/storage/print, outside the public uploads folder).
CREATE TABLE IF NOT EXISTS print_exports (
  id             SERIAL PRIMARY KEY,
  snapshot_id    INT NOT NULL REFERENCES design_snapshots(id) ON DELETE CASCADE,
  surface        TEXT NOT NULL,
  format         TEXT NOT NULL,
  settings_hash  TEXT NOT NULL,
  file           TEXT NOT NULL,
  width_px       INT NOT NULL,
  height_px      INT NOT NULL,
  width_mm       NUMERIC(8,2) NOT NULL,
  height_mm      NUMERIC(8,2) NOT NULL,
  dpi            INT NOT NULL,
  bytes          INT NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (snapshot_id, surface, format, settings_hash)
);
