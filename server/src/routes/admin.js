import { Router } from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import { pool, withTransaction, httpError, uniqueSlug } from '../db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOAD_DIR = path.resolve(__dirname, '../../uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const r = Router();
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) throw new Error('JWT_SECRET is not set in server/.env');

// ---------- auth ----------
function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

r.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  const ok = safeEqual(String(email || '').toLowerCase(), String(process.env.ADMIN_EMAIL || '').toLowerCase())
    & safeEqual(password || '', process.env.ADMIN_PASSWORD || '');
  if (!ok || !process.env.ADMIN_PASSWORD) throw httpError(401, 'Invalid email or password');
  const token = jwt.sign({ role: 'admin', email: process.env.ADMIN_EMAIL }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, email: process.env.ADMIN_EMAIL });
});

export function requireAdmin(req, _res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  try {
    req.admin = jwt.verify(token, JWT_SECRET);
    if (req.admin.role !== 'admin') throw new Error('not admin');
    next();
  } catch {
    next(httpError(401, 'Please log in again'));
  }
}
r.use(requireAdmin);

// ---------- uploads ----------
const MIME_EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/avif': '.avif', 'image/gif': '.gif' };
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (_req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${MIME_EXT[file.mimetype]}`),
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 12 },
  fileFilter: (_req, file, cb) =>
    MIME_EXT[file.mimetype] ? cb(null, true) : cb(httpError(400, 'Only JPG, PNG, WEBP, AVIF or GIF images are allowed')),
});

r.post('/upload', upload.array('files', 12), (req, res) => {
  res.json({ urls: (req.files || []).map((f) => `/uploads/${f.filename}`) });
});

// ---------- dashboard ----------
r.get('/stats', async (_req, res) => {
  const { rows: [s] } = await pool.query(`
    SELECT
      (SELECT count(*)::int FROM products) AS products,
      (SELECT count(*)::int FROM products WHERE is_active) AS active_products,
      (SELECT COALESCE(sum(stock),0)::int FROM product_variants) AS units_in_stock,
      (SELECT count(*)::int FROM orders) AS orders,
      (SELECT count(*)::int FROM customers) AS customers,
      (SELECT count(*)::int FROM orders WHERE status = 'PLACED') AS pending_orders,
      (SELECT count(*)::int FROM orders WHERE production_status IS NOT NULL AND production_status <> 'COMPLETED' AND status <> 'CANCELLED') AS custom_in_production,
      (SELECT COALESCE(sum(total),0) FROM orders WHERE status <> 'CANCELLED') AS revenue`);
  const lowStock = await pool.query(`
    SELECT p.id, p.title, v.size, v.stock FROM product_variants v JOIN products p ON p.id = v.product_id
    WHERE v.stock <= 3 ORDER BY v.stock, p.title LIMIT 10`);
  const recent = await pool.query('SELECT id, order_number, customer_name, total, status, created_at FROM orders ORDER BY id DESC LIMIT 6');
  res.json({ ...s, low_stock: lowStock.rows, recent_orders: recent.rows });
});

// ---------- categories ----------
r.get('/categories', async (_req, res) => {
  const { rows } = await pool.query(`
    SELECT c.*, (SELECT count(*)::int FROM products p WHERE p.category_id = c.id) AS product_count
    FROM categories c ORDER BY sort_order, name`);
  res.json(rows);
});

r.post('/categories', async (req, res) => {
  const { name, image_url = null, sort_order = 0, badge = '' } = req.body || {};
  if (!name?.trim()) throw httpError(400, 'Name is required');
  const slug = await uniqueSlug(pool, 'categories', req.body.slug || name);
  const { rows } = await pool.query(
    'INSERT INTO categories (name, slug, image_url, sort_order, badge) VALUES ($1,$2,$3,$4,$5) RETURNING *',
    [name.trim(), slug, image_url, Number(sort_order) || 0, String(badge).trim()]
  );
  res.status(201).json(rows[0]);
});

r.put('/categories/:id', async (req, res) => {
  const id = Number(req.params.id);
  const { name, image_url = null, sort_order = 0, badge = '' } = req.body || {};
  if (!name?.trim()) throw httpError(400, 'Name is required');
  const slug = await uniqueSlug(pool, 'categories', req.body.slug || name, id);
  const { rows } = await pool.query(
    'UPDATE categories SET name=$1, slug=$2, image_url=$3, sort_order=$4, badge=$5 WHERE id=$6 RETURNING *',
    [name.trim(), slug, image_url, Number(sort_order) || 0, String(badge).trim(), id]
  );
  if (!rows.length) throw httpError(404, 'Category not found');
  res.json(rows[0]);
});

r.delete('/categories/:id', async (req, res) => {
  await pool.query('DELETE FROM categories WHERE id = $1', [Number(req.params.id)]);
  res.status(204).end();
});

// ---------- banners ----------
r.get('/banners', async (_req, res) => {
  const { rows } = await pool.query('SELECT * FROM banners ORDER BY placement, position, id');
  res.json(rows);
});

export const PLACEMENTS = ['hero', 'menu', 'promo', 'search', 'login'];
function bannerFields(b = {}) {
  if (!b.image_url) throw httpError(400, 'Image is required');
  const placement = PLACEMENTS.includes(b.placement) ? b.placement : 'hero';
  return [b.title || '', b.subtitle || '', b.image_url, b.link || '/collections/all', Number(b.position) || 0, b.is_active !== false, placement];
}

r.post('/banners', async (req, res) => {
  const { rows } = await pool.query(
    'INSERT INTO banners (title, subtitle, image_url, link, position, is_active, placement) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *',
    bannerFields(req.body)
  );
  res.status(201).json(rows[0]);
});

r.put('/banners/:id', async (req, res) => {
  const { rows } = await pool.query(
    'UPDATE banners SET title=$1, subtitle=$2, image_url=$3, link=$4, position=$5, is_active=$6, placement=$7 WHERE id=$8 RETURNING *',
    [...bannerFields(req.body), Number(req.params.id)]
  );
  if (!rows.length) throw httpError(404, 'Banner not found');
  res.json(rows[0]);
});

r.delete('/banners/:id', async (req, res) => {
  await pool.query('DELETE FROM banners WHERE id = $1', [Number(req.params.id)]);
  res.status(204).end();
});

// ---------- products ----------
r.get('/products', async (req, res) => {
  const q = req.query.q ? `%${req.query.q}%` : null;
  const { rows } = await pool.query(
    `SELECT p.id, p.title, p.slug, p.price, p.mrp, p.is_active, p.is_new, p.is_bestseller, p.is_customizable, p.created_at,
            c.name AS category_name,
            (SELECT url FROM product_images i WHERE i.product_id = p.id ORDER BY position, id LIMIT 1) AS image_url,
            (SELECT COALESCE(sum(stock),0)::int FROM product_variants v WHERE v.product_id = p.id) AS total_stock,
            (SELECT string_agg(v.size || ':' || v.stock, '  ' ORDER BY v.sort_order) FROM product_variants v WHERE v.product_id = p.id) AS stock_summary
     FROM products p LEFT JOIN categories c ON c.id = p.category_id
     WHERE ($1::text IS NULL OR p.title ILIKE $1 OR c.name ILIKE $1)
     ORDER BY p.id DESC`,
    [q]
  );
  res.json(rows);
});

r.get('/products/:id', async (req, res) => {
  const id = Number(req.params.id);
  const { rows } = await pool.query('SELECT * FROM products WHERE id = $1', [id]);
  if (!rows.length) throw httpError(404, 'Product not found');
  const images = await pool.query('SELECT url FROM product_images WHERE product_id = $1 ORDER BY position, id', [id]);
  const variants = await pool.query('SELECT id, size, sku, stock FROM product_variants WHERE product_id = $1 ORDER BY sort_order, id', [id]);
  res.json({ ...rows[0], images: images.rows.map((i) => i.url), variants: variants.rows });
});

function productFields(b = {}) {
  if (!b.title?.trim()) throw httpError(400, 'Title is required');
  const price = Number(b.price);
  if (!(price >= 0) || b.price === '' || b.price == null) throw httpError(400, 'Selling price is required');
  const mrp = b.mrp === '' || b.mrp == null ? null : Number(b.mrp);
  if (mrp !== null && mrp < price) throw httpError(400, 'MRP cannot be lower than the selling price');
  return {
    title: b.title.trim(),
    description: b.description || '',
    category_id: b.category_id ? Number(b.category_id) : null,
    price, mrp,
    color: b.color || '', fabric: b.fabric || '', fit: b.fit || '',
    is_active: b.is_active !== false, is_new: !!b.is_new, is_bestseller: !!b.is_bestseller,
    is_customizable: !!b.is_customizable,
    custom_config: cleanCustomConfig(b.custom_config),
  };
}

// Studio settings of a customizable product: colours offered, 3D fit, optional print-area overrides (mm).
function cleanCustomConfig(c = {}) {
  const colors = (Array.isArray(c.colors) ? c.colors : [])
    .map((x) => ({ name: String(x?.name || '').trim().slice(0, 30), hex: String(x?.hex || '').toLowerCase() }))
    .filter((x) => x.name && /^#[0-9a-f]{6}$/.test(x.hex)).slice(0, 24);
  const out = { colors, fit: c.fit === 'oversized' ? 'oversized' : 'regular' };
  const areas = {};
  for (const [k, v] of Object.entries(c.printAreas || {})) {
    const w = Number(v?.w); const h = Number(v?.h);
    if (['front', 'back', 'left_sleeve', 'right_sleeve'].includes(k) && w >= 20 && h >= 20 && w <= 600 && h <= 700) areas[k] = { w, h };
  }
  if (Object.keys(areas).length) out.printAreas = areas;
  return out;
}

async function saveChildren(db, productId, body) {
  const images = (Array.isArray(body.images) ? body.images : []).filter((u) => typeof u === 'string' && u);
  await db.query('DELETE FROM product_images WHERE product_id = $1', [productId]);
  for (const [i, url] of images.entries()) {
    await db.query('INSERT INTO product_images (product_id, url, position) VALUES ($1,$2,$3)', [productId, url, i]);
  }

  const variants = (Array.isArray(body.variants) ? body.variants : [])
    .map((v) => ({ size: String(v.size || '').trim().toUpperCase(), sku: String(v.sku || ''), stock: Math.max(0, parseInt(v.stock) || 0) }))
    .filter((v) => v.size);
  const sizes = variants.map((v) => v.size);
  if (new Set(sizes).size !== sizes.length) throw httpError(400, 'Each size can only be added once');
  await db.query('DELETE FROM product_variants WHERE product_id = $1 AND NOT (size = ANY($2))', [productId, sizes]);
  for (const [i, v] of variants.entries()) {
    await db.query(
      `INSERT INTO product_variants (product_id, size, sku, stock, sort_order) VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (product_id, size) DO UPDATE SET sku = EXCLUDED.sku, stock = EXCLUDED.stock, sort_order = EXCLUDED.sort_order`,
      [productId, v.size, v.sku, v.stock, i]
    );
  }
}

r.post('/products', async (req, res) => {
  const f = productFields(req.body);
  const product = await withTransaction(async (db) => {
    const slug = await uniqueSlug(db, 'products', req.body.slug || f.title);
    const { rows: [p] } = await db.query(
      `INSERT INTO products (title, slug, description, category_id, price, mrp, color, fabric, fit, is_active, is_new, is_bestseller, is_customizable, custom_config)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
      [f.title, slug, f.description, f.category_id, f.price, f.mrp, f.color, f.fabric, f.fit, f.is_active, f.is_new, f.is_bestseller, f.is_customizable, f.custom_config]
    );
    await saveChildren(db, p.id, req.body);
    return p;
  });
  res.status(201).json(product);
});

