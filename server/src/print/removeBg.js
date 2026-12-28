// Background removal for uploaded artwork (studio "Remove background").
//
// Made for what people print on T-shirts: logos, graphics and photos on a plain or softly shaded background.
// The background colour is taken from the image's edges; everything connected to the edges that is close to it
// (or fades smoothly from it, for gradients and soft shadows) becomes transparent. Optionally the same colour is
// also cleared everywhere else (inside letters and closed shapes). The outline is softened and cleaned of the old
// background colour, so it prints without a halo. Runs on the full-resolution original, so the print file uses it.
// Busy photos (a person in a room) need an AI cut-out; this tells the customer when it finds no plain background.
import sharp from 'sharp';

const MAX_PIXELS = 40e6;

/** Perceptual-ish colour distance ("redmean"), 0 … ~765. */
function dist(r1, g1, b1, r2, g2, b2) {
  const rm = (r1 + r2) / 2; const dr = r1 - r2; const dg = g1 - g2; const db = b1 - b2;
  return Math.sqrt((2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db);
}

/** Most common colour along the image's edges (opaque pixels only), or null if the edges are already clear. */
function edgeColour(data, w, h) {
  const buckets = new Map();
  let opaque = 0; let total = 0;
  const visit = (x, y) => {
    const i = (y * w + x) * 4; total++;
    if (data[i + 3] < 200) return;
    opaque++;
    const k = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4);
    const b = buckets.get(k) || { n: 0, r: 0, g: 0, b: 0 };
    b.n++; b.r += data[i]; b.g += data[i + 1]; b.b += data[i + 2];
    buckets.set(k, b);
  };
  for (let x = 0; x < w; x++) { visit(x, 0); visit(x, h - 1); }
  for (let y = 1; y < h - 1; y++) { visit(0, y); visit(w - 1, y); }
  if (opaque < total * 0.25) return null;
  // the biggest bucket plus its neighbours (a background is rarely one exact colour)
  let best = null;
  for (const [k, b] of buckets) if (!best || b.n > best.b.n) best = { k, b };
  const [kr, kg, kb] = [best.k >> 8, (best.k >> 4) & 15, best.k & 15];
  const acc = { n: 0, r: 0, g: 0, b: 0 };
  for (const [k, b] of buckets) {
    if (Math.abs((k >> 8) - kr) <= 1 && Math.abs(((k >> 4) & 15) - kg) <= 1 && Math.abs((k & 15) - kb) <= 1) {
      acc.n += b.n; acc.r += b.r; acc.g += b.g; acc.b += b.b;
    }
  }
  return { r: acc.r / acc.n, g: acc.g / acc.n, b: acc.b / acc.n, share: acc.n / total };
}

/**
 * Removes the background of an image.
 * @param {Buffer} input  PNG / JPG / WEBP
 * @param {{ strength?: number, inside?: boolean }} opts  strength 1–100 (default 30); inside: also clear the
 *   background colour where it is enclosed by the artwork
 * @returns {Promise<{ png: Buffer, width: number, height: number, removed: number }>} removed = share of the
 *   image made transparent (0–1)
 */
