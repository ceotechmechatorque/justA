// Prepares the 3D T-shirt mockups (your own .glb models) for the customization studio.
//
//   node storefront/scripts/prep-mockups.mjs [folder with the .glb files]      (default: ../mockups next to the repo)
//
// For each model listed in MOCKUPS below it writes, into storefront/public/models/mockups/:
//   <id>.glb  — the model, unchanged
//   <id>.map  — what the studio needs to print on it: which triangles are the shirt (not the hanger or mannequin),
//               and where every corner of those triangles lies on the flat pattern pieces (shared/pattern.js),
//               as texture coordinates in the pattern atlas. The design is painted on the pieces, so it then lands
//               on the 3D shirt and bends with its folds.
//
// The models were made without our sewing pattern, so the pieces are projected onto them: the front and back are
// wrapped around the body (side seam to side seam), each sleeve is unrolled around its own axis. A few landmarks
// per model (top of the shoulder, hem, shoulder point, underarm, cuff) are measured below, in the model's own
// units, looking at it from the front (+z), for the wearer's left side (+x); the right side is the mirror image.
// After replacing a model, measure them again (a front-view plot of its vertices with a grid works well).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import { pattern, atlasUV } from '../../shared/pattern.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(process.argv[2] || path.join(here, '../../../mockups'));
const OUT = path.join(here, '../public/models/mockups');

export const MOCKUPS = [
  {
    id: 'oversized', file: 'oversized-t-shirt.glb', fit: 'oversized',
    top: 0.94, hem: -0.96, shoulder: [0.49, 0.78], underarm: [0.53, -0.27], cuff: [[0.87, -0.10], [0.54, -0.28]],
  },
  {
    id: 'crew-neck', file: 'white-crew-neck-t-shirt.glb', fit: 'regular',
    top: 0.945, hem: -0.95, shoulder: [0.49, 0.83], underarm: [0.50, 0.08], cuff: [[0.87, 0.19], [0.60, 0.06]],
  },
  {
    id: 'mannequin', file: 't-shirt-on-mannequin.glb', fit: 'regular',
    top: 0.75, hem: -0.585, shoulder: [0.40, 0.66], underarm: [0.41, 0.20], cuff: [[0.66, 0.24], [0.42, 0.19]],
    shirtY: [-0.62, 0.8], onFloor: true,
  },
  {
    id: 'hanger', file: 't-shirt-on-hanger.glb', fit: 'regular',
    top: 0.62, hem: -0.95, shoulder: [0.43, 0.52], underarm: [0.45, -0.10], cuff: [[0.66, 0.0], [0.45, -0.12]],
  },
];

// ---------- GLB reading ----------
function readGlb(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error(`${file} is not a .glb file`);
  const jl = b.readUInt32LE(12);
  const json = JSON.parse(b.subarray(20, 20 + jl).toString());
  const bin = b.subarray(20 + jl + 8);
  const acc = (i) => {
    const a = json.accessors[i]; const bv = json.bufferViews[a.bufferView];
    const n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    const T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array }[a.componentType];
    if (bv.byteStride && bv.byteStride !== n * T.BYTES_PER_ELEMENT) throw new Error('interleaved buffers are not supported');
    const off = bin.byteOffset + (bv.byteOffset || 0) + (a.byteOffset || 0);
    return new T(bin.buffer.slice(off, off + a.count * n * T.BYTES_PER_ELEMENT));
  };
  if (json.meshes.length !== 1 || json.meshes[0].primitives.length !== 1) throw new Error('expected one mesh with one primitive');
  const prim = json.meshes[0].primitives[0];
  const node = json.nodes.find((n) => n.mesh === 0) || {};
  if (node.matrix || node.rotation || node.scale || node.translation) throw new Error('node transforms are not supported');
  const image = (texIndex) => {
    const bv = json.bufferViews[json.images[json.textures[texIndex].source].bufferView];
    return bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);
  };
  const mat = json.materials[prim.material];
  return {
    pos: acc(prim.attributes.POSITION), nrm: acc(prim.attributes.NORMAL), uv: acc(prim.attributes.TEXCOORD_0),
    idx: acc(prim.indices), baseImage: image(mat.pbrMetallicRoughness.baseColorTexture.index),
  };
}

