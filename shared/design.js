// Shared by the storefront studio (3D editor) and the server (print export).
// Keeping layout maths in one place means the printed artwork is built exactly like the editor preview.
//
// Designs (config version 3) are one list of elements placed on the shirt's flat pattern pieces (pattern.js),
// the way the garment is cut and the way the 3D shirt is textured. Each element has
//   zone              the piece: front, back, left_sleeve or right_sleeve
//   x, y              its centre on that piece (mm, from the piece's left edge and its top, seen from outside)
//   rotation          degrees, clockwise
// For printing, elements are grouped by piece into config.surfaces[zone].elements and config.printAreas[zone]
// (the piece: width, height and outline; anything outside the outline is not on the fabric).
// Older designs: version 2 (anchored on the earlier 3D model) and version 1 (fixed print areas). Ordered
// designs are kept exactly as they were ordered and still print with their own layout.
import { garment } from './garment.js';
import { pattern, panelPath } from './pattern.js';

export const SURFACES = ['front', 'back', 'left_sleeve', 'right_sleeve'];
export const SURFACE_LABELS = { front: 'Front', back: 'Back', left_sleeve: 'Left sleeve', right_sleeve: 'Right sleeve' };

// Maximum printable area per surface (mm). Products can override these in custom_config.printAreas.
export const DEFAULT_PRINT_AREAS = {
  front: { w: 300, h: 400 },
  back: { w: 300, h: 420 },
  left_sleeve: { w: 90, h: 90 },
  right_sleeve: { w: 90, h: 90 },
};

export const DEFAULT_COLORS = [
  { name: 'White', hex: '#f5f5f2' },
  { name: 'Black', hex: '#1b1b1d' },
  { name: 'Heather Grey', hex: '#b9babd' },
  { name: 'Navy', hex: '#1f2a44' },
  { name: 'Olive', hex: '#5b5f3f' },
  { name: 'Maroon', hex: '#5e1f2a' },
  { name: 'Sand', hex: '#d8c7a6' },
  { name: 'Sky Blue', hex: '#9cc3e0' },
];

// Customization charges per printed surface (₹). Admin can change them; these are the defaults.
export const DEFAULT_PRICING = { front: 199, back: 199, left_sleeve: 79, right_sleeve: 79 };

// Self-hosted fonts (served by the API from @fontsource packages). Missing bold/italic variants are synthesised.
export const FONTS = [
  { id: 'montserrat', name: 'Montserrat', variants: ['400-normal', '700-normal', '400-italic', '700-italic'] },
  { id: 'poppins', name: 'Poppins', variants: ['400-normal', '700-normal', '400-italic', '700-italic'] },
  { id: 'anton', name: 'Anton', variants: ['400-normal'] },
  { id: 'bebas-neue', name: 'Bebas Neue', variants: ['400-normal'] },
  { id: 'oswald', name: 'Oswald', variants: ['400-normal', '700-normal'] },
  { id: 'playfair-display', name: 'Playfair Display', variants: ['400-normal', '700-normal', '400-italic', '700-italic'] },
  { id: 'abril-fatface', name: 'Abril Fatface', variants: ['400-normal'] },
  { id: 'bungee', name: 'Bungee', variants: ['400-normal'] },
  { id: 'permanent-marker', name: 'Permanent Marker', variants: ['400-normal'] },
  { id: 'pacifico', name: 'Pacifico', variants: ['400-normal'] },
  { id: 'lobster', name: 'Lobster', variants: ['400-normal'] },
  { id: 'caveat', name: 'Caveat', variants: ['400-normal', '700-normal'] },
  { id: 'roboto-mono', name: 'Roboto Mono', variants: ['400-normal', '700-normal', '400-italic', '700-italic'] },
  { id: 'press-start-2p', name: 'Press Start 2P', variants: ['400-normal'] },
];
export const DEFAULT_FONT = 'montserrat';

/** Which font file to use for a text element, and which styles must be synthesised. */
export function fontVariant(fontId, bold, italic) {
  const f = FONTS.find((x) => x.id === fontId) || FONTS.find((x) => x.id === DEFAULT_FONT);
  const want = `${bold ? 700 : 400}-${italic ? 'italic' : 'normal'}`;
  if (f.variants.includes(want)) return { font: f, file: `${f.id}-${want}`, fakeBold: false, fakeItalic: false };
  const weightOnly = `${bold ? 700 : 400}-normal`;
  if (f.variants.includes(weightOnly)) return { font: f, file: `${f.id}-${weightOnly}`, fakeBold: false, fakeItalic: !!italic };
  const italicOnly = `400-${italic ? 'italic' : 'normal'}`;
  if (f.variants.includes(italicOnly)) return { font: f, file: `${f.id}-${italicOnly}`, fakeBold: !!bold, fakeItalic: false };
  return { font: f, file: `${f.id}-400-normal`, fakeBold: !!bold, fakeItalic: !!italic };
}