r.put('/products/:id', async (req, res) => {
  const id = Number(req.params.id);
  const f = productFields(req.body);
  const product = await withTransaction(async (db) => {
    const slug = await uniqueSlug(db, 'products', req.body.slug || f.title, id);
    const { rows } = await db.query(
      `UPDATE products SET title=$1, slug=$2, description=$3, category_id=$4, price=$5, mrp=$6, color=$7, fabric=$8, fit=$9,
         is_active=$10, is_new=$11, is_bestseller=$12, is_customizable=$13, custom_config=$14, updated_at=now() WHERE id=$15 RETURNING *`,
      [f.title, slug, f.description, f.category_id, f.price, f.mrp, f.color, f.fabric, f.fit, f.is_active, f.is_new, f.is_bestseller, f.is_customizable, f.custom_config, id]
    );
    if (!rows.length) throw httpError(404, 'Product not found');
    await saveChildren(db, id, req.body);
    return rows[0];
  });
  res.json(product);
});

r.patch('/products/:id/active', async (req, res) => {
  const { rows } = await pool.query('UPDATE products SET is_active = $1, updated_at = now() WHERE id = $2 RETURNING id, is_active',
    [!!req.body?.is_active, Number(req.params.id)]);
  if (!rows.length) throw httpError(404, 'Product not found');
  res.json(rows[0]);
});