// ---------- helpers ----------
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const perp = (v, axis) => { const d = dot(v, axis); return [v[0] - axis[0] * d, v[1] - axis[1] * d, v[2] - axis[2] * d]; };

/** Half the width of a pattern piece at height y (mm), measured from its centre line. */
function halfWidth(panel, y) {
  const o = panel.outline; const yy = Math.min(panel.h - 0.01, Math.max(0.01, y));
  let m = 0;
  for (let i = 0, j = o.length - 1; i < o.length; j = i++) {
    const [xi, yi] = o[i]; const [xj, yj] = o[j];
    if ((yi > yy) !== (yj > yy)) m = Math.max(m, Math.abs(xi + ((yy - yi) * (xj - xi)) / (yj - yi) - panel.w / 2));
  }
  return m || panel.w / 2;
}

/** Arc length of the ellipse (a sin t, b cos t) from 0 to t. */
function ellipseArc(a, b, t) {
  const n = 24; const h = t / n; let s = 0;
  for (let i = 0; i <= n; i++) {
    const tt = i * h; const f = Math.hypot(a * Math.cos(tt), b * Math.sin(tt));
    s += f * (i === 0 || i === n ? 1 : i % 2 ? 4 : 2);
  }
  return Math.abs((s * h) / 3);
}

