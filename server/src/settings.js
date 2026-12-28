// Admin-editable settings stored in the `settings` table.
import crypto from 'node:crypto';
import { pool } from './db.js';
import { DEFAULT_PRICING, SURFACES } from '../../shared/design.js';

export const PRINT_FORMATS = ['png', 'tiff', 'pdf', 'svg'];
export const COLOR_PROFILES = ['srgb', 'p3', 'cmyk', 'none'];

// DTF export defaults. Every DTF printer / RIP is different, so all of this is editable in the admin console.
export const DEFAULT_PRINT_SETTINGS = {
  formats: ['png'],          // which files go into downloads / ZIP
  dpi: 300,
  color_profile: 'srgb',     // srgb | p3 | cmyk (TIFF only) | none
  canvas: 'trim',            // trim: cropped to the artwork | print_area: full garment panel (keeps placement)
  margin_mm: 0,              // transparent margin around the canvas
  mirror: false,             // flip horizontally (only if your RIP/film needs it)
  tiff_compression: 'lzw',   // lzw | none
  film_width_mm: 580,        // your film roll width — warns if a print file is wider
  include_originals: true,   // add customers' original uploaded artwork to the ZIP
  include_sheet: true,       // add the production preview sheet to the ZIP
};

export const DEFAULT_CUSTOMIZER_SETTINGS = { pricing: DEFAULT_PRICING };

export async function getSetting(key) {
  const { rows: [row] } = await pool.query('SELECT value FROM settings WHERE key = $1', [key]);
  const defaults = key === 'print' ? DEFAULT_PRINT_SETTINGS : DEFAULT_CUSTOMIZER_SETTINGS;
  return { ...defaults, ...(row?.value || {}) };
}

export async function saveSetting(key, value) {
  await pool.query(
    `INSERT INTO settings (key, value, updated_at) VALUES ($1, $2, now())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`, [key, value]);
  return getSetting(key);
}

const clamp = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

export function cleanPrintSettings(b = {}) {
  const d = DEFAULT_PRINT_SETTINGS;
  const formats = (Array.isArray(b.formats) ? b.formats : []).filter((f) => PRINT_FORMATS.includes(f));
  return {
    formats: formats.length ? [...new Set(formats)] : d.formats,
    dpi: Math.round(clamp(b.dpi, 72, 1200, d.dpi)),
    color_profile: COLOR_PROFILES.includes(b.color_profile) ? b.color_profile : d.color_profile,
    canvas: b.canvas === 'print_area' ? 'print_area' : 'trim',
    margin_mm: clamp(b.margin_mm, 0, 50, 0),
    mirror: !!b.mirror,
    tiff_compression: b.tiff_compression === 'none' ? 'none' : 'lzw',
    film_width_mm: clamp(b.film_width_mm, 100, 2000, d.film_width_mm),
    include_originals: b.include_originals !== false,
    include_sheet: b.include_sheet !== false,
  };
}

export function cleanCustomizerSettings(b = {}) {
  const pricing = {};
  for (const s of SURFACES) pricing[s] = Math.round(clamp(b.pricing?.[s], 0, 100000, DEFAULT_PRICING[s]));
  return { pricing };
}

/** Settings that change the pixels of a print file (cache key). */
export function renderHash(s) {
  const { dpi, color_profile, canvas, margin_mm, mirror, tiff_compression } = s;
  return crypto.createHash('sha1').update(JSON.stringify({ dpi, color_profile, canvas, margin_mm, mirror, tiff_compression, v: 1 })).digest('hex').slice(0, 12);
}
