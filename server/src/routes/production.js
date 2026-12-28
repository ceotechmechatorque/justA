// Admin: Custom T-Shirt Orders, production status, DTF print-file export and print/customizer settings.
import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { ZipArchive } from 'archiver';
import sharp from 'sharp';
import { pool, withTransaction, httpError } from '../db.js';
import { requireAdmin, UPLOAD_DIR } from './admin.js';
import { uploadPath } from './designs.js';
import { buildSurfaceSvg, renderFormat, renderPreview, productionSheet, measure } from '../print/render.js';
import { stickerSvg } from '../stickers.js';
import {
  getSetting, saveSetting, cleanPrintSettings, cleanCustomizerSettings, renderHash, PRINT_FORMATS, COLOR_PROFILES,
} from '../settings.js';
import { SURFACES, SURFACE_LABELS, PRODUCTION_STATUSES, PRODUCTION_LABELS, pxAt, fontVariant } from '../../../shared/design.js';
import { ZONE_REFERENCE } from '../../../shared/garment.js';
import { PANEL_REFERENCE } from '../../../shared/pattern.js';

const r = Router();
r.use(requireAdmin);

export const STORAGE_DIR = path.resolve(UPLOAD_DIR, '../storage/print');
fs.mkdirSync(STORAGE_DIR, { recursive: true });

// ---------- settings ----------
r.get('/settings/print', async (_req, res) => {
  res.json({ settings: await getSetting('print'), formats: PRINT_FORMATS, color_profiles: COLOR_PROFILES });
});
r.put('/settings/print', async (req, res) => res.json({ settings: await saveSetting('print', cleanPrintSettings(req.body)) }));
r.get('/settings/customizer', async (_req, res) => res.json(await getSetting('customizer')));
r.put('/settings/customizer', async (req, res) => res.json(await saveSetting('customizer', cleanCustomizerSettings(req.body))));

// ---------- custom orders ----------
r.get('/custom-orders', async (req, res) => {
  const ps = PRODUCTION_STATUSES.includes(req.query.status) ? req.query.status : null;
  const { rows } = await pool.query(
    `SELECT o.id, o.order_number, o.customer_name, o.email, o.city, o.total, o.status, o.production_status, o.created_at,
            (SELECT sum(quantity)::int FROM order_items i WHERE i.order_id = o.id AND i.snapshot_id IS NOT NULL) AS custom_units,
            (SELECT json_agg(json_build_object('preview', s.preview_url, 'size', i.size, 'color', s.color_name, 'surfaces', s.surfaces) ORDER BY i.id)
               FROM order_items i JOIN design_snapshots s ON s.id = i.snapshot_id WHERE i.order_id = o.id) AS designs
     FROM orders o WHERE o.production_status IS NOT NULL AND ($1::text IS NULL OR o.production_status = $1)
     ORDER BY o.id DESC`, [ps]);
  const { rows: counts } = await pool.query(
    'SELECT production_status AS status, count(*)::int AS n FROM orders WHERE production_status IS NOT NULL GROUP BY 1');
  res.json({ items: rows, counts: Object.fromEntries(counts.map((c) => [c.status, c.n])) });
});