export const FAKE_ITALIC_SKEW = -12; // degrees (skewX)
export const fakeBoldStroke = (fontSize) => fontSize * 0.045; // mm
export const LINE_HEIGHT = 1.15;

/**
 * Lay out a text element with an opentype.js font. Returns line paths relative to the element centre.
 * Used by the editor (canvas Path2D) and the exporter (SVG path) so both are identical.
 */
export function layoutText(otFont, el) {
  const size = Math.max(1, Number(el.fontSize) || 20);
  const lines = String(el.text ?? '').split('\n');
  const upm = otFont.unitsPerEm;
  const asc = (otFont.ascender / upm) * size;
  const desc = (-otFont.descender / upm) * size;
  const lh = size * LINE_HEIGHT;
  const spacing = Number(el.letterSpacing) || 0; // mm between letters
  const widths = lines.map((l) => {
    const w = otFont.getAdvanceWidth(l, size, { kerning: true });
    return w + Math.max(0, l.length - 1) * spacing;
  });
  const width = Math.max(1, ...widths);
  const height = asc + desc + lh * (lines.length - 1);
  const top = -height / 2;
  const align = el.align || 'center';
  const paths = lines.map((l, i) => {
    const lw = widths[i];
    const x0 = align === 'left' ? -width / 2 : align === 'right' ? width / 2 - lw : -lw / 2;
    const baseline = top + asc + i * lh;
    if (!spacing) return otFont.getPath(l, x0, baseline, size, { kerning: true }).toPathData(3);
    // Manual letter spacing: place glyph by glyph.
    let x = x0; let d = '';
    for (const ch of l) {
      d += otFont.getPath(ch, x, baseline, size).toPathData(3);
      x += otFont.getAdvanceWidth(ch, size) + spacing;
    }
    return d;
  });
  return { width, height, paths: paths.filter(Boolean) };
}

/** Width/height (mm) of an element before rotation. Text needs the layout result. */
export function elementSize(el, textLayout) {
  if (el.type === 'text') {
    const v = fontVariant(el.fontFamily, el.bold, el.italic);
    const pad = (Number(el.strokeWidth) || 0) + (v.fakeBold ? fakeBoldStroke(el.fontSize) : 0);
    return { w: (textLayout?.width || 10) + pad, h: (textLayout?.height || 10) + pad };
  }
  return { w: Number(el.w) || 50, h: (Number(el.w) || 50) * (Number(el.aspect) || 1) };
}

/** Axis-aligned bounds of a rotated element. */
export function rotatedBounds(cx, cy, w, h, deg) {
  const r = (deg * Math.PI) / 180;
  const c = Math.abs(Math.cos(r)); const s = Math.abs(Math.sin(r));
  const bw = w * c + h * s; const bh = w * s + h * c;
  return { x0: cx - bw / 2, y0: cy - bh / 2, x1: cx + bw / 2, y1: cy + bh / 2 };
}

/** Point (mm) into an element's local, unrotated frame (origin at its centre). */
export function toLocal(el, px, py) {
  const r = (-(Number(el.rotation) || 0) * Math.PI) / 180;
  const dx = px - el.x; const dy = py - el.y;
  return { x: dx * Math.cos(r) - dy * Math.sin(r), y: dx * Math.sin(r) + dy * Math.cos(r) };
}

export function printAreasFor(product) {
  return { ...DEFAULT_PRINT_AREAS, ...(product?.custom_config?.printAreas || {}) };
}

/** All elements of a design (older designs: flattened from their surfaces, with their zone). */
export function designElements(config) {
  if (config?.version >= 2) return config.elements || [];
  return SURFACES.flatMap((s) => (config?.surfaces?.[s]?.elements || []).map((e) => ({ ...e, zone: s })));
}

export function surfacesUsed(config) {
  const els = designElements(config);
  return SURFACES.filter((s) => els.some((e) => e.zone === s));
}

export function customizationPrice(config, pricing = DEFAULT_PRICING) {
  return surfacesUsed(config).reduce((sum, s) => sum + (Number(pricing[s]) || 0), 0);
}

export function emptyConfig() {
  return { version: 3, elements: [] };
}

/** The flat pieces of a fit as print areas: { w, h, outline } in mm. */
export function pieceAreas(fit) {
  const pat = pattern(fit);
  return Object.fromEntries(SURFACES.map((s) => [s, { w: Math.round(pat.panels[s].w * 10) / 10, h: Math.round(pat.panels[s].h * 10) / 10, outline: panelPath(pat.panels[s]) }]));
}

