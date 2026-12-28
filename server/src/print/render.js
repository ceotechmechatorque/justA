// DTF print-file renderer.
// Builds the real print artwork for one surface of a design (text as vector paths, artwork at its original
// resolution) as SVG, then rasterises it at the requested DPI. No T-shirt, no background, no UI.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import opentype from 'opentype.js';
import { PDFDocument } from 'pdf-lib';
import {
  FONTS, SURFACE_LABELS, layoutText, fontVariant, elementSize, rotatedBounds, FAKE_ITALIC_SKEW, fakeBoldStroke, pxAt, MM_PER_INCH,
} from '../../../shared/design.js';
import { ZONE_REFERENCE } from '../../../shared/garment.js';
import { PANEL_REFERENCE } from '../../../shared/pattern.js';
import { stickerSvg } from '../stickers.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
sharp.cache(false);

// ---------- fonts ----------
function findFontDir(id) {
  let dir = path.resolve(__dirname, '../..');
  for (let i = 0; i < 4; i++) {
    const p = path.join(dir, 'node_modules', '@fontsource', id, 'files');
    if (fs.existsSync(p)) return p;
    dir = path.dirname(dir);
  }
  return null;
}

/** Absolute path of a font file like "montserrat-700-italic", or null if it isn't one of ours. */
export function fontPath(file) {
  const m = /^([a-z0-9-]+?)-(\d00)-(normal|italic)$/.exec(String(file));
  if (!m) return null;
  const font = FONTS.find((f) => f.id === m[1]);
  if (!font || !font.variants.includes(`${m[2]}-${m[3]}`)) return null;
  const dir = findFontDir(font.id);
  const p = dir && path.join(dir, `${font.id}-latin-${m[2]}-${m[3]}.woff`);
  return p && fs.existsSync(p) ? p : null;
}

const fontCache = new Map();
export function loadFont(file) {
  if (!fontCache.has(file)) {
    const p = fontPath(file);
    if (!p) throw new Error(`Font not available: ${file}`);
    const b = fs.readFileSync(p);
    fontCache.set(file, opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)));
  }
  return fontCache.get(file);
}

// ---------- SVG building ----------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n = (v) => Number(v.toFixed(4));

/** Size + bounds of every element (needs fonts for text). */
export function measure(el) {
  let layout = null;
  if (el.type === 'text') layout = layoutText(loadFont(fontVariant(el.fontFamily, el.bold, el.italic).file), el);
  const { w, h } = elementSize(el, layout);
  // Synthetic italic leans the text: widen the box by the skew.
  const v = el.type === 'text' ? fontVariant(el.fontFamily, el.bold, el.italic) : null;
  const extra = v?.fakeItalic ? Math.abs(Math.tan((FAKE_ITALIC_SKEW * Math.PI) / 180)) * h : 0;
  return { layout, w: w + extra, h, bounds: rotatedBounds(el.x, el.y, w + extra, h, Number(el.rotation) || 0) };
}

/**
 * resolveAsset(el) → { mime, buffer } for image elements.
 */
function elementSvg(el, m, resolveAsset) {
  const tf = `translate(${n(el.x)} ${n(el.y)}) rotate(${n(Number(el.rotation) || 0)})${el.flipX ? ' scale(-1 1)' : ''}`;
  const op = el.opacity != null && el.opacity < 1 ? ` opacity="${el.opacity}"` : '';
  if (el.type === 'text') {
    const v = fontVariant(el.fontFamily, el.bold, el.italic);
    const d = m.layout.paths.join(' ');
    if (!d) return '';
    const skew = v.fakeItalic ? ` transform="skewX(${FAKE_ITALIC_SKEW})"` : '';
    let out = `<g transform="${tf}"${op}><g${skew}>`;
    if (el.strokeWidth > 0) {
      out += `<path d="${d}" fill="${el.strokeColor}" stroke="${el.strokeColor}" stroke-width="${n(el.strokeWidth * 2)}" stroke-linejoin="round"/>`;
    }
    const bold = v.fakeBold ? ` stroke="${el.color}" stroke-width="${n(fakeBoldStroke(el.fontSize))}" stroke-linejoin="round"` : '';
    out += `<path d="${d}" fill="${el.color}"${bold}/></g></g>`;
    return out;
  }
  const asset = resolveAsset(el);
  if (!asset) return '';
  const w = Number(el.w); const h = w * Number(el.aspect || 1);
  const href = `data:${asset.mime};base64,${asset.buffer.toString('base64')}`;
  return `<g transform="${tf}"${op}><image href="${href}" x="${n(-w / 2)}" y="${n(-h / 2)}" width="${n(w)}" height="${n(h)}" preserveAspectRatio="none"/></g>`;
}

