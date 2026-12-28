// Small flat preview of a ready-made design: the front and back pieces in the shirt colour with the prints on them.
import { useEffect, useReducer, useRef } from 'react';
import { img } from '../api.js';
import { pattern } from '../../../shared/pattern.js';
import { drawElement, piecePath } from './draw.js';
import { buildTemplate } from './templates.js';

const images = new Map(); // shared by every thumbnail

/** Flat-lay sleeve outline for one side of a body piece (mm, piece coordinates). side: -1 left, 1 right. */
function sleeveShape(P, cx, side) {
  const d = [0.876, 0.482]; const nrm = [-d[1], d[0]];
  const L = P.sleeveLen * 0.9; const hem = P.sleeveHemHalf * 0.95;
  const sh = [P.shoulderX - 6, P.shoulderDrop + 4]; const ap = [P.armpitX - 8, P.armpitY];
  const p2 = [sh[0] + d[0] * L, sh[1] + d[1] * L];
  const p3 = [p2[0] + nrm[0] * hem, p2[1] + nrm[1] * hem];
  return [sh, p2, p3, ap].map(([x, y]) => [cx + side * x, y]);
}
let n = 0;
const tid = () => `t${++n}`;

export default function TemplateThumb({ tpl, fit, color, stickers, width = 260 }) {
  const ref = useRef(null);
  const [tick, redraw] = useReducer((x) => x + 1, 0);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const pat = pattern(fit);
    const { front, back } = pat.panels;
    const P = pat.params;
    const reach = Math.max(0, ...sleeveShape(P, 0, 1).map(([x]) => x - front.w / 2)); // how far a sleeve sticks out past the body
    const gap = 30; const side = reach + gap;
    const mmW = front.w + back.w + side * 2 + gap; const mmH = Math.max(front.h, back.h) + gap * 2;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(width * dpr); cv.height = Math.round((width * mmH / mmW) * dpr);
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(cv.width / mmW, 0, 0, cv.width / mmW, 0, 0);
    const els = buildTemplate(tpl, fit, color, stickers, tid);
    for (const el of els) {
      if (el.type !== 'image' || images.has(el.src)) continue;
      const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = redraw; im.src = img(el.src);
      images.set(el.src, im);
    }
    [['front', front, side], ['back', back, side + front.w + gap]].forEach(([zone, panel, x]) => {
      ctx.save();
      ctx.translate(x, gap);
      const path = piecePath(panel);
      for (const sd of [-1, 1]) {
        const pts = sleeveShape(P, panel.w / 2, sd);
        const sp = new Path2D(`M${pts.map(([a, b]) => `${a} ${b}`).join('L')}Z`);
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.16)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 3;
        ctx.fillStyle = color; ctx.fill(sp);
        ctx.restore();
        ctx.save(); ctx.globalAlpha = 0.07; ctx.fillStyle = '#000'; ctx.fill(sp); ctx.restore(); // sleeves a touch darker
      }
      ctx.shadowColor = 'rgba(0,0,0,0.18)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4;
      ctx.fillStyle = color; ctx.fill(path);
      ctx.shadowColor = 'transparent';
      ctx.clip(path);
      for (const el of els) if (el.zone === zone) drawElement(ctx, el, images, redraw);
      ctx.restore();
    });
  }, [tpl, fit, color, stickers, width, tick]);
  return <canvas ref={ref} className="tpl-thumb" style={{ width, maxWidth: '100%' }} aria-label={`${tpl.name} design preview`} />;
}