export async function removeBackground(input, { strength = 30, inside = false } = {}) {
  const img = sharp(input, { limitInputPixels: MAX_PIXELS }).rotate().ensureAlpha();
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const n = w * h;
  const bg = edgeColour(data, w, h);
  if (!bg) {
    const err = new Error('This image already has a transparent background');
    err.status = 409; throw err;
  }
  const T = 12 + Math.max(1, Math.min(100, Number(strength) || 30)) * 4; // colour distance counted as background
  const d = new Float32Array(n);
  for (let p = 0, i = 0; p < n; p++, i += 4) d[p] = dist(data[i], data[i + 1], data[i + 2], bg.r, bg.g, bg.b);

  // 0 = artwork, 1 = background
  const mask = new Uint8Array(n);
  const queue = new Int32Array(n); let qh = 0; let qt = 0;
  const isBg = (p) => data[p * 4 + 3] < 16 || d[p] < T;
  const seed = (p) => { if (!mask[p] && isBg(p)) { mask[p] = 1; queue[qt++] = p; } };
  for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
  const joins = (p, from) => {
    if (isBg(p)) return true;
    // soft gradients and shadows: a small step from a background neighbour, still not far from the background
    const i = p * 4; const j = from * 4;
    return d[p] < T * 2.5 && dist(data[i], data[i + 1], data[i + 2], data[j], data[j + 1], data[j + 2]) < T * 0.22;
  };
  while (qh < qt) {
    const p = queue[qh++]; const x = p % w;
    if (x > 0 && !mask[p - 1] && joins(p - 1, p)) { mask[p - 1] = 1; queue[qt++] = p - 1; }
    if (x < w - 1 && !mask[p + 1] && joins(p + 1, p)) { mask[p + 1] = 1; queue[qt++] = p + 1; }
    if (p >= w && !mask[p - w] && joins(p - w, p)) { mask[p - w] = 1; queue[qt++] = p - w; }
    if (p < n - w && !mask[p + w] && joins(p + w, p)) { mask[p + w] = 1; queue[qt++] = p + w; }
  }
  if (inside) for (let p = 0; p < n; p++) if (!mask[p] && d[p] < T * 0.85) mask[p] = 1;

  // Output: background clear. The outline (artwork pixels up to 2 px from the background) is a mix of the artwork
  // colour and the old background: its transparency is how far it is from the background compared with the solid
  // artwork just inside it, and the background colour is taken out of it, so no light or dark halo is printed.
  const ring = new Uint8Array(n); // 1 or 2: distance to the background, for artwork pixels near it
  const near = (p, level) => {
    const x = p % w;
    return (x > 0 && level(p - 1)) || (x < w - 1 && level(p + 1)) || (p >= w && level(p - w)) || (p < n - w && level(p + w));
  };
  for (let p = 0; p < n; p++) if (!mask[p] && near(p, (q) => mask[q])) ring[p] = 1;
  for (let p = 0; p < n; p++) if (!mask[p] && !ring[p] && near(p, (q) => ring[q] === 1)) ring[p] = 2;
  const out = Buffer.from(data);
  let removed = 0;
  for (let p = 0; p < n; p++) {
    const i = p * 4;
    if (mask[p]) { out[i + 3] = 0; removed++; continue; }
    if (!ring[p]) continue;
    // the solid artwork colour nearby: the inner pixel (not on the outline) that differs most from the background
    const x = p % w; const y = (p - x) / w; let ref = -1;
    for (let dy = -3; dy <= 3; dy++) {
      const yy = y + dy; if (yy < 0 || yy >= h) continue;
      for (let dx = -3; dx <= 3; dx++) {
        const xx = x + dx; if (xx < 0 || xx >= w) continue;
        const q = yy * w + xx;
        if (!mask[q] && !ring[q] && (ref < 0 || d[q] > d[ref])) ref = q;
      }
    }
    const a = ref >= 0 ? Math.min(1, d[p] / Math.max(1, d[ref])) : Math.min(1, Math.max(0.15, d[p] / (T * 3)));
    if (a >= 0.98) continue;
    if (a < 0.06) { out[i + 3] = 0; continue; }
    out[i] = Math.max(0, Math.min(255, Math.round((data[i] - (1 - a) * bg.r) / a)));
    out[i + 1] = Math.max(0, Math.min(255, Math.round((data[i + 1] - (1 - a) * bg.g) / a)));
    out[i + 2] = Math.max(0, Math.min(255, Math.round((data[i + 2] - (1 - a) * bg.b) / a)));
    out[i + 3] = Math.round(Math.min(data[i + 3], 255 * a));
  }
  const png = await sharp(out, { raw: { width: w, height: h, channels: 4 } }).png({ compressionLevel: 6 }).toBuffer();
  return { png, width: w, height: h, removed: removed / n };
}