r.delete('/products/:id', async (req, res) => {
  await pool.query('DELETE FROM products WHERE id = $1', [Number(req.params.id)]);
  res.status(204).end();
});

// ---------- customers ----------
r.get('/customers', async (_req, res) => {
  const { rows } = await pool.query(`
    SELECT c.id, c.phone, c.name, c.email, c.created_at, c.last_login_at,
           (SELECT count(*)::int FROM orders o WHERE o.customer_id = c.id) AS order_count,
           (SELECT COALESCE(sum(total), 0) FROM orders o WHERE o.customer_id = c.id AND o.status <> 'CANCELLED') AS total_spent
    FROM customers c ORDER BY c.id DESC`);
  res.json(rows);
});

// ---------- orders ----------
export const ORDER_STATUSES = ['PLACED', 'CONFIRMED', 'SHIPPED', 'DELIVERED', 'CANCELLED'];

r.get('/orders', async (req, res) => {
  const status = ORDER_STATUSES.includes(req.query.status) ? req.query.status : null;
  const { rows } = await pool.query(
    `SELECT o.*, (SELECT sum(quantity)::int FROM order_items WHERE order_id = o.id) AS item_count
     FROM orders o WHERE ($1::text IS NULL OR status = $1) ORDER BY id DESC`,
    [status]
  );
  res.json(rows);
});