/** Resolves image elements of a snapshot to their stored original files. */
function snapshotAssetResolver(el) {
  if (el.source === 'sticker') {
    const svg = stickerSvg(el.sticker);
    return svg ? { mime: 'image/svg+xml', buffer: Buffer.from(svg) } : null;
  }
  if (!el.file) return null;
  const p = uploadPath(el.file);
  if (!fs.existsSync(p)) return null;
  const ext = path.extname(p).toLowerCase();
  const mime = el.mime || { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' }[ext];
  return { mime, buffer: fs.readFileSync(p) };
}

function describeElements(snapshot, surface) {
  return (snapshot.config.surfaces?.[surface]?.elements || []).map((el) => {
    const m = measure(el);
    const base = {
      id: el.id, type: el.type, x_mm: el.x, y_mm: el.y, width_mm: m.w, height_mm: m.h, rotation: el.rotation || 0,
      opacity: el.opacity ?? 1, flip: !!el.flipX,
    };
    if (el.type === 'text') {
      const v = fontVariant(el.fontFamily, el.bold, el.italic);
      return { ...base, text: el.text, font: v.font.name, font_size_mm: el.fontSize, color: el.color, bold: el.bold, italic: el.italic,
        align: el.align, outline: el.strokeWidth ? `${el.strokeWidth} mm ${el.strokeColor}` : null };
    }
    const dpi = el.source === 'upload' && el.pxW ? Math.round(el.pxW / (el.w / 25.4)) : null;
    return { ...base, source: el.source, sticker: el.sticker || null, src: el.src, effective_dpi: dpi };
  });
}

async function loadOrder(id) {
  const { rows: [o] } = await pool.query('SELECT * FROM orders WHERE id = $1', [Number(id)]);
  if (!o) throw httpError(404, 'Order not found');
  const { rows: items } = await pool.query(
    `SELECT i.*, s.id AS snapshot_id, s.uuid, s.design_id, s.design_name, s.color_name AS snap_color, s.color_hex, s.config, s.surfaces,
            s.preview_url, s.back_preview_url, s.product_title, s.customer_id AS snap_customer
     FROM order_items i LEFT JOIN design_snapshots s ON s.id = i.snapshot_id WHERE i.order_id = $1 ORDER BY i.id`, [o.id]);
  return { o, items };
}

r.get('/custom-orders/:id', async (req, res) => {
  const { o, items } = await loadOrder(req.params.id);
  const settings = await getSetting('print');
  const { rows: events } = await pool.query('SELECT status, note, created_at FROM production_events WHERE order_id = $1 ORDER BY id', [o.id]);
  const out = items.map((i, idx) => {
    if (!i.snapshot_id) return { id: i.id, title: i.title, size: i.size, quantity: i.quantity, price: i.price, image_url: i.image_url, custom: false };
    const surfaces = SURFACES.filter((s) => i.surfaces.includes(s)).map((s) => {
      const built = buildSurfaceSvg(i.config, s, settings, () => null);
      return {
        surface: s, label: SURFACE_LABELS[s], print_area: i.config.printAreas[s],
        free_placement: i.config.version >= 2,
        placement_ref: i.config.version === 3 ? PANEL_REFERENCE[s] : i.config.version === 2 ? ZONE_REFERENCE[s] : `of the ${i.config.printAreas[s].w} × ${i.config.printAreas[s].h} mm print area`,
        file_mm: built ? { w: built.widthMm, h: built.heightMm } : null,
        file_px: built ? { w: pxAt(built.widthMm, settings.dpi), h: pxAt(built.heightMm, settings.dpi) } : null,
        artwork_mm: built?.artwork || null,
        too_wide_for_film: built ? built.widthMm > settings.film_width_mm : false,
        elements: describeElements(i, s),
      };
    });
    return {
      id: i.id, line: idx + 1, title: i.title, size: i.size, quantity: i.quantity, price: i.price, customization_price: i.customization_price,
      custom: true, snapshot_id: i.snapshot_id, snapshot_uuid: i.uuid, design_id: i.design_id, design_name: i.design_name,
      product_title: i.product_title, color_name: i.snap_color, color_hex: i.color_hex,
      preview_url: i.preview_url, back_preview_url: i.back_preview_url, surfaces,
    };
  });
  res.json({ ...o, items: out, events, print_settings: settings, statuses: PRODUCTION_STATUSES, status_labels: PRODUCTION_LABELS });
});

// Production status. Keeps the general order status in step (dispatched → shipped, completed → delivered).
r.patch('/custom-orders/:id/production', async (req, res) => {
  const status = req.body?.status;
  const note = String(req.body?.note || '').slice(0, 300);
  if (!PRODUCTION_STATUSES.includes(status)) throw httpError(400, 'Invalid production status');
  const order = await withTransaction(async (db) => {
    const { rows: [o] } = await db.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [Number(req.params.id)]);
    if (!o || !o.production_status) throw httpError(404, 'Custom order not found');
    if (o.status === 'CANCELLED') throw httpError(400, 'This order was cancelled');
    const main = status === 'COMPLETED' ? 'DELIVERED' : status === 'DISPATCHED' ? 'SHIPPED'
      : o.status === 'PLACED' && status !== 'ORDER_RECEIVED' ? 'CONFIRMED' : o.status;
    const { rows: [u] } = await db.query('UPDATE orders SET production_status = $1, status = $2 WHERE id = $3 RETURNING *', [status, main, o.id]);
    if (status !== o.production_status) await db.query('INSERT INTO production_events (order_id, status, note) VALUES ($1,$2,$3)', [o.id, status, note]);
    return u;
  });
  res.json(order);
});

