// T-shirt studio API: customizable products, fonts, stickers, artwork uploads, saved designs ("My Designs")
// and design snapshots (the frozen copy that goes into the bag and the order).
import { Router } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import sharp from 'sharp';
import { pool, withTransaction, httpError } from '../db.js';
import { UPLOAD_DIR } from './admin.js';
import { requireCustomer } from './customer.js';
import { fontPath } from '../print/render.js';
import { removeBackground } from '../print/removeBg.js';
import { stickerList, stickerSvg } from '../stickers.js';
import { getSetting } from '../settings.js';
import {
  FONTS, SURFACES, SURFACE_LABELS, DEFAULT_COLORS, printAreasFor, sanitizeConfig, surfacesUsed, customizationPrice,
  designElements, withPrintLayout,
} from '../../../shared/design.js';

const r = Router();
const DESIGN_DIR = path.join(UPLOAD_DIR, 'designs');
const SNAP_DIR = path.join(UPLOAD_DIR, 'snapshots');
fs.mkdirSync(path.join(DESIGN_DIR, 'previews'), { recursive: true });
fs.mkdirSync(SNAP_DIR, { recursive: true });

const rand = () => crypto.randomBytes(12).toString('hex');
const urlOf = (file) => `/uploads/${file.split(path.sep).join('/')}`;
/** Absolute path of a file under uploads/, refusing anything that escapes it. */
export function uploadPath(file) {
  const abs = path.resolve(UPLOAD_DIR, String(file || ''));
  if (!abs.startsWith(UPLOAD_DIR + path.sep)) throw httpError(400, 'Bad file path');
  return abs;
}
const removeFile = (file) => { if (!file) return; try { fs.unlinkSync(uploadPath(file)); } catch { /* already gone */ } };
const fileFromUrl = (url) => (url && url.startsWith('/uploads/') ? url.slice('/uploads/'.length) : null);

// ---------- products & studio config (public) ----------
const CUSTOM_PRODUCT_SQL = `
  SELECT p.id, p.title, p.slug, p.description, p.price, p.mrp, p.fabric, p.fit, p.custom_config,
         COALESCE((SELECT json_agg(i.url ORDER BY i.position, i.id) FROM product_images i WHERE i.product_id = p.id), '[]') AS images,
         COALESCE((SELECT json_agg(json_build_object('id', v.id, 'size', v.size, 'stock', v.stock) ORDER BY v.sort_order, v.id)
                   FROM product_variants v WHERE v.product_id = p.id), '[]') AS variants
  FROM products p WHERE p.is_customizable AND p.is_active`;

function withStudioDefaults(p) {
  const cfg = p.custom_config || {};
  return {
    ...p,
    custom_config: {
      colors: Array.isArray(cfg.colors) && cfg.colors.length ? cfg.colors : DEFAULT_COLORS,
      fit: cfg.fit === 'oversized' ? 'oversized' : 'regular',
      printAreas: printAreasFor(p),
    },
  };
}

r.get('/customize/products', async (_req, res) => {
  const { rows } = await pool.query(`${CUSTOM_PRODUCT_SQL} ORDER BY p.price, p.id`);
  res.json(rows.map(withStudioDefaults));
});

r.get('/customize/products/:slug', async (req, res) => {
  const { rows: [p] } = await pool.query(`${CUSTOM_PRODUCT_SQL} AND p.slug = $1`, [req.params.slug]);
  if (!p) throw httpError(404, 'This T-shirt is not available for customizing');
  res.json(withStudioDefaults(p));
});

r.get('/customize/config', async (_req, res) => {
  const { pricing } = await getSetting('customizer');
  res.json({ fonts: FONTS, stickers: stickerList(), pricing, surfaces: SURFACES, surface_labels: SURFACE_LABELS });
});

r.get('/fonts/:file', (req, res) => {
  const p = fontPath(String(req.params.file).replace(/\.woff$/, ''));
  if (!p) throw httpError(404, 'Font not found');
  res.set('Cache-Control', 'public, max-age=31536000, immutable').type('font/woff').sendFile(p);
});

r.get('/stickers/:file', (req, res) => {
  const svg = stickerSvg(String(req.params.file).replace(/\.svg$/, ''));
  if (!svg) throw httpError(404, 'Sticker not found');
  res.set({ 'Cache-Control': 'public, max-age=86400', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'" })
    .type('image/svg+xml').send(svg);
});

// ---------- artwork uploads ----------
const ART_TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/svg+xml': 'svg' };
const artUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => (ART_TYPES[file.mimetype] || /\.svg$/i.test(file.originalname)
    ? cb(null, true) : cb(httpError(400, 'Please upload a PNG, JPG or SVG file'))),
});