/**
 * Print artwork of one surface as SVG (units: mm).
 * settings: { canvas: 'print_area' | 'trim', margin_mm, mirror }
 */
export function buildSurfaceSvg(config, surface, settings, resolveAsset) {
  const area = config.printAreas?.[surface];
  const els = config.surfaces?.[surface]?.elements || [];
  if (!area || !els.length) return null;
  const measured = els.map((el) => ({ el, m: measure(el) }));

  // Artwork bounds, limited to the print area (anything outside it is not printed, same as the editor).
  let b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const { m } of measured) {
    b = { x0: Math.min(b.x0, m.bounds.x0), y0: Math.min(b.y0, m.bounds.y0), x1: Math.max(b.x1, m.bounds.x1), y1: Math.max(b.y1, m.bounds.y1) };
  }
  // Pattern-piece designs (version 3) print what lies on the piece: the outline is the edge of the fabric.
  // Version 1 designs had fixed print areas (anything outside was not printed). Version 2 designs print every
  // element whole; their zone frame is only the placement reference.
  const clip = config.version !== 2;
  if (clip) b = { x0: Math.max(0, b.x0), y0: Math.max(0, b.y0), x1: Math.min(area.w, b.x1), y1: Math.min(area.h, b.y1) };
  if (b.x1 <= b.x0 || b.y1 <= b.y0) return null;

  const margin = Math.max(0, Number(settings.margin_mm) || 0);
  let frame;
  if (settings.canvas === 'trim') frame = { x: b.x0 - margin, y: b.y0 - margin, w: b.x1 - b.x0 + margin * 2, h: b.y1 - b.y0 + margin * 2 };
  else {
    const x0 = Math.min(0, b.x0); const y0 = Math.min(0, b.y0);
    const x1 = Math.max(area.w, b.x1); const y1 = Math.max(area.h, b.y1);
    frame = { x: x0 - margin, y: y0 - margin, w: x1 - x0 + margin * 2, h: y1 - y0 + margin * 2 };
  }

  const body = measured.map(({ el, m }) => elementSvg(el, m, resolveAsset)).join('');
  const mirror = settings.mirror ? ` transform="translate(${n(frame.x * 2 + frame.w)} 0) scale(-1 1)"` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${n(frame.w)}mm" height="${n(frame.h)}mm" viewBox="${n(frame.x)} ${n(frame.y)} ${n(frame.w)} ${n(frame.h)}">`
    + (clip ? `<defs><clipPath id="printarea">${area.outline ? `<path d="${esc(area.outline)}"/>` : `<rect x="0" y="0" width="${area.w}" height="${area.h}"/>`}</clipPath></defs>` : '')
    + `<g${mirror}><g${clip ? ' clip-path="url(#printarea)"' : ''}>${body}</g></g></svg>`;

  return {
    surface, svg, widthMm: frame.w, heightMm: frame.h, area, free: !clip,
    // Where the artwork sits inside the print area — useful for the press operator.
    artwork: { x: b.x0, y: b.y0, w: b.x1 - b.x0, h: b.y1 - b.y0 },
    frame,
  };
}

/** Rasterise to a sharp pipeline at the given DPI (transparent background). */
function raster(built, dpi) {
  return sharp(Buffer.from(built.svg), { density: dpi, limitInputPixels: false, unlimited: true });
}

const ICC = { srgb: 'srgb', p3: 'p3' };

/**
 * Render one surface in one format. Returns { buffer, ext, mime, widthPx, heightPx }.
 * settings: { dpi, color_profile: 'srgb'|'p3'|'cmyk'|'none', tiff_compression, ... }
 */