// ---------- print files ----------
async function snapshotById(id) {
  const { rows: [s] } = await pool.query(
    `SELECT s.*, (SELECT json_agg(json_build_object('order_number', o.order_number, 'size', i.size, 'quantity', i.quantity, 'customer', o.customer_name))
                  FROM order_items i JOIN orders o ON o.id = i.order_id WHERE i.snapshot_id = s.id) AS orders
     FROM design_snapshots s WHERE s.id = $1`, [Number(id)]);
  if (!s) throw httpError(404, 'Design not found');
  return s;
}

/** Renders (or reuses the cached) print file of one surface in one format. */
async function printFile(snapshot, surface, format, settings) {
  const hash = renderHash(settings);
  const { rows: [cached] } = await pool.query(
    'SELECT * FROM print_exports WHERE snapshot_id = $1 AND surface = $2 AND format = $3 AND settings_hash = $4',
    [snapshot.id, surface, format, hash]);
  if (cached && fs.existsSync(path.join(STORAGE_DIR, cached.file))) {
    return { buffer: fs.readFileSync(path.join(STORAGE_DIR, cached.file)), ext: path.extname(cached.file).slice(1), row: cached };
  }
  const built = buildSurfaceSvg(snapshot.config, surface, settings, snapshotAssetResolver);
  if (!built) throw httpError(404, `No artwork on the ${SURFACE_LABELS[surface] || surface}`);
  const out = await renderFormat(built, format, settings);
  const file = path.join(snapshot.uuid, `${surface}-${hash}.${out.ext}`);
  fs.mkdirSync(path.join(STORAGE_DIR, snapshot.uuid), { recursive: true });
  fs.writeFileSync(path.join(STORAGE_DIR, file), out.buffer);
  const { rows: [row] } = await pool.query(
    `INSERT INTO print_exports (snapshot_id, surface, format, settings_hash, file, width_px, height_px, width_mm, height_mm, dpi, bytes)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
     ON CONFLICT (snapshot_id, surface, format, settings_hash) DO UPDATE SET file = EXCLUDED.file, bytes = EXCLUDED.bytes, created_at = now()
     RETURNING *`,
    [snapshot.id, surface, format, hash, file, out.widthPx, out.heightPx, built.widthMm, built.heightMm, settings.dpi, out.buffer.length]);
  return { buffer: out.buffer, ext: out.ext, row };
}

const MIME = { png: 'image/png', tiff: 'image/tiff', pdf: 'application/pdf', svg: 'image/svg+xml', zip: 'application/zip' };
const safeName = (s) => String(s).replace(/[^\w.-]+/g, '_').replace(/^_+|_+$/g, '');
const fileBase = (orderNumber, line, surface) => safeName(`${String(orderNumber || 'design').replace('#', '')}-item${line}-${surface}`);

function sendFile(res, buffer, name, mime) {
  res.set({ 'Content-Type': mime, 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'no-store' }).send(buffer);
}

// Single surface: /print/:snapshotId/:surface?format=png&line=1&order=%231234
r.get('/print/:snapshotId/:surface', async (req, res) => {
  const surface = req.params.surface;
  if (!SURFACES.includes(surface)) throw httpError(400, 'Unknown print surface');
  const settings = await getSetting('print');
  const format = PRINT_FORMATS.includes(req.query.format) ? req.query.format : settings.formats[0];
  const s = await snapshotById(req.params.snapshotId);
  const f = await printFile(s, surface, format, settings);
  const order = s.orders?.[0]?.order_number;
  sendFile(res, f.buffer, `${fileBase(order, req.query.line || 1, surface)}.${f.ext}`, MIME[f.ext]);
});

// Transparent on-screen preview of the actual print artwork (not the T-shirt).
r.get('/print/:snapshotId/:surface/preview', async (req, res) => {
  const surface = req.params.surface;
  if (!SURFACES.includes(surface)) throw httpError(400, 'Unknown print surface');
  const settings = await getSetting('print');
  const s = await snapshotById(req.params.snapshotId);
  const built = buildSurfaceSvg(s.config, surface, settings, snapshotAssetResolver);
  if (!built) throw httpError(404, 'No artwork');
  res.set('Cache-Control', 'no-store').type('image/png').send(await renderPreview(built, 900));
});

