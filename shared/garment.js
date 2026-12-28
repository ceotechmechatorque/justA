// Garment geometry of the earlier 3D editor, kept so designs saved in that format (version 2) can still be
// converted and printed (shared/design.js, the print server).
//
// Units are metres, real size (a size-L tee). Origin: centre of the hem; +y up, +z towards the viewer
// (the front of the shirt), +x to the viewer's right = the wearer's LEFT.
//
// Designs are placed freely anywhere on the shirt. For printing, every element belongs to the zone its
// centre is in (front, back, left sleeve, right sleeve) and gets 2D print coordinates in that zone:
//   front / back : mm from the left side seam (as you look at that side) and from the top of the shoulder (HPS)
//   sleeves      : mm across the sleeve (front edge → back edge as you look at it) and down from the shoulder seam

export const FITS = {
  // Sleeves are flattened tubes: r0/r1 = half-width seen from the front (at the shoulder / at the cuff),
  // rz0/rz1 = half-width seen from the side. sleeveAngle = degrees below horizontal.
  // Oversized: dropped shoulders, sleeves hanging close to the body, boxy body.
  oversized: {
    W: 0.272, Dchest: 0.13, Dhem: 0.134, HPS: 0.765, hem: 0,
    shoulderX: 0.25, shoulderDrop: 0.07, armholeDepth: 0.26, armpitOut: 0.01,
    sleeveAngle: 64, sleeveLen: 0.28, r0: 0.045, r1: 0.036, rz0: 0.098, rz1: 0.09,
    neckRx: 0.092, neckRzF: 0.1, neckRzB: 0.066, neckZc: 0.004, rib: 0.021,
    dome: 4.1, ridgeZ: -0.02,
  },
  regular: {
    W: 0.255, Dchest: 0.112, Dhem: 0.106, HPS: 0.73, hem: 0,
    shoulderX: 0.226, shoulderDrop: 0.066, armholeDepth: 0.215, armpitOut: 0.006,
    sleeveAngle: 45, sleeveLen: 0.215, r0: 0.079, r1: 0.063, rz0: 0.07, rz1: 0.055,
    neckRx: 0.084, neckRzF: 0.094, neckRzB: 0.06, neckZc: 0.004, rib: 0.017,
    dome: 4.5, ridgeZ: -0.018,
  },
};

const v = (x, y, z) => [x, y, z];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

const cache = new Map();
/** All derived measurements of a fit. */
export function garment(fitName) {
  const key = FITS[fitName] ? fitName : 'regular';
  if (cache.has(key)) return cache.get(key);
  const f = FITS[key];
  const th = (f.sleeveAngle * Math.PI) / 180;
  const shoulderY = f.HPS - f.shoulderDrop;
  const armpitY = shoulderY - f.armholeDepth;
  const sides = {};
  for (const s of [1, -1]) {
    const SP = v(s * f.shoulderX, shoulderY, 0);             // shoulder point (top of the armhole seam)
    const a = v(s * Math.cos(th), -Math.sin(th), 0);          // sleeve direction (down the sleeve)
    const nu = v(s * Math.sin(th), Math.cos(th), 0);          // outer face of the sleeve
    const C0 = add(SP, mul(nu, -f.r0));                       // sleeve axis at the shoulder
    const B = add(C0, mul(a, f.sleeveLen));                    // sleeve axis at the cuff
    const Ap = v(s * (f.W + f.armpitOut), armpitY, 0);         // underarm end of the armhole seam
    const sv = sub(Ap, SP);
    const m = norm(v(s * -sv[1], s * sv[0], 0));              // armhole seam plane normal (points outwards)
    sides[s] = { s, SP, a, nu, C0, B, Ap, m, zone: s > 0 ? 'left_sleeve' : 'right_sleeve' };
  }
  const sleeveHalf = f.rz0; // half width of the sleeve seen from the side
  const g = {
    fit: key, ...f, shoulderY, armpitY, sides, sleeveHalf,
    frames: {
      front: { w: Math.round(f.W * 2000), h: Math.round((f.HPS - f.hem) * 1000) },
      back: { w: Math.round(f.W * 2000), h: Math.round((f.HPS - f.hem) * 1000) },
      left_sleeve: { w: Math.round(sleeveHalf * 2000), h: Math.round(f.sleeveLen * 1000) },
      right_sleeve: { w: Math.round(sleeveHalf * 2000), h: Math.round(f.sleeveLen * 1000) },
    },
  };
  cache.set(key, g);
  return g;
}