r.get('/orders/:id', async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM orders WHERE id = $1', [Number(req.params.id)]);
  if (!rows.length) throw httpError(404, 'Order not found');
  const items = await pool.query(
    `SELECT i.*, s.uuid AS snapshot_uuid, s.design_name, s.surfaces, s.back_preview_url
     FROM order_items i LEFT JOIN design_snapshots s ON s.id = i.snapshot_id WHERE i.order_id = $1 ORDER BY i.id`, [rows[0].id]);
  res.json({ ...rows[0], items: items.rows });
});

r.patch('/orders/:id', async (req, res) => {
  const status = req.body?.status;
  if (!ORDER_STATUSES.includes(status)) throw httpError(400, 'Invalid status');
  const order = await withTransaction(async (db) => {
    const { rows } = await db.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [Number(req.params.id)]);
    if (!rows.length) throw httpError(404, 'Order not found');
    const prev = rows[0].status;
    if (prev === 'CANCELLED' && status !== 'CANCELLED') throw httpError(400, 'A cancelled order cannot be reopened');
    if (status === 'CANCELLED' && prev !== 'CANCELLED') {
      // Put the items back in stock.
      await db.query(
        `UPDATE product_variants v SET stock = v.stock + oi.quantity
         FROM order_items oi WHERE oi.order_id = $1 AND oi.variant_id = v.id`,
        [rows[0].id]
      );
    }
    const { rows: [o] } = await db.query('UPDATE orders SET status = $1 WHERE id = $2 RETURNING *', [status, rows[0].id]);
    return o;
  });
  res.json(order);
});

export default r;