/** Refuse SVGs that could run script or pull in outside files. */
function checkSvg(buf) {
  const s = buf.toString('utf8');
  if (!/<svg[\s>]/i.test(s)) throw httpError(400, 'That SVG file could not be read');
  const bad = [/<script/i, /<!ENTITY/i, /<foreignObject/i, /\son\w+\s*=/i, /javascript:/i,
    /(?:xlink:)?href\s*=\s*["'](?!#|data:image\/(?:png|jpe?g|gif|webp);base64,)/i, /url\(\s*(?!["']?#)/i, /<\?xml-stylesheet/i];
  if (bad.some((re) => re.test(s))) throw httpError(400, 'This SVG contains scripts or links to outside files. Please export it as a plain SVG or PNG.');
}

r.post('/me/design-assets', requireCustomer, artUpload.single('file'), async (req, res) => {
  const f = req.file;
  if (!f) throw httpError(400, 'Please choose a file');
  const isSvg = f.mimetype === 'image/svg+xml' || /\.svg$/i.test(f.originalname);
  if (isSvg) checkSvg(f.buffer);
  let meta;
  try { meta = await sharp(f.buffer, { limitInputPixels: 120e6 }).metadata(); } catch { throw httpError(400, 'That image file could not be read'); }
  const fmt = isSvg ? 'svg' : { png: 'png', jpeg: 'jpg', webp: 'webp' }[meta.format];
  if (!fmt) throw httpError(400, 'Please upload a PNG, JPG or SVG file');
  if (!meta.width || !meta.height) throw httpError(400, 'That image has no size');

  const file = path.join('designs', `${rand()}.${fmt}`);
  fs.writeFileSync(uploadPath(file), f.buffer);
  const mime = isSvg ? 'image/svg+xml' : `image/${fmt === 'jpg' ? 'jpeg' : fmt}`;
  const { rows: [a] } = await pool.query(
    `INSERT INTO design_assets (customer_id, file, mime, width_px, height_px, bytes, original_name)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [req.customerId, file, mime, meta.width, meta.height, f.size, String(f.originalname || '').slice(0, 120)]);
  res.status(201).json(assetJson(a));
});

const assetJson = (a) => ({
  id: a.id, url: urlOf(a.file), mime: a.mime, width_px: a.width_px, height_px: a.height_px,
  vector: a.mime === 'image/svg+xml', aspect: a.height_px / a.width_px, name: a.original_name, created_at: a.created_at,
  derived_from: a.derived_from || null,
});

// Remove background: makes a transparent PNG copy of an upload (full resolution, used for printing too). Always
// works from the original, so it can be redone with other settings; the original stays for "Restore original".
let bgJobs = 0;
r.post('/me/design-assets/:id/remove-bg', requireCustomer, async (req, res) => {
  const id = Number(req.params.id);
  const { rows: [asset] } = await pool.query('SELECT * FROM design_assets WHERE id = $1 AND customer_id = $2', [id, req.customerId]);
  if (!asset) throw httpError(404, 'Artwork not found');
  let src = asset;
  if (asset.derived_from) {
    const { rows: [orig] } = await pool.query('SELECT * FROM design_assets WHERE id = $1 AND customer_id = $2', [asset.derived_from, req.customerId]);
    if (orig) src = orig;
  }
  if (src.mime === 'image/svg+xml') throw httpError(400, 'SVG artwork is already cut out: there is no background to remove');
  if (src.width_px * src.height_px > 40e6) throw httpError(400, 'This image is too large to remove its background (over 40 megapixels)');
  if (bgJobs >= 2) throw httpError(503, 'Busy removing other backgrounds. Please try again in a moment.');
  const strength = Math.max(1, Math.min(100, Number(req.body?.strength) || 30));
  bgJobs++;
  let out;
  try {
    out = await removeBackground(fs.readFileSync(uploadPath(src.file)), { strength, inside: !!req.body?.inside });
  } catch (e) {
    if (e.status) throw httpError(e.status, e.message);
    throw httpError(400, 'The background of this image could not be removed');
  } finally { bgJobs--; }
  if (out.removed < 0.005) throw httpError(422, 'No plain background was found to remove. Try a higher strength, or upload artwork on a plain background.');
  const file = path.join('designs', `${rand()}.png`);
  fs.writeFileSync(uploadPath(file), out.png);
  const name = `${String(src.original_name || 'artwork').replace(/\.[a-z0-9]+$/i, '')} (no background)`.slice(0, 120);
  const { rows: [a] } = await pool.query(
    `INSERT INTO design_assets (customer_id, file, mime, width_px, height_px, bytes, original_name, derived_from)
     VALUES ($1,$2,'image/png',$3,$4,$5,$6,$7) RETURNING *`,
    [req.customerId, file, out.width, out.height, out.png.length, name, src.id]);
  res.status(201).json({ ...assetJson(a), removed: Math.round(out.removed * 1000) / 1000 });
});

r.get('/me/design-assets', requireCustomer, async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM design_assets WHERE customer_id = $1 ORDER BY id DESC LIMIT 100', [req.customerId]);
  res.json(rows.map(assetJson));
});

r.delete('/me/design-assets/:id', requireCustomer, async (req, res) => {
  const id = Number(req.params.id);
  const { rows: [a] } = await pool.query('SELECT * FROM design_assets WHERE id = $1 AND customer_id = $2', [id, req.customerId]);
  if (!a) throw httpError(404, 'File not found');
  if (await assetUsedByDesigns(pool, req.customerId, id)) throw httpError(409, 'This artwork is used in one of your saved designs');
  await pool.query('DELETE FROM design_assets WHERE id = $1', [id]);
  removeFile(a.file);
  res.status(204).end();
});

async function assetUsedByDesigns(db, customerId, assetId, exceptDesignId = 0) {
  const { rows } = await db.query(
    `SELECT 1 FROM designs d, jsonb_each(d.config->'surfaces') s, jsonb_array_elements(s.value->'elements') e
     WHERE d.customer_id = $1 AND d.id <> $3 AND e->>'source' = 'upload' AND (e->>'assetId')::int = $2 LIMIT 1`,
    [customerId, assetId, exceptDesignId]);
  return rows.length > 0;
}

// ---------- designs ----------
/** Validates a design body and attaches trusted asset URLs. */
async function readDesignBody(db, customerId, b = {}) {
  const productId = parseInt(b.product_id);
  const { rows: [product] } = await db.query('SELECT * FROM products WHERE id = $1 AND is_customizable', [productId]);
  if (!product) throw httpError(400, 'Please choose a T-shirt to customize');
  const studio = withStudioDefaults(product).custom_config;
  let config = sanitizeConfig(b.config, studio.fit);

  // Uploaded artwork must belong to this customer.
  const ids = [...new Set(config.elements.filter((e) => e.source === 'upload').map((e) => e.assetId))];
  const { rows: assets } = ids.length
    ? await db.query('SELECT * FROM design_assets WHERE customer_id = $1 AND id = ANY($2)', [customerId, ids]) : { rows: [] };
  const byId = new Map(assets.map((a) => [a.id, a]));
  config.elements = config.elements.filter((e) => e.source !== 'upload' || byId.has(e.assetId)).map((e) => {
    if (e.type !== 'image') return e;
    if (e.source === 'sticker') return { ...e, src: `/api/stickers/${e.sticker}.svg` };
    const a = byId.get(e.assetId);
    return { ...e, src: urlOf(a.file), mime: a.mime, pxW: a.width_px, aspect: a.height_px / a.width_px };
  });
  config = withPrintLayout(config, studio.fit);
  const color = studio.colors.find((c) => c.hex.toLowerCase() === String(b.color_hex || '').toLowerCase()) || studio.colors[0];
  return {
    product, config, color,
    name: String(b.name || '').trim().slice(0, 60) || 'My design',
    size: String(b.size || '').slice(0, 10),
  };
}

/** Save a base64 PNG/JPEG preview from the 3D editor as a compact WebP. */
async function savePreview(dataUrl, label) {
  const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m) return null;
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 6 * 1024 * 1024) return null;
  const file = path.join('designs', 'previews', `${label}-${rand()}.webp`);
  try {
    await sharp(buf, { limitInputPixels: 30e6 }).resize(900, 900, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 86 }).toFile(uploadPath(file));
  } catch { return null; }
  return urlOf(file);
}

const DESIGN_LIST_SQL = `
  SELECT d.*, p.slug AS product_slug, p.title AS product_title, p.price AS base_price,
         (SELECT count(DISTINCT oi.order_id)::int FROM order_items oi JOIN design_snapshots s ON s.id = oi.snapshot_id
           JOIN orders o ON o.id = oi.order_id WHERE s.design_id = d.id AND o.status <> 'CANCELLED') AS order_count,
         (SELECT max(o.created_at) FROM order_items oi JOIN design_snapshots s ON s.id = oi.snapshot_id
           JOIN orders o ON o.id = oi.order_id WHERE s.design_id = d.id AND o.status <> 'CANCELLED') AS last_ordered_at
  FROM designs d LEFT JOIN products p ON p.id = d.product_id`;

async function designJson(d) {
  const { pricing } = await getSetting('customizer');
  const used = surfacesUsed(d.config);
  return {
    ...d,
    surfaces: used,
    customization_price: customizationPrice(d.config, pricing),
    status: d.order_count > 0 ? (new Date(d.updated_at) > new Date(d.last_ordered_at) ? 'EDITED AFTER ORDER' : 'ORDERED') : (used.length ? 'SAVED' : 'DRAFT'),
  };
}

r.get('/me/designs', requireCustomer, async (req, res) => {
  const { rows } = await pool.query(`${DESIGN_LIST_SQL} WHERE d.customer_id = $1 ORDER BY d.updated_at DESC`, [req.customerId]);
  res.json(await Promise.all(rows.map(designJson)));
});

async function ownDesign(id, customerId) {
  const { rows: [d] } = await pool.query(`${DESIGN_LIST_SQL} WHERE d.id = $1 AND d.customer_id = $2`, [Number(id), customerId]);
  if (!d) throw httpError(404, 'Design not found');
  return d;
}

r.get('/me/designs/:id', requireCustomer, async (req, res) => {
  res.json(await designJson(await ownDesign(req.params.id, req.customerId)));
});

r.post('/me/designs', requireCustomer, async (req, res) => {
  const { rows: [{ n }] } = await pool.query('SELECT count(*)::int AS n FROM designs WHERE customer_id = $1', [req.customerId]);
  if (n >= 200) throw httpError(400, 'You have reached the limit of 200 saved designs. Please delete some first.');
  const d = await readDesignBody(pool, req.customerId, req.body);
  const [front, back] = await Promise.all([savePreview(req.body?.preview, 'front'), savePreview(req.body?.back_preview, 'back')]);
  const { rows: [row] } = await pool.query(
    `INSERT INTO designs (customer_id, product_id, name, color_name, color_hex, size, config, preview_url, back_preview_url)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
    [req.customerId, d.product.id, d.name, d.color.name, d.color.hex, d.size, d.config, front, back]);
  res.status(201).json(await designJson(await ownDesign(row.id, req.customerId)));
});

r.put('/me/designs/:id', requireCustomer, async (req, res) => {
  const old = await ownDesign(req.params.id, req.customerId);
  const d = await readDesignBody(pool, req.customerId, req.body);
  const [front, back] = await Promise.all([savePreview(req.body?.preview, 'front'), savePreview(req.body?.back_preview, 'back')]);
  await pool.query(
    `UPDATE designs SET product_id=$1, name=$2, color_name=$3, color_hex=$4, size=$5, config=$6,
       preview_url = COALESCE($7, preview_url), back_preview_url = COALESCE($8, back_preview_url), updated_at = now()
     WHERE id = $9 AND customer_id = $10`,
    [d.product.id, d.name, d.color.name, d.color.hex, d.size, d.config, front, back, old.id, req.customerId]);
  if (front) removeFile(fileFromUrl(old.preview_url));
  if (back) removeFile(fileFromUrl(old.back_preview_url));
  res.json(await designJson(await ownDesign(old.id, req.customerId)));
});

r.patch('/me/designs/:id', requireCustomer, async (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 60);
  if (!name) throw httpError(400, 'Please enter a name');
  const old = await ownDesign(req.params.id, req.customerId);
  await pool.query('UPDATE designs SET name = $1, updated_at = now() WHERE id = $2', [name, old.id]);
  res.json(await designJson(await ownDesign(old.id, req.customerId)));
});

function copyUpload(url, label) {
  const src = fileFromUrl(url);
  if (!src || !fs.existsSync(uploadPath(src))) return null;
  const file = path.join('designs', 'previews', `${label}-${rand()}${path.extname(src)}`);
  fs.copyFileSync(uploadPath(src), uploadPath(file));
  return urlOf(file);
}

r.post('/me/designs/:id/duplicate', requireCustomer, async (req, res) => {
  const d = await ownDesign(req.params.id, req.customerId);
  const { rows: [row] } = await pool.query(
    `INSERT INTO designs (customer_id, product_id, name, color_name, color_hex, size, config, preview_url, back_preview_url)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
    [req.customerId, d.product_id, `${d.name} (copy)`.slice(0, 60), d.color_name, d.color_hex, d.size, d.config,
      copyUpload(d.preview_url, 'front'), copyUpload(d.back_preview_url, 'back')]);
  res.status(201).json(await designJson(await ownDesign(row.id, req.customerId)));
});

// Deleting a design removes its previews and any uploaded artwork no other saved design uses.
// Orders are never affected: they use snapshots, which have their own copies of every file.
r.delete('/me/designs/:id', requireCustomer, async (req, res) => {
  const d = await ownDesign(req.params.id, req.customerId);
  const assetIds = [...new Set(designElements(d.config).filter((e) => e.source === 'upload' && e.assetId).map((e) => e.assetId))];
  const removed = [];
  await withTransaction(async (db) => {
    for (const id of assetIds) {
      if (await assetUsedByDesigns(db, req.customerId, id, d.id)) continue;
      const { rows: [a] } = await db.query('DELETE FROM design_assets WHERE id = $1 AND customer_id = $2 RETURNING file', [id, req.customerId]);
      if (a) removed.push(a.file);
    }
    await db.query('DELETE FROM designs WHERE id = $1 AND customer_id = $2', [d.id, req.customerId]);
  });
  removed.forEach(removeFile);
  removeFile(fileFromUrl(d.preview_url));
  removeFile(fileFromUrl(d.back_preview_url));
  res.json({ ok: true, removed_assets: removed.length });
});

// ---------- snapshots (design → bag) ----------
/**
 * Freezes the saved design for the bag: copies its config, previews and original artwork into
 * uploads/snapshots/<uuid>/. Returns everything the bag line needs. The snapshot is never modified afterwards.
 */
r.post('/me/designs/:id/snapshot', requireCustomer, async (req, res) => {
  const d = await ownDesign(req.params.id, req.customerId);
  const size = String(req.body?.size || d.size || '').toUpperCase();
  if (!d.product_id) throw httpError(409, 'This T-shirt is no longer available');
  const { rows: [variant] } = await pool.query(
    `SELECT v.id, v.size, v.stock, p.id AS product_id, p.title, p.slug, p.price, p.mrp, p.is_active, p.is_customizable
     FROM product_variants v JOIN products p ON p.id = v.product_id WHERE v.product_id = $1 AND v.size = $2`, [d.product_id, size]);
  if (!variant) throw httpError(400, 'Please select a size');
  if (!variant.is_active || !variant.is_customizable) throw httpError(409, 'This T-shirt is no longer available');
  if (variant.stock < 1) throw httpError(409, `Size ${size} is out of stock`);
  const used = surfacesUsed(d.config);
  if (!used.length) throw httpError(400, 'Add some text or artwork to your T-shirt first');

  const { pricing } = await getSetting('customizer');
  const uuid = crypto.randomUUID();
  const dir = path.join('snapshots', uuid);
  fs.mkdirSync(uploadPath(dir), { recursive: true });
  const copy = (url, name) => {
    const src = fileFromUrl(url);
    if (!src || !fs.existsSync(uploadPath(src))) return null;
    const file = path.join(dir, `${name}${path.extname(src)}`);
    fs.copyFileSync(uploadPath(src), uploadPath(file));
    return file;
  };

  let config = structuredClone(d.config);
  let k = 0;
  const lists = config.version >= 2 ? [config.elements] : SURFACES.map((s) => config.surfaces[s]?.elements || []);
  for (const list of lists) {
    for (const e of list) {
      if (e.type !== 'image' || e.source !== 'upload') continue;
      const file = copy(e.src, `art-${++k}`);
      if (!file) throw httpError(409, 'Some artwork in this design is missing. Please re-upload it.');
      e.file = file; e.src = urlOf(file);
    }
  }
  if (config.version >= 2) config = withPrintLayout(config, config.fit);
  const front = copy(d.preview_url, 'preview-front');
  const back = copy(d.back_preview_url, 'preview-back');
  const price = customizationPrice(config, pricing);
  const { rows: [snap] } = await pool.query(
    `INSERT INTO design_snapshots (uuid, design_id, customer_id, product_id, product_title, design_name, color_name, color_hex,
       config, surfaces, customization_price, preview_url, back_preview_url)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
    [uuid, d.id, req.customerId, d.product_id, variant.title, d.name, d.color_name, d.color_hex, config, used, price,
      front && urlOf(front), back && urlOf(back)]);

  res.status(201).json({
    snapshot: snap.uuid, design_id: d.id, design_name: d.name,
    variant_id: variant.id, product_id: variant.product_id, slug: variant.slug, title: variant.title, size: variant.size, stock: variant.stock,
    base_price: variant.price, customization_price: price, price: variant.price + price,
    color_name: d.color_name, color_hex: d.color_hex, surfaces: used,
    image: snap.preview_url, back_image: snap.back_preview_url,
  });
});

export default r;