async function sheetFor(order, item, settings) {
  const surfaces = SURFACES.filter((x) => item.surfaces.includes(x)).map((surface) => ({
    surface, built: buildSurfaceSvg(item.config, surface, settings, snapshotAssetResolver),
    count: item.config.surfaces[surface].elements.length,
  })).filter((x) => x.built);
  const previews = [];
  for (const url of [item.preview_url, item.back_preview_url]) {
    if (!url?.startsWith('/uploads/')) continue;
    const p = uploadPath(url.slice('/uploads/'.length));
    if (fs.existsSync(p)) previews.push(await sharp(p).resize(300, 300, { fit: 'inside' }).png().toBuffer()); // the SVG renderer does not draw WebP
  }
  return productionSheet({
    title: `ORDER ${order?.order_number || ''} · ITEM ${item.line} · ${item.design_name}`,
    lines: [
      `Garment: ${item.product_title} · Colour: ${item.snap_color || item.color_name} (${item.color_hex}) · Size: ${item.size} · Qty: ${item.quantity}`,
      order ? `Customer: ${order.customer_name} · ${order.city} – ${order.pincode} · Placed ${new Date(order.created_at).toLocaleString('en-IN')}` : '',
    ].filter(Boolean),
    surfaces, settings, previews,
  });
}

r.get('/custom-orders/:id/items/:itemId/sheet', async (req, res) => {
  const { o, items } = await loadOrder(req.params.id);
  const idx = items.findIndex((i) => i.id === Number(req.params.itemId) && i.snapshot_id);
  if (idx < 0) throw httpError(404, 'Item not found');
  const settings = await getSetting('print');
  const png = await sheetFor(o, { ...items[idx], line: idx + 1 }, settings);
  if (req.query.download) sendFile(res, png, `${fileBase(o.order_number, idx + 1, 'production-preview')}.png`, 'image/png');
  else res.set('Cache-Control', 'no-store').type('image/png').send(png);
});

// Everything for an order in one ZIP: print files (all chosen formats), production sheets, originals, design data.
r.get('/custom-orders/:id/print.zip', async (req, res) => {
  const { o, items } = await loadOrder(req.params.id);
  const settings = await getSetting('print');
  const only = req.query.item ? Number(req.query.item) : null;
  const custom = items.map((i, idx) => ({ ...i, line: idx + 1 })).filter((i) => i.snapshot_id && (!only || i.id === only));
  if (!custom.length) throw httpError(404, 'No customized items in this order');

  // Render everything first so an error becomes a proper HTTP error, not a broken ZIP.
  const entries = [];
  for (const item of custom) {
    const folder = safeName(`item${item.line}-${item.design_name}-${item.size}-${item.snap_color}`);
    for (const surface of SURFACES.filter((x) => item.surfaces.includes(x))) {
      for (const format of settings.formats) {
        const f = await printFile({ id: item.snapshot_id, uuid: item.uuid, config: item.config }, surface, format, settings);
        entries.push({ buffer: f.buffer, name: `${folder}/${fileBase(o.order_number, item.line, surface)}.${f.ext}` });
      }
    }
    if (settings.include_sheet) entries.push({ buffer: await sheetFor(o, item, settings), name: `${folder}/production-preview.png` });
    if (settings.include_originals) {
      let k = 0;
      for (const surface of SURFACES) {
        for (const el of item.config.surfaces?.[surface]?.elements || []) {
          if (el.source !== 'upload' || !el.file) continue;
          const p = uploadPath(el.file);
          if (fs.existsSync(p)) entries.push({ buffer: fs.readFileSync(p), name: `${folder}/original-artwork/${surface}-${++k}${path.extname(p)}` });
        }
      }
    }
    entries.push({
      buffer: Buffer.from(JSON.stringify({
        order: o.order_number, item: item.line, design: item.design_name, garment: item.product_title, size: item.size,
        quantity: item.quantity, colour: { name: item.snap_color, hex: item.color_hex }, print_settings: settings,
        surfaces: Object.fromEntries(item.surfaces.map((s) => [s, { print_area_mm: item.config.printAreas[s], elements: describeElements(item, s) }])),
      }, null, 2)),
      name: `${folder}/design.json`,
    });
  }

  res.set({
    'Content-Type': MIME.zip, 'Cache-Control': 'no-store',
    'Content-Disposition': `attachment; filename="${safeName(`${o.order_number.replace('#', '')}-print-files${only ? `-item${custom[0].line}` : ''}`)}.zip"`,
  });
  const zip = new ZipArchive({ zlib: { level: 6 } });
  zip.on('error', (e) => res.destroy(e));
  zip.pipe(res);
  for (const e of entries) zip.append(e.buffer, { name: e.name });
  await zip.finalize();
});

export default r;