/** Which print zone a point on the shirt belongs to. p: [x, y, z] in metres. */
export function zoneOf(fitName, p) {
  const g = garment(fitName);
  const side = g.sides[p[0] >= 0 ? 1 : -1];
  if (dot(sub(p, side.SP), side.m) > 0) return side.zone;
  return p[2] >= 0 ? 'front' : 'back';
}

/** Print coordinates (mm) of a point inside a zone. */
export function zoneCoords(fitName, zone, p) {
  const g = garment(fitName);
  if (zone === 'front') return { x: (p[0] + g.W) * 1000, y: (g.HPS - p[1]) * 1000 };
  if (zone === 'back') return { x: (g.W - p[0]) * 1000, y: (g.HPS - p[1]) * 1000 };
  const side = g.sides[zone === 'left_sleeve' ? 1 : -1];
  const y = dot(sub(p, side.SP), side.a) * 1000;
  const x = side.s > 0 ? (g.sleeveHalf - p[2]) * 1000 : (p[2] + g.sleeveHalf) * 1000;
  return { x, y };
}

/** Ray (origin, direction) that hits the shirt at zone coordinates (mm). Inverse of zoneCoords. */
export function zoneRay(fitName, zone, x, y) {
  const g = garment(fitName);
  if (zone === 'front') return { origin: v(x / 1000 - g.W, g.HPS - y / 1000, 1), dir: v(0, 0, -1) };
  if (zone === 'back') return { origin: v(g.W - x / 1000, g.HPS - y / 1000, -1), dir: v(0, 0, 1) };
  const side = g.sides[zone === 'left_sleeve' ? 1 : -1];
  const z = side.s > 0 ? g.sleeveHalf - x / 1000 : x / 1000 - g.sleeveHalf;
  const base = add(add(side.SP, mul(side.a, y / 1000)), v(0, 0, z));
  return { origin: add(base, mul(side.nu, 0.4)), dir: mul(side.nu, -1) };
}

/** "Up" for artwork in a zone: world up on the body, towards the shoulder on sleeves. */
export function zoneUp(fitName, zone) {
  if (zone === 'front' || zone === 'back') return v(0, 1, 0);
  const side = garment(fitName).sides[zone === 'left_sleeve' ? 1 : -1];
  return mul(side.a, -1);
}

/**
 * Orientation of a flat print laid on the shirt at point p with surface normal n:
 * returns { right, up, normal } unit vectors (before the element's own rotation).
 */
export function surfaceFrame(fitName, zone, n) {
  const N = norm(n);
  let up = zoneUp(fitName, zone);
  let U = sub(up, mul(N, dot(up, N)));
  if (Math.hypot(...U) < 0.2) { // on top of the shoulder: let the artwork face the side it belongs to
    up = zone === 'back' ? v(0, 0, 1) : v(0, 0, -1);
    U = sub(up, mul(N, dot(up, N)));
  }
  U = norm(U);
  const R = norm([U[1] * N[2] - U[2] * N[1], U[2] * N[0] - U[0] * N[2], U[0] * N[1] - U[1] * N[0]]);
  return { right: R, up: U, normal: N };
}

export const ZONE_REFERENCE = {
  front: 'from the left side seam and down from the top of the shoulder (as you look at the front)',
  back: 'from the left side seam and down from the top of the shoulder (as you look at the back)',
  left_sleeve: 'across the sleeve and down from the shoulder seam (as you look at the sleeve)',
  right_sleeve: 'across the sleeve and down from the shoulder seam (as you look at the sleeve)',
};
