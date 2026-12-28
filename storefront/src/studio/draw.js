// Turns design elements into images (canvas textures) that are laid onto the 3D shirt.
// Text uses the same opentype.js layout as the print server, so the preview matches the printed transfer.
import {
  layoutText, fontVariant, elementSize, FAKE_ITALIC_SKEW, fakeBoldStroke, toLocal,
} from '../../../shared/design.js';
import { fontFor } from './fonts.js';

const layoutCache = new Map();
/** Cached text layout + Path2D for a text element (null until its font has loaded). */
export function textGeometry(el, onFont) {
  const font = fontFor(el, onFont);
  if (!font) return null;
  const v = fontVariant(el.fontFamily, el.bold, el.italic);
  const key = [v.file, el.text, el.fontSize, el.align, el.letterSpacing].join('|');
  let g = layoutCache.get(key);
  if (!g) {
    const L = layoutText(font, el);
    g = { ...L, path: new Path2D(L.paths.join(' ')), variant: v };
    if (layoutCache.size > 400) layoutCache.clear();
    layoutCache.set(key, g);
  }
  return g;
}

const ITALIC = Math.abs(Math.tan((FAKE_ITALIC_SKEW * Math.PI) / 180));

/** Element size in mm as printed (text needs its font; falls back to an estimate while loading). */
export function sizeOf(el, onFont) {
  if (el.type === 'text') {
    const g = textGeometry(el, onFont);
    if (!g) {
      const lines = String(el.text).split('\n');
      return { w: Math.max(...lines.map((l) => l.length)) * el.fontSize * 0.55, h: lines.length * el.fontSize * 1.15, loading: true };
    }
    const s = elementSize(el, g);
    return { w: s.w + (g.variant.fakeItalic ? ITALIC * s.h : 0), h: s.h };
  }
  return elementSize(el);
}

/**
 * Draws one element, unrotated, into a canvas that exactly covers its printed size.
 * Returns null if it can't be drawn yet (font or image still loading).
 */
export function elementCanvas(el, images, onFont, maxPx = 1600) {
  const { w, h, loading } = sizeOf(el, onFont);
  if (loading) return null;
  let img = null;
  if (el.type === 'image') {
    img = images.get(el.src);
    if (!img?.complete || !img.naturalWidth) return null;
  }
  const ppm = Math.min(14, maxPx / Math.max(w, h)); // pixels per mm
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(2, Math.ceil(w * ppm)); canvas.height = Math.max(2, Math.ceil(h * ppm));
  const ctx = canvas.getContext('2d');
  ctx.scale(canvas.width / w, canvas.height / h);
  ctx.translate(w / 2, h / 2);
  if (el.type === 'text') {
    const g = textGeometry(el, onFont);
    if (g.variant.fakeItalic) ctx.transform(1, 0, Math.tan((FAKE_ITALIC_SKEW * Math.PI) / 180), 1, 0, 0);
    ctx.lineJoin = 'round';
    if (el.strokeWidth > 0) {
      ctx.fillStyle = el.strokeColor; ctx.strokeStyle = el.strokeColor; ctx.lineWidth = el.strokeWidth * 2;
      ctx.fill(g.path); ctx.stroke(g.path);
    }
    ctx.fillStyle = el.color;
    ctx.fill(g.path);
    if (g.variant.fakeBold) { ctx.strokeStyle = el.color; ctx.lineWidth = fakeBoldStroke(el.fontSize); ctx.stroke(g.path); }
  } else {
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
  }
  return { canvas, w, h };
}

export function isDark(hex) {
  const n = parseInt(String(hex).slice(1), 16);
  const r = (n >> 16) & 255; const g = (n >> 8) & 255; const b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b < 128;
}

/**
 * Draws an element into a 2D context whose units are mm on its piece (x right, y down), at its position,
 * rotation, flip and opacity. Returns false if it can't be drawn yet (font or image still loading).
 */
export function drawElement(ctx, el, images, onFont, alpha = 1) {
  const { w, h, loading } = sizeOf(el, onFont);
  if (loading) return false;
  let img = null;
  if (el.type === 'image') {
    img = images.get(el.src);
    if (!img?.complete || !img.naturalWidth) return false;
  }
  ctx.save();
  ctx.translate(el.x, el.y);
  ctx.rotate(((Number(el.rotation) || 0) * Math.PI) / 180);
  if (el.flipX) ctx.scale(-1, 1);
  ctx.globalAlpha = (el.opacity ?? 1) * alpha;
  if (el.type === 'text') {
    const g = textGeometry(el, onFont);
    if (g.variant.fakeItalic) ctx.transform(1, 0, Math.tan((FAKE_ITALIC_SKEW * Math.PI) / 180), 1, 0, 0);
    ctx.lineJoin = 'round';
    if (el.strokeWidth > 0) {
      ctx.fillStyle = el.strokeColor; ctx.strokeStyle = el.strokeColor; ctx.lineWidth = el.strokeWidth * 2;
      ctx.fill(g.path); ctx.stroke(g.path);
    }
    ctx.fillStyle = el.color;
    ctx.fill(g.path);
    if (g.variant.fakeBold) { ctx.strokeStyle = el.color; ctx.lineWidth = fakeBoldStroke(el.fontSize); ctx.stroke(g.path); }
  } else {
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
  }
  ctx.restore();
  return true;
}

const piecePaths = new WeakMap();
/** Path2D of a pattern piece's outline (mm). */
export function piecePath(panel) {
  let p = piecePaths.get(panel);
  if (!p) { p = new Path2D(`M${panel.outline.map(([x, y]) => `${x} ${y}`).join('L')}Z`); piecePaths.set(panel, p); }
  return p;
}

/**
 * Paints the pattern pieces laid out as in pat.atlas (mm, current transform): the garment colour and every
 * element on its piece, cut at the piece's edge like the fabric. Used for the 3D shirt's texture and for the
 * flat editor. Returns false if something still has to load.
 * opts: { color, elements, images, onFont, background, ghost (alpha of the parts outside a piece), outline }
 */
export function paintPieces(ctx, pat, opts) {
  const { color, elements, images, onFont } = opts;
  let complete = true;
  for (const [zone, r] of Object.entries(pat.atlas.rects)) {
    const panel = pat.panels[zone];
    const path = piecePath(panel);
    const mine = elements.filter((e) => e.zone === zone);
    ctx.save();
    ctx.translate(r.x, r.y);
    if (opts.ghost && mine.length) for (const el of mine) drawElement(ctx, el, images, onFont, opts.ghost);
    ctx.save();
    ctx.fillStyle = color; ctx.fill(path);
    ctx.clip(path);
    if (opts.shade) opts.shade(ctx, panel);
    for (const el of mine) complete = drawElement(ctx, el, images, onFont) && complete;
    ctx.restore();
    if (opts.outline) opts.outline(ctx, panel, zone, path);
    ctx.restore();
  }
  return complete;
}

/** Element of a piece under a point (mm on that piece), topmost first. */
export function elementOnPiece(elements, zone, x, y, onFont, pad = 2) {
  for (let i = elements.length - 1; i >= 0; i--) {
    const e = elements[i];
    if (e.zone !== zone) continue;
    const s = sizeOf(e, onFont); const l = toLocal(e, x, y);
    if (Math.abs(l.x) <= s.w / 2 + pad && Math.abs(l.y) <= s.h / 2 + pad) return e;
  }
  return null;
}