/** Converts an older design to pattern-piece placement (version 3). Positions are carried over proportionally. */
export function upgradeConfig(config, fit) {
  if (config?.version === 3) return config;
  const pieces = pieceAreas(fit);
  const strip = ({ anchor, ...e }) => e;
  if (config?.version === 2) {
    const frames = garment(config.fit || fit).frames;
    return {
      version: 3,
      elements: (config.elements || []).map((e) => {
        const z = SURFACES.includes(e.zone) ? e.zone : 'front';
        const f = frames[z]; const p = pieces[z];
        return { ...strip(e), zone: z, x: (Number(e.x) / f.w) * p.w, y: (Number(e.y) / f.h) * p.h };
      }),
    };
  }
  const old = config?.printAreas || DEFAULT_PRINT_AREAS;
  const elements = [];
  for (const s of SURFACES) {
    for (const e of config?.surfaces?.[s]?.elements || []) {
      const a = old[s] || DEFAULT_PRINT_AREAS[s]; const p = pieces[s];
      elements.push({ ...strip(e), zone: s, x: e.x + (p.w - a.w) / 2, y: e.y + (s.endsWith('sleeve') ? 60 : 110) });
    }
  }
  return { version: 3, elements };
}

/** Adds the per-piece print layout (surfaces + printAreas) used by the print renderer and the admin. */
export function withPrintLayout(config, fit) {
  const els = config.elements || [];
  const surfaces = Object.fromEntries(SURFACES.map((s) => [s, { elements: els.filter((e) => e.zone === s) }]));
  if (config.version === 2) return { ...config, fit: garment(fit).fit, printAreas: garment(fit).frames, surfaces };
  return { ...config, fit: pattern(fit).fit, printAreas: pieceAreas(fit), surfaces };
}

/** Clean up a design config coming from a client: known fields only, numbers clamped, zones from positions. */
export function sanitizeConfig(input, fit) {
  const src = upgradeConfig(input || emptyConfig(), fit);
  const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
  const color = (v, d) => (/^#[0-9a-f]{6}$/i.test(String(v)) ? String(v).toLowerCase() : d);
  const pieces = pieceAreas(fit);
  const elements = [];
  for (const e of (Array.isArray(src.elements) ? src.elements : []).slice(0, 60)) {
    const base = {
      id: String(e.id || '').replace(/[^\w-]/g, '').slice(0, 40) || Math.random().toString(36).slice(2, 10),
      rotation: num(e.rotation, -360, 360, 0), opacity: num(e.opacity, 0.05, 1, 1), flipX: !!e.flipX,
    };
    base.zone = SURFACES.includes(e.zone) ? e.zone : 'front';
    const pc = pieces[base.zone];
    base.x = Math.round(num(e.x, -300, pc.w + 300, pc.w / 2) * 10) / 10;
    base.y = Math.round(num(e.y, -300, pc.h + 300, pc.h / 3) * 10) / 10;
    if (e.type === 'text') {
      const text = String(e.text ?? '').replace(/\r/g, '').slice(0, 300);
      if (!text.trim()) continue;
      elements.push({
        ...base, type: 'text', text,
        fontFamily: FONTS.some((f) => f.id === e.fontFamily) ? e.fontFamily : DEFAULT_FONT,
        fontSize: num(e.fontSize, 3, 300, 30), color: color(e.color, '#000000'),
        bold: !!e.bold, italic: !!e.italic, align: ['left', 'center', 'right'].includes(e.align) ? e.align : 'center',
        letterSpacing: num(e.letterSpacing, 0, 50, 0),
        strokeColor: color(e.strokeColor, '#ffffff'), strokeWidth: num(e.strokeWidth, 0, 20, 0),
      });
    } else if (e.type === 'image') {
      const source = e.source === 'sticker' ? 'sticker' : 'upload';
      const item = { ...base, type: 'image', source, w: num(e.w, 3, 1000, 80), aspect: num(e.aspect, 0.01, 100, 1) };
      if (source === 'sticker') item.sticker = String(e.sticker || '').replace(/[^\w-]/g, '').slice(0, 40);
      else item.assetId = parseInt(e.assetId) || null;
      if (source === 'sticker' ? !item.sticker : !item.assetId) continue;
      elements.push(item);
    }
  }
  return withPrintLayout({ version: 3, elements }, fit);
}

export const PRODUCTION_STATUSES = ['ORDER_RECEIVED', 'DESIGN_PROCESSING', 'READY_FOR_PRINTING', 'PRINTING', 'DISPATCHED', 'COMPLETED'];
export const PRODUCTION_LABELS = {
  ORDER_RECEIVED: 'Order Received', DESIGN_PROCESSING: 'Design Processing', READY_FOR_PRINTING: 'Ready for Printing',
  PRINTING: 'Printing', DISPATCHED: 'Dispatched', COMPLETED: 'Completed',
};

export const MM_PER_INCH = 25.4;
export const pxAt = (mm, dpi) => Math.round((mm / MM_PER_INCH) * dpi);
