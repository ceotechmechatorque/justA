// T-shirt sewing pattern: the flat pieces (front, back, two sleeves) the shirt is cut from.
//
// Shared by
//   - the 3D mockups (storefront/scripts/prep-mockups.mjs): every point of each 3D shirt model is given its place
//     on the flat pieces (texture coordinates), so a design painted on the pieces shows on the model;
//   - the studio's 2D editor: designs are placed on the flat pieces, exactly as they are printed and sewn;
//   - the print server: print files are the flat pieces' artwork at real size.
//
// Units: millimetres, size L. Each piece's coordinates: x to the right, y down, origin at the top-left corner of
// its bounding box, seen from the outside of the shirt (front from the front, back from behind, sleeves from the
// side they are on). "L"/"R" in edge names mean the wearer's left/right.

const FITS = {
  oversized: {
    neckHalf: 100, frontNeckDrop: 100, backNeckDrop: 26,
    shoulderX: 285, shoulderDrop: 42,
    armholeCtl: [[283, 150], [285, 262]], armpitX: 300, armpitY: 300,
    hemHalf: 306, frontLen: 740, backLen: 740,
    capH: 88, capEase: 12, sleeveLen: 250, sleeveHemHalf: 214,
  },
  regular: {
    neckHalf: 92, frontNeckDrop: 92, backNeckDrop: 22,
    shoulderX: 228, shoulderDrop: 48,
    armholeCtl: [[214, 135], [222, 212]], armpitX: 262, armpitY: 238,
    hemHalf: 264, frontLen: 710, backLen: 710,
    capH: 118, capEase: 14, sleeveLen: 235, sleeveHemHalf: 178,
  },
};

export const PANELS = ['front', 'back', 'left_sleeve', 'right_sleeve'];
export const PANEL_LABELS = { front: 'Front', back: 'Back', left_sleeve: 'Left sleeve', right_sleeve: 'Right sleeve' };