export async function renderFormat(built, format, settings) {
  const dpi = Math.min(1200, Math.max(72, Number(settings.dpi) || 300));
  const widthPx = pxAt(built.widthMm, dpi); const heightPx = pxAt(built.heightMm, dpi);
  const profile = settings.color_profile || 'srgb';

  if (format === 'svg') {
    return { buffer: Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>\n${built.svg}`), ext: 'svg', mime: 'image/svg+xml', widthPx, heightPx };
  }

  let img = raster(built, dpi).resize(widthPx, heightPx, { fit: 'fill' }).ensureAlpha();
  if (format === 'png') {
    if (ICC[profile]) img = img.withIccProfile(ICC[profile]);
    const buffer = await img.withMetadata({ density: dpi }).png({ compressionLevel: 6, adaptiveFiltering: true }).toBuffer();
    return { buffer, ext: 'png', mime: 'image/png', widthPx, heightPx };
  }
  if (format === 'tiff') {
    // withIccProfile('cmyk') converts to CMYK (+alpha) and embeds the profile; xres/yres are pixels per mm.
    if (profile === 'cmyk') img = img.withIccProfile('cmyk');
    else if (ICC[profile]) img = img.withIccProfile(ICC[profile]);
    const buffer = await img
      .tiff({ compression: settings.tiff_compression === 'none' ? 'none' : 'lzw', xres: dpi / MM_PER_INCH, yres: dpi / MM_PER_INCH, resolutionUnit: 'inch' })
      .toBuffer();
    return { buffer, ext: 'tiff', mime: 'image/tiff', widthPx, heightPx };
  }
  if (format === 'pdf') {
    // Exact physical page size; the artwork is a 300-DPI (or chosen DPI) transparent PNG filling the page.
    if (ICC[profile]) img = img.withIccProfile(ICC[profile]);
    const png = await img.png({ compressionLevel: 6 }).toBuffer();
    const doc = await PDFDocument.create();
    doc.setTitle(`${SURFACE_LABELS[built.surface]} print file`);
    doc.setProducer('DTF export');
    const wPt = (built.widthMm / MM_PER_INCH) * 72; const hPt = (built.heightMm / MM_PER_INCH) * 72;
    const page = doc.addPage([wPt, hPt]);
    page.drawImage(await doc.embedPng(png), { x: 0, y: 0, width: wPt, height: hPt });
    return { buffer: Buffer.from(await doc.save()), ext: 'pdf', mime: 'application/pdf', widthPx, heightPx };
  }
  throw new Error(`Unknown format ${format}`);
}

/** Small transparent PNG of the artwork for on-screen previews. */
export async function renderPreview(built, maxPx = 900) {
  const dpi = Math.max(20, Math.min(150, (maxPx / Math.max(built.widthMm, built.heightMm)) * MM_PER_INCH));
  return raster(built, dpi).png().toBuffer();
}

// ---------- production sheet ----------
const CHECKER = '<pattern id="ck" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#fff"/><rect width="4" height="4" fill="#e6e6e6"/><rect x="4" y="4" width="4" height="4" fill="#e6e6e6"/></pattern>'
  // Darker board for light artwork (white text would vanish on the light one).
  + '<pattern id="ckd" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#4a4a4a"/><rect width="4" height="4" fill="#3c3c3c"/><rect x="4" y="4" width="4" height="4" fill="#3c3c3c"/></pattern>';

/** Average brightness (0–255) of the inked pixels of a PNG. */
async function inkBrightness(png) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let sum = 0; let wsum = 0;
  for (let i = 0; i < data.length; i += info.channels) {
    const a = data[i + 3] / 255;
    sum += a * (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]); wsum += a;
  }
  return wsum ? sum / wsum : 0;
}

/**
 * A one-page production preview: every surface's artwork on a transparency checkerboard with its real
 * print dimensions, placement on the garment, and the order/garment details. Returns a PNG buffer.
 */
/** Splits text into lines of at most n characters (for SVG, which does not wrap). */
function wrap(text, n) {
  const out = []; let line = '';
  for (const w of String(text).split(' ')) { if (line && (line + ' ' + w).length > n) { out.push(line); line = w; } else line = line ? line + ' ' + w : w; }
  if (line) out.push(line);
  return out;
}

export async function productionSheet({ title, lines = [], surfaces, settings, previews = [] }) {
  const W = 1600; const pad = 40;
  const colW = (W - pad * 2 - 30 * (Math.max(1, surfaces.length) - 1)) / Math.max(1, surfaces.length);
  const boxH = 620;
  const top = 150 + lines.length * 26;
  const H = top + boxH + 260;
  const dpi = Number(settings.dpi) || 300;

  const parts = [];
  for (const [i, s] of surfaces.entries()) {
    const x = pad + i * (colW + 30);
    const thumb = await renderPreview(s.built, 700);
    const meta = await sharp(thumb).metadata();
    const scale = Math.min((colW - 60) / meta.width, (boxH - 120) / meta.height);
    const tw = meta.width * scale; const th = meta.height * scale;
    const tx = x + (colW - tw) / 2; const ty = top + 60 + (boxH - 120 - th) / 2;
    const b = s.built;
    const board = (await inkBrightness(thumb)) > 200 ? 'ckd' : 'ck';
    parts.push(`
      <text x="${x}" y="${top + 30}" font-size="24" font-weight="700">${esc(SURFACE_LABELS[s.surface].toUpperCase())}</text>
      <rect x="${x}" y="${top + 44}" width="${colW}" height="${boxH - 44}" fill="none" stroke="#ccc"/>
      <rect x="${tx}" y="${ty}" width="${tw}" height="${th}" fill="url(#${board})" stroke="#999" stroke-dasharray="6 4"/>
      <image href="data:image/png;base64,${thumb.toString('base64')}" x="${tx}" y="${ty}" width="${tw}" height="${th}"/>
      <line x1="${tx}" y1="${ty + th + 22}" x2="${tx + tw}" y2="${ty + th + 22}" stroke="#e1302a" stroke-width="2" marker-start="url(#a)" marker-end="url(#a)"/>
      <text x="${tx + tw / 2}" y="${ty + th + 46}" font-size="18" text-anchor="middle" fill="#e1302a">${b.widthMm.toFixed(1)} mm</text>
      <line x1="${tx - 18}" y1="${ty}" x2="${tx - 18}" y2="${ty + th}" stroke="#e1302a" stroke-width="2" marker-start="url(#a)" marker-end="url(#a)"/>
      <text x="${tx - 26}" y="${ty + th / 2}" font-size="18" text-anchor="middle" fill="#e1302a" transform="rotate(-90 ${tx - 26} ${ty + th / 2})">${b.heightMm.toFixed(1)} mm</text>
      <text x="${x}" y="${top + boxH + 34}" font-size="17">File: <tspan font-weight="700">${b.widthMm.toFixed(1)} × ${b.heightMm.toFixed(1)} mm</tspan> · ${pxAt(b.widthMm, dpi)} × ${pxAt(b.heightMm, dpi)} px @ ${dpi} DPI</text>
      <text x="${x}" y="${top + boxH + 60}" font-size="17">Artwork: ${b.artwork.w.toFixed(1)} × ${b.artwork.h.toFixed(1)} mm</text>
      <text x="${x}" y="${top + boxH + 86}" font-size="17">Placement: ${b.artwork.x.toFixed(1)} mm ${b.free || b.area.outline ? 'across' : 'from left'}, ${b.artwork.y.toFixed(1)} mm ${b.free || b.area.outline ? 'down' : 'from top'} · ${s.count} element(s)</text>
      ${wrap(b.area.outline ? `measured ${PANEL_REFERENCE[s.surface]}` : b.free ? `measured ${ZONE_REFERENCE[s.surface]}` : `of the ${b.area.w} × ${b.area.h} mm print area`, Math.floor(colW / 8.6)).map((t, k) => `<text x="${x}" y="${top + boxH + 110 + k * 22}" font-size="16" fill="#444">${esc(t)}</text>`).join('')}`);
  }
  const prevW = 150;
  const prevImgs = previews.map((p, i) => `<image href="data:image/png;base64,${p.toString('base64')}" x="${W - pad - (previews.length - i) * (prevW + 10)}" y="20" width="${prevW}" height="${prevW}" preserveAspectRatio="xMidYMid meet"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Arial, Helvetica, sans-serif" fill="#111">
    <defs>${CHECKER}<marker id="a" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10z" fill="#e1302a"/></marker></defs>
    <rect width="${W}" height="${H}" fill="#fff"/>
    <text x="${pad}" y="62" font-size="34" font-weight="700">${esc(title)}</text>
    ${lines.map((l, i) => `<text x="${pad}" y="${100 + i * 26}" font-size="19">${esc(l)}</text>`).join('')}
    ${prevImgs}
    ${parts.join('')}
    <text x="${pad}" y="${H - 30}" font-size="15" fill="#666">Settings: ${esc(settings.formats.join(', ').toUpperCase())} · ${dpi} DPI · colour ${esc(settings.color_profile)} · canvas ${settings.canvas === 'trim' ? 'trimmed to artwork' : 'full panel'} · margin ${settings.margin_mm} mm · ${settings.mirror ? 'MIRRORED' : 'not mirrored'}. Checkerboard = transparent (no ink).</text>
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}