// ---------- one model ----------
async function prepare(m) {
  const g = readGlb(path.join(SRC, m.file));
  const pat = pattern(m.fit);
  const P = pat.panels;
  const nv = g.pos.length / 3; const nt = g.idx.length / 3;
  const V = (i) => [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]];

  // Colour of the texture at each vertex: the shirt is light and unsaturated; hangers and mannequins are not.
  const { data, info } = await sharp(g.baseImage).raw().toBuffer({ resolveWithObject: true });
  const texel = (i) => {
    const x = Math.min(info.width - 1, Math.max(0, Math.floor(g.uv[i * 2] * info.width)));
    const y = Math.min(info.height - 1, Math.max(0, Math.floor(g.uv[i * 2 + 1] * info.height)));
    const o = (y * info.width + x) * info.channels;
    return [data[o] / 255, data[o + 1] / 255, data[o + 2] / 255];
  };
  const isCloth = new Uint8Array(nv); const lum = new Float32Array(nv);
  for (let i = 0; i < nv; i++) {
    const c = texel(i); const mx = Math.max(...c); const mn = Math.min(...c);
    const l = (c[0] + c[1] + c[2]) / 3; const s = mx > 0 ? (mx - mn) / mx : 0;
    const y = g.pos[i * 3 + 1];
    const inY = !m.shirtY || (y >= m.shirtY[0] && y <= m.shirtY[1]);
    isCloth[i] = l >= 0.42 && s <= 0.25 && inY ? 1 : 0;
    lum[i] = 0.2126 * toLinear(c[0]) + 0.7152 * toLinear(c[1]) + 0.0722 * toLinear(c[2]);
  }
  const garmentTri = new Uint8Array(nt);
  for (let t = 0; t < nt; t++) {
    const k = isCloth[g.idx[t * 3]] + isCloth[g.idx[t * 3 + 1]] + isCloth[g.idx[t * 3 + 2]];
    garmentTri[t] = k >= 2 ? 1 : 0;
  }
  const clothLums = []; for (let i = 0; i < nv; i++) if (isCloth[i]) clothLums.push(lum[i]);
  clothLums.sort((a, b) => a - b);
  const refL = clothLums[Math.floor(clothLums.length * 0.6)];

  // ---- sleeves: the outer side of the armhole (a vertical plane through shoulder point and underarm, seen from the front)
  const [S, U] = [m.shoulder, m.underarm];
  let nrm = [U[1] - S[1], -(U[0] - S[0])]; if (nrm[0] < 0) nrm = [-nrm[0], -nrm[1]];
  const side = (p) => { // +1 left sleeve, -1 right sleeve, 0 body
    const sx = Math.sign(p[0]) || 1; const x = Math.abs(p[0]);
    if (p[1] < U[1] - 0.06) return 0;
    return (x - S[0]) * nrm[0] + (p[1] - S[1]) * nrm[1] > 0 ? sx : 0;
  };
  const vSide = new Int8Array(nv); for (let i = 0; i < nv; i++) vSide[i] = isCloth[i] ? side(V(i)) : 0;

  // Sleeve frames (left; the right one is mirrored): axis from the armhole to the middle of the cuff.
  const sleeveFrame = (sx) => {
    let A = [0, 0, 0]; let na = 0; let Cz = 0; let nc = 0;
    const cuffMid = [(m.cuff[0][0] + m.cuff[1][0]) / 2, (m.cuff[0][1] + m.cuff[1][1]) / 2];
    for (let i = 0; i < nv; i++) {
      if (vSide[i] !== sx) continue;
      const p = V(i); const x = Math.abs(p[0]);
      const d = (x - S[0]) * nrm[0] + (p[1] - S[1]) * nrm[1];
      if (d < 0.03) { A = [A[0] + x, A[1] + p[1], A[2] + p[2]]; na++; }
      if (Math.hypot(x - cuffMid[0], p[1] - cuffMid[1]) < 0.08) { Cz += p[2]; nc++; }
    }
    A = [A[0] / na, A[1] / na, A[2] / na];
    const C = [cuffMid[0], cuffMid[1], nc ? Cz / nc : A[2]];
    const axis = norm(sub(C, A));
    const up = norm(perp([0, 1, 0], axis));
    let fwd = norm(cross(axis, up)); if (fwd[2] < 0) fwd = fwd.map((v) => -v);
    const tS = dot(sub([S[0], S[1], A[2]], A), axis);
    const tC = dot(sub(C, A), axis);
    return { A, axis, up, fwd, tS, tC };
  };
  const SL = sleeveFrame(1); const SR = sleeveFrame(-1);
  const sleeveCoord = (p, sx) => { // piece mm + is the point's surface facing outwards?
    const f = sx > 0 ? SL : SR;
    const q = [Math.abs(p[0]), p[1], p[2]]; // the right sleeve is measured as its mirror image
    const v = sub(q, f.A);
    const t = dot(v, f.axis); const r = perp(v, f.axis);
    const theta = Math.atan2(dot(r, f.fwd), dot(r, f.up)); // 0 on top of the sleeve, > 0 towards the front
    const panel = P[sx > 0 ? 'left_sleeve' : 'right_sleeve'];
    const y = ((t - f.tS) / (f.tC - f.tS)) * pat.params.sleeveLen;
    const hw = halfWidth(panel, y);
    // Left sleeve seen from outside: the front is on the left. Right sleeve: on the right.
    const x = panel.w / 2 + (sx > 0 ? -1 : 1) * (theta / Math.PI) * hw;
    return { x, y, radial: norm(r), sx };
  };

  // ---- body: wrapped around elliptical horizontal slices (side seam to side seam)
  const BAND = 0.02; const y0 = m.hem - 0.05; const nb = Math.ceil((m.top + 0.1 - y0) / BAND);
  const bandOf = (y) => Math.min(nb - 1, Math.max(0, Math.floor((y - y0) / BAND)));
  const ext = Array.from({ length: nb }, () => ({ x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity, n: 0 }));
  for (let i = 0; i < nv; i++) {
    if (!isCloth[i] || vSide[i]) continue;
    const p = V(i); const e = ext[bandOf(p[1])];
    e.x0 = Math.min(e.x0, p[0]); e.x1 = Math.max(e.x1, p[0]); e.z0 = Math.min(e.z0, p[2]); e.z1 = Math.max(e.z1, p[2]); e.n++;
  }
  const bands = ext.map((e) => (e.n >= 6 ? { cx: (e.x0 + e.x1) / 2, cz: (e.z0 + e.z1) / 2, a: (e.x1 - e.x0) / 2, b: (e.z1 - e.z0) / 2 } : null));
  for (let i = 0; i < nb; i++) { // slices without shirt: copy the nearest one; then smooth
    if (bands[i]) continue;
    let j = 1; while (!bands[i - j] && !bands[i + j] && j < nb) j++;
    bands[i] = { ...(bands[i - j] || bands[i + j]) };
  }
  const sm = bands.map((_, i) => {
    const acc = { cx: 0, cz: 0, a: 0, b: 0 }; let n = 0;
    for (let k = -2; k <= 2; k++) { const q = bands[i + k]; if (!q) continue; for (const key in acc) acc[key] += q[key]; n++; }
    for (const key in acc) acc[key] /= n;
    return acc;
  });
  // Front/back split: halfway between the front and back layers of the shirt at each spot (seen from the front),
  // so flat or folded shirts (on a hanger) are split right even where they are not symmetric.
  const CELL = 0.025; const cellX0 = -1.5; const GW = Math.ceil(3 / CELL); const GH = Math.ceil((m.top + 0.1 - y0) / CELL) + 1;
  const zlo = new Float32Array(GW * GH).fill(Infinity); const zhi = new Float32Array(GW * GH).fill(-Infinity);
  const cellOf = (x, y) => [Math.min(GW - 1, Math.max(0, Math.floor((x - cellX0) / CELL))), Math.min(GH - 1, Math.max(0, Math.floor((y - y0) / CELL)))];
  for (let i = 0; i < nv; i++) {
    if (!isCloth[i] || vSide[i]) continue;
    const p = V(i); const [cx, cy] = cellOf(p[0], p[1]); const k = cy * GW + cx;
    zlo[k] = Math.min(zlo[k], p[2]); zhi[k] = Math.max(zhi[k], p[2]);
  }
  const midZ = (p, fallback) => {
    const [cx, cy] = cellOf(p[0], p[1]); let lo = Infinity; let hi = -Infinity;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = cx + dx; const y = cy + dy; if (x < 0 || y < 0 || x >= GW || y >= GH) continue;
      lo = Math.min(lo, zlo[y * GW + x]); hi = Math.max(hi, zhi[y * GW + x]);
    }
    return hi - lo > 0.004 ? (lo + hi) / 2 : fallback;
  };
  const len = pat.params.frontLen;
  /** Angle around the slice: 0 front centre, +pi/2 the wearer's left side seam (+x), ±pi back centre. */
  const angleOf = (p) => {
    const b = sm[bandOf(p[1])];
    const nx = Math.max(-1, Math.min(1, (p[0] - b.cx) / b.a));
    const dz = p[2] - midZ(p, b.cz);
    // Across the front and back the place comes from x alone (a flat shirt is not elliptical); on the side walls,
    // where x hardly changes, from the depth.
    const nz = (dz >= 0 ? 1 : -1) * Math.max(Math.abs(dz) / b.b, Math.sqrt(1 - nx * nx));
    return { t: Math.atan2(nx, nz), b, nx, nz };
  };
  const bodyCoord = (p, forceZone) => {
    const { t, b, nx, nz } = angleOf(p);
    const y = ((m.top - p[1]) / (m.top - m.hem)) * len;
    const quarter = ellipseArc(b.a, b.b, Math.PI / 2);
    const zone = forceZone || (Math.abs(t) <= Math.PI / 2 ? 'front' : 'back');
    const radial = norm([nx / b.a, 0, nz / b.b]);
    if (zone === 'front') { // past the side seam (a corner of a triangle on the seam) the piece continues
      const f = Math.sign(t) * (ellipseArc(b.a, b.b, Math.abs(t)) / quarter);
      return { zone, x: P.front.w / 2 + f * halfWidth(P.front, y), y, radial };
    }
    const g2 = Math.sign(t) * ((ellipseArc(b.a, b.b, Math.PI) - ellipseArc(b.a, b.b, Math.abs(t))) / quarter);
    return { zone, x: P.back.w / 2 - g2 * halfWidth(P.back, y), y, radial };
  };

  // ---- per triangle: piece, and each corner's place on it (texture coordinates in the pattern atlas)
  const NOWHERE = atlasUV(pat, 'front', -pat.atlas.rects.front.x + 3, -pat.atlas.rects.front.y + 3); // empty corner of the atlas
  const uv1 = new Uint16Array(nt * 6);
  const q16 = (v) => Math.round(Math.min(1, Math.max(0, v)) * 65535);
  let printable = 0;
  for (let t = 0; t < nt; t++) {
    const ids = [g.idx[t * 3], g.idx[t * 3 + 1], g.idx[t * 3 + 2]];
    const put = (k, uv) => { uv1[t * 6 + k * 2] = q16(uv[0]); uv1[t * 6 + k * 2 + 1] = q16(uv[1]); };
    if (!garmentTri[t]) { for (let k = 0; k < 3; k++) put(k, NOWHERE); continue; }
    const pts = ids.map(V);
    const c = [(pts[0][0] + pts[1][0] + pts[2][0]) / 3, (pts[0][1] + pts[1][1] + pts[2][1]) / 3, (pts[0][2] + pts[1][2] + pts[2][2]) / 3];
    const fn = norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])));
    const sides = ids.map((i) => vSide[i]);
    const sx = sides.filter((s) => s === 1).length >= 2 ? 1 : sides.filter((s) => s === -1).length >= 2 ? -1 : 0;
    let zone; let coords; let facing;
    if (sx) {
      zone = sx > 0 ? 'left_sleeve' : 'right_sleeve';
      const cc = sleeveCoord(c, sx);
      const fnm = sx > 0 ? fn : [-fn[0], fn[1], fn[2]];
      facing = dot(fnm, cc.radial);
      coords = pts.map((p) => sleeveCoord(p, sx));
    } else {
      const cc = bodyCoord(c);
      zone = cc.zone; facing = dot(fn, cc.radial);
      coords = pts.map((p) => bodyCoord(p, zone)); // all corners on the same piece, even across the side seam
    }
    if (facing < -0.15) { for (let k = 0; k < 3; k++) put(k, NOWHERE); continue; } // inside of the shirt
    const panel = P[zone];
    coords.forEach((q, k) => {
      const x = Math.min(panel.w + 20, Math.max(-20, q.x)); const y = Math.min(panel.h + 20, Math.max(-20, q.y));
      put(k, atlasUV(pat, zone, x, y));
    });
    printable++;
  }

  // ---- size and place: real length (shoulder top to hem), centred, standing on y = 0
  const scale = (len / 1000) / (m.top - m.hem);
  let mn = [Infinity, Infinity, Infinity]; let mx = [-Infinity, -Infinity, -Infinity];
  let gx0 = Infinity; let gx1 = -Infinity; let gz0 = Infinity; let gz1 = -Infinity;
  for (let i = 0; i < nv; i++) {
    const p = V(i);
    for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p[k]); mx[k] = Math.max(mx[k], p[k]); }
    if (isCloth[i]) { gx0 = Math.min(gx0, p[0]); gx1 = Math.max(gx1, p[0]); gz0 = Math.min(gz0, p[2]); gz1 = Math.max(gz1, p[2]); }
  }
  const offset = [-(gx0 + gx1) / 2 * scale, -mn[1] * scale, -(gz0 + gz1) / 2 * scale];

  const header = Buffer.from(JSON.stringify({
    version: 1, id: m.id, fit: m.fit, scale, offset, refL, triangles: nt, onFloor: !!m.onFloor,
  }));
  const hpad = Buffer.alloc((4 - ((4 + header.length) % 4)) % 4, 32);
  const flags = Buffer.from(garmentTri); const fpad = Buffer.alloc((4 - (flags.length % 4)) % 4);
  const lenBuf = Buffer.alloc(4); lenBuf.writeUInt32LE(header.length + hpad.length);
  fs.writeFileSync(path.join(OUT, `${m.id}.map`), Buffer.concat([lenBuf, header, hpad, flags, fpad, Buffer.from(uv1.buffer)]));
  fs.copyFileSync(path.join(SRC, m.file), path.join(OUT, `${m.id}.glb`));
  const shirt = garmentTri.reduce((a, b) => a + b, 0);
  console.log(`${m.id}: ${nt} triangles, ${shirt} shirt (${printable} printable), height ${((mx[1] - mn[1]) * scale).toFixed(3)} m`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  fs.mkdirSync(OUT, { recursive: true });
  for (const m of MOCKUPS) await prepare(m);
}