// ---------- small geometry helpers ----------
const lerp = (a, b, t) => a + (b - a) * t;
function cubic(p0, p1, p2, p3, n = 40) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n; const u = 1 - t;
    out.push([
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ]);
  }
  return out;
}
const line = (a, b, n = 2) => Array.from({ length: n + 1 }, (_, i) => [lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)]);
export function polyLength(pts) {
  let l = 0;
  for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return l;
}
/** Evenly spaced points along a polyline (n segments, n + 1 points, both ends kept). */
export function resamplePoly(pts, n) {
  const L = polyLength(pts); const out = [pts[0]];
  let seg = 0; let acc = 0;
  for (let k = 1; k < n; k++) {
    const target = (L * k) / n;
    while (seg < pts.length - 2 && acc + Math.hypot(pts[seg + 1][0] - pts[seg][0], pts[seg + 1][1] - pts[seg][1]) < target) {
      acc += Math.hypot(pts[seg + 1][0] - pts[seg][0], pts[seg + 1][1] - pts[seg][1]); seg++;
    }
    const sl = Math.hypot(pts[seg + 1][0] - pts[seg][0], pts[seg + 1][1] - pts[seg][1]) || 1;
    const t = Math.min(1, (target - acc) / sl);
    out.push([lerp(pts[seg][0], pts[seg + 1][0], t), lerp(pts[seg][1], pts[seg + 1][1], t)]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}
const mirror = (pts) => pts.map(([x, y]) => [-x, y]);

// ---------- pieces ----------
/**
 * Builds the pattern of a fit. Edges are polylines in a fixed direction:
 *   shoulder: neck → shoulder point · armhole: shoulder point → underarm · side: underarm → hem
 *   capFront/capBack: top of the sleeve cap → underarm corner · underFront/underBack: underarm corner → sleeve hem
 *   neck, hem: left to right as seen on the piece.
 * Pieces are built centred on x = 0, then shifted so the bounding box starts at (0, 0).
 */
function build(fitName) {
  const P = FITS[fitName] || FITS.regular;
  const body = (neckDrop, len) => {
    const neck = Array.from({ length: 41 }, (_, i) => { const t = (i / 40) * Math.PI; return [-P.neckHalf * Math.cos(t), neckDrop * Math.sin(t)]; });
    const shoulder = line([P.neckHalf, 0], [P.shoulderX, P.shoulderDrop], 8);
    const armhole = cubic([P.shoulderX, P.shoulderDrop], P.armholeCtl[0], P.armholeCtl[1], [P.armpitX, P.armpitY]);
    const side = line([P.armpitX, P.armpitY], [P.hemHalf, len], 12);
    const hem = line([-P.hemHalf, len], [P.hemHalf, len], 20);
    return { neck, shoulder, armhole, side, hem };
  };
  const f = body(P.frontNeckDrop, P.frontLen);
  const b = body(P.backNeckDrop, P.backLen);
  // Front, seen from the front: the wearer's left is on the right (+x).
  const front = {
    neck: f.neck, hem: f.hem,
    shoulderL: f.shoulder, armholeL: f.armhole, sideL: f.side,
    shoulderR: mirror(f.shoulder), armholeR: mirror(f.armhole), sideR: mirror(f.side),
    order: [['neck', 1], ['shoulderL', 1], ['armholeL', 1], ['sideL', 1], ['hem', -1], ['sideR', -1], ['armholeR', -1], ['shoulderR', -1]],
  };
  // Back, seen from behind: the wearer's left is on the left (-x).
  const back = {
    neck: b.neck, hem: b.hem,
    shoulderR: b.shoulder, armholeR: b.armhole, sideR: b.side,
    shoulderL: mirror(b.shoulder), armholeL: mirror(b.armhole), sideL: mirror(b.side),
    order: [['neck', 1], ['shoulderR', 1], ['armholeR', 1], ['sideR', 1], ['hem', -1], ['sideL', -1], ['armholeL', -1], ['shoulderL', -1]],
  };

  // Sleeve cap: its seam is as long as the armhole plus a little ease (bicep width solved to match).
  const armholeLen = polyLength(f.armhole);
  const capCurve = (half) => cubic([0, 0], [half * 0.45, 0], [half * 0.78, P.capH * 0.86], [half, P.capH]);
  let lo = 50; let hi = 500;
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (polyLength(capCurve(mid)) < armholeLen + P.capEase) lo = mid; else hi = mid; }
  const bicepHalf = (lo + hi) / 2;
  const cap = capCurve(bicepHalf);
  const under = line([bicepHalf, P.capH], [P.sleeveHemHalf, P.sleeveLen], 10);
  const sHem = line([-P.sleeveHemHalf, P.sleeveLen], [P.sleeveHemHalf, P.sleeveLen], 16);
  // Left sleeve seen from its outside (from the wearer's left): the front of the shirt is on the left (-x).
  const left_sleeve = {
    capFront: mirror(cap), capBack: cap, underFront: mirror(under), underBack: under, hem: sHem,
    order: [['capBack', 1], ['underBack', 1], ['hem', -1], ['underFront', -1], ['capFront', -1]],
  };
  // Right sleeve seen from its outside: the front is on the right (+x).
  const right_sleeve = {
    capFront: cap, capBack: mirror(cap), underFront: under, underBack: mirror(under), hem: sHem,
    order: [['capFront', 1], ['underFront', 1], ['hem', -1], ['underBack', -1], ['capBack', -1]],
  };

  const pieces = { front, back, left_sleeve, right_sleeve };
  const panels = {};
  for (const [name, pc] of Object.entries(pieces)) {
    // Outline: edges in order, each joined end to start (the shared corner appears once).
    const outline = [];
    for (const [e, dir] of pc.order) {
      const pts = dir > 0 ? pc[e] : [...pc[e]].reverse();
      for (let i = outline.length ? 1 : 0; i < pts.length; i++) outline.push(pts[i]);
    }
    outline.pop(); // closed: last point = first
    let x0 = Infinity; let y0 = Infinity; let x1 = -Infinity; let y1 = -Infinity;
    for (const [x, y] of outline) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const shift = (pts) => pts.map(([x, y]) => [Math.round((x - x0) * 100) / 100, Math.round((y - y0) * 100) / 100]);
    const edges = {};
    for (const [e] of pc.order) edges[e] = shift(pc[e]);
    panels[name] = { name, w: Math.round((x1 - x0) * 10) / 10, h: Math.round((y1 - y0) * 10) / 10, outline: shift(outline), edges, order: pc.order };
  }

  // Seams: pairs of edges sewn together (same direction).
  const seams = [
    ['front.shoulderL', 'back.shoulderL'], ['front.shoulderR', 'back.shoulderR'],
    ['front.sideL', 'back.sideL'], ['front.sideR', 'back.sideR'],
    ['front.armholeL', 'left_sleeve.capFront'], ['back.armholeL', 'left_sleeve.capBack'],
    ['front.armholeR', 'right_sleeve.capFront'], ['back.armholeR', 'right_sleeve.capBack'],
    ['left_sleeve.underFront', 'left_sleeve.underBack'], ['right_sleeve.underFront', 'right_sleeve.underBack'],
  ];

  // Texture atlas (mm): front and back side by side, the sleeves underneath.
  const gap = 30;
  const fr = panels.front; const bk = panels.back; const ls = panels.left_sleeve; const rs = panels.right_sleeve;
  const top = Math.max(fr.h, bk.h);
  const size = Math.ceil(Math.max(fr.w + bk.w + gap * 3, top + ls.h + gap * 3) / 10) * 10;
  const atlas = {
    size,
    rects: {
      front: { x: gap, y: gap },
      back: { x: gap * 2 + fr.w, y: gap },
      left_sleeve: { x: gap, y: gap * 2 + top },
      right_sleeve: { x: gap * 2 + ls.w, y: gap * 2 + top },
    },
  };
  return { fit: FITS[fitName] ? fitName : 'regular', params: P, panels, seams, atlas, bicepHalf };
}

const cache = new Map();
export function pattern(fitName) {
  const key = FITS[fitName] ? fitName : 'regular';
  if (!cache.has(key)) cache.set(key, build(key));
  return cache.get(key);
}

/** Is a point (mm, piece coordinates) inside a piece's outline? */
export function insidePanel(panel, x, y) {
  const o = panel.outline; let inside = false;
  for (let i = 0, j = o.length - 1; i < o.length; j = i++) {
    const [xi, yi] = o[i]; const [xj, yj] = o[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** SVG path data of a piece's outline (mm). */
export function panelPath(panel) {
  return `M${panel.outline.map(([x, y]) => `${x} ${y}`).join('L')}Z`;
}

/** Texture coordinates (0–1, v up) of a point on a piece. */
export function atlasUV(pat, panelName, x, y) {
  const r = pat.atlas.rects[panelName];
  return [(r.x + x) / pat.atlas.size, 1 - (r.y + y) / pat.atlas.size];
}

/** The piece and point (mm) for texture coordinates, or null outside every piece. */
export function fromAtlasUV(pat, u, v) {
  const ax = u * pat.atlas.size; const ay = (1 - v) * pat.atlas.size;
  for (const name of PANELS) {
    const r = pat.atlas.rects[name]; const p = pat.panels[name];
    const x = ax - r.x; const y = ay - r.y;
    if (x >= -2 && y >= -2 && x <= p.w + 2 && y <= p.h + 2) return { panel: name, x, y };
  }
  return null;
}

/** Where to measure placement from, in words, for the press operator. */
export const PANEL_REFERENCE = {
  front: 'on the flat front piece, from its left edge and down from the top of the shoulder',
  back: 'on the flat back piece, from its left edge (seen from behind) and down from the top of the shoulder',
  left_sleeve: 'on the flat left sleeve piece, from its left edge and down from the top of the sleeve cap',
  right_sleeve: 'on the flat right sleeve piece, from its left edge and down from the top of the sleeve cap',
};
