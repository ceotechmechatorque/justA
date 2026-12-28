// The flat design editor: the shirt's real pattern pieces (front, back, both sleeves) laid out flat, as they are
// cut. Text, stickers and artwork are placed, moved, resized and rotated on the pieces; anything past a piece's
// edge is cut off like the fabric. The 3D shirt is textured from exactly the same layout.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { insidePanel, PANEL_LABELS } from '../../../shared/pattern.js';
import { paintPieces, piecePath, sizeOf, elementOnPiece, isDark } from './draw.js';
import * as I from './icons.jsx';

const PAD = 28; // px around the layout when fitted

export default function PatternEditor(props) {
  const { pat, color, elements, selectedId, images, onFont, apiRef, activeZone } = props;
  const wrap = useRef(null); const canvas = useRef(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [vt, setVt] = useState(null); // view transform: { s: px per mm, tx, ty }
  const live = useRef({}); live.current = { ...props, vt };
  const drag = useRef(null);

  // ---------- size + fit ----------
  useLayoutEffect(() => {
    const el = wrap.current;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el); setBox({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);
  const fitView = (b = box) => {
    if (!b.w || !b.h) return null;
    const S = pat.atlas.size; const bottomBar = 56;
    const s = Math.min((b.w - PAD * 2) / S, (b.h - PAD * 2 - bottomBar) / S);
    return { s, tx: (b.w - S * s) / 2, ty: (b.h - bottomBar - S * s) / 2 };
  };
  const fitted = useRef(false);
  useEffect(() => {
    if (!box.w) return;
    if (!fitted.current || !vt) { setVt(fitView()); fitted.current = true; return; }
  }, [box.w, box.h]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { fitted.current = false; setVt(fitView()); }, [pat]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- paint ----------
  useEffect(() => {
    const c = canvas.current;
    if (!c || !vt || !box.w) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (c.width !== Math.round(box.w * dpr) || c.height !== Math.round(box.h * dpr)) {
      c.width = Math.round(box.w * dpr); c.height = Math.round(box.h * dpr);
    }
    const ctx = c.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.setTransform(dpr * vt.s, 0, 0, dpr * vt.s, dpr * vt.tx, dpr * vt.ty);
    paintPieces(ctx, pat, {
      color, elements, images, onFont, ghost: 0.22,
      shade: (cx, panel) => { // soft shadow at the piece edge so pale shirts read against the background
        cx.save(); cx.lineWidth = 6 / vt.s; cx.strokeStyle = 'rgba(0,0,0,0.05)'; cx.stroke(piecePath(panel)); cx.restore();
      },
      outline: (cx, panel, zone, path) => {
        cx.save();
        cx.lineWidth = 1.2 / vt.s; cx.setLineDash([6 / vt.s, 4 / vt.s]);
        cx.strokeStyle = zone === activeZone ? (isDark(color) ? '#e6e6e6' : '#111') : '#8d8d8d';
        cx.stroke(path); cx.restore();
      },
    });
  });

  // ---------- coordinates ----------
  const toMm = (px, py, t = vt) => ({ x: (px - t.tx) / t.s, y: (py - t.ty) / t.s });
  const pieceAt = (ax, ay) => {
    for (const [zone, r] of Object.entries(pat.atlas.rects)) {
      const x = ax - r.x; const y = ay - r.y;
      if (insidePanel(pat.panels[zone], x, y)) return { zone, x, y };
    }
    return null;
  };
  const elementAt = (ax, ay) => {
    const els = live.current.elements;
    for (let i = els.length - 1; i >= 0; i--) {
      const r = pat.atlas.rects[els[i].zone];
      if (!r) continue;
      const hit = elementOnPiece([els[i]], els[i].zone, ax - r.x, ay - r.y, onFont, 3 / vt.s);
      if (hit) return hit;
    }
    return null;
  };
  const local = (ev) => { const r = wrap.current.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; };

  // ---------- pointer ----------
  const onPointerDown = (ev) => {
    if (ev.button !== 0 && ev.button !== 1) return;
    const p = local(ev); const m = toMm(p.x, p.y);
    const hit = ev.button === 0 && !live.current.preview ? elementAt(m.x, m.y) : null;
    wrap.current.setPointerCapture?.(ev.pointerId);
    if (hit) {
      props.onSelect(hit.id); props.onZone?.(hit.zone);
      const r = pat.atlas.rects[hit.zone];
      drag.current = { mode: 'move', id: hit.id, zone: hit.zone, off: { x: r.x + hit.x - m.x, y: r.y + hit.y - m.y }, start: p, moved: false };
      return;
    }
    const pc = pieceAt(m.x, m.y);
    if (pc) props.onZone?.(pc.zone);
    props.onSelect(null);
    drag.current = { mode: 'pan', start: p, vt0: vt, moved: false };
  };
  const startHandle = (mode) => (ev) => {
    ev.preventDefault(); ev.stopPropagation();
    const el = live.current.elements.find((e) => e.id === live.current.selectedId);
    if (!el) return;
    wrap.current.setPointerCapture?.(ev.pointerId);
    const r = pat.atlas.rects[el.zone];
    const c = { x: vt.tx + (r.x + el.x) * vt.s, y: vt.ty + (r.y + el.y) * vt.s };
    drag.current = { mode, id: el.id, el0: { ...el }, center: c, start: local(ev), moved: false };
  };
  const onPointerMove = (ev) => {
    const g = drag.current; const p = local(ev);
    if (!g) {
      if (live.current.preview) return;
      const m = toMm(p.x, p.y);
      wrap.current.style.cursor = elementAt(m.x, m.y) ? 'move' : pieceAt(m.x, m.y) ? 'default' : 'grab';
      return;
    }
    if (!g.moved && Math.hypot(p.x - g.start.x, p.y - g.start.y) < 3) return;
    g.moved = true;
    if (g.mode === 'pan') {
      setVt({ ...g.vt0, tx: g.vt0.tx + p.x - g.start.x, ty: g.vt0.ty + p.y - g.start.y });
      wrap.current.style.cursor = 'grabbing';
      return;
    }
    let patch;
    if (g.mode === 'move') {
      const m = toMm(p.x, p.y);
      const cx = m.x + g.off.x; const cy = m.y + g.off.y;
      const over = pieceAt(cx, cy);
      const zone = over ? over.zone : g.zone;
      const r = pat.atlas.rects[zone];
      patch = { zone, x: Math.round((cx - r.x) * 10) / 10, y: Math.round((cy - r.y) * 10) / 10 };
      if (zone !== g.zone) { g.zone = zone; props.onZone?.(zone); }
    } else if (g.mode === 'scale') {
      const e0 = g.el0;
      const f = Math.hypot(p.x - g.center.x, p.y - g.center.y) / Math.max(4, Math.hypot(g.start.x - g.center.x, g.start.y - g.center.y));
      patch = e0.type === 'text' ? { fontSize: Math.round(Math.min(300, Math.max(3, e0.fontSize * f)) * 10) / 10 } : { w: Math.round(Math.min(1000, Math.max(4, e0.w * f)) * 10) / 10 };
    } else {
      const ang = (Math.atan2(p.y - g.center.y, p.x - g.center.x) - Math.atan2(g.start.y - g.center.y, g.start.x - g.center.x)) * (180 / Math.PI);
      let rot = ((((g.el0.rotation || 0) + ang) % 360) + 540) % 360 - 180;
      if (ev.shiftKey) rot = Math.round(rot / 15) * 15;
      else { const near = Math.round(rot / 45) * 45; if (Math.abs(rot - near) < 3) rot = near; }
      patch = { rotation: Math.round(rot * 10) / 10 };
    }
    props.onChange(g.id, patch, { live: true });
  };
  const onPointerUp = () => {
    const g = drag.current;
    drag.current = null;
    if (wrap.current) wrap.current.style.cursor = '';
    if (g?.moved && g.mode !== 'pan') props.onCommit();
  };
  const zoomAt = (f, px = box.w / 2, py = (box.h - 56) / 2) => {
    setVt((t) => {
      if (!t) return t;
      const fit = fitView();
      const s = Math.min(fit.s * 12, Math.max(fit.s * 0.5, t.s * f));
      const k = s / t.s;
      return { s, tx: px - (px - t.tx) * k, ty: py - (py - t.ty) * k };
    });
  };
  useEffect(() => {
    const el = wrap.current;
    const wheel = (ev) => {
      ev.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(Math.exp(-ev.deltaY * (ev.ctrlKey ? 0.01 : 0.0015)), ev.clientX - r.left, ev.clientY - r.top);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  });

  // ---------- drops from the side panel ----------
  const onDrop = (ev) => {
    ev.preventDefault();
    const p = local(ev); const m = toMm(p.x, p.y);
    props.onDropAt?.(ev, pieceAt(m.x, m.y));
  };

  // ---------- API ----------
  useEffect(() => {
    apiRef.current = {
      fit: () => setVt(fitView()),
      zoom: (f) => zoomAt(f),
    };
  });

  // ---------- selection handles ----------
  let handles = null;
  const sel = !props.preview && selectedId ? elements.find((e) => e.id === selectedId) : null;
  if (sel && vt && pat.atlas.rects[sel.zone]) {
    const r = pat.atlas.rects[sel.zone];
    const s = sizeOf(sel, onFont);
    const rad = ((sel.rotation || 0) * Math.PI) / 180; const cos = Math.cos(rad); const sin = Math.sin(rad);
    const c = { x: vt.tx + (r.x + sel.x) * vt.s, y: vt.ty + (r.y + sel.y) * vt.s };
    const pad = 3;
    const hw = (s.w / 2) * vt.s + pad; const hh = (s.h / 2) * vt.s + pad;
    const pt = (lx, ly) => ({ x: c.x + lx * cos - ly * sin, y: c.y + lx * sin + ly * cos });
    const corners = [pt(-hw, -hh), pt(hw, -hh), pt(hw, hh), pt(-hw, hh)];
    const top = pt(0, -hh); const rot = pt(0, -hh - 30);
    handles = (
      <>
        <polygon className="sel-box" points={corners.map((q) => `${q.x},${q.y}`).join(' ')} />
        <line className="sel-stem" x1={top.x} y1={top.y} x2={rot.x} y2={rot.y} />
        <g className="sel-handle rotate" transform={`translate(${rot.x} ${rot.y})`} onPointerDown={startHandle('rotate')}>
          <circle r="11" /><path d="M-4.5 -1.5 A5 5 0 1 1 -1.5 4.5" /><path d="M-6.8 -2.8 L-4.4 -0.9 L-2.6 -3.3" /><title>Rotate</title>
        </g>
        <g className="sel-handle scale" transform={`translate(${corners[2].x} ${corners[2].y})`} onPointerDown={startHandle('scale')}>
          <circle r="10" /><path d="M-4 -4 L4 4 M4 0 L4 4 L0 4 M-4 0 L-4 -4 L0 -4" /><title>Resize</title>
        </g>
        <g className="sel-handle del" transform={`translate(${corners[1].x} ${corners[1].y})`}
          onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); props.onDelete?.(sel.id); }}>
          <circle r="10" /><path d="M-3.5 -3.5 L3.5 3.5 M3.5 -3.5 L-3.5 3.5" /><title>Delete</title>
        </g>
      </>
    );
  }

  const fitS = fitView()?.s || 1;
  return (
    <div className={`pattern-editor ${isDark(color) ? 'dark' : ''}`} ref={wrap} onPointerDown={onPointerDown} onPointerMove={onPointerMove}
      onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
      <canvas ref={canvas} style={{ width: box.w, height: box.h }} />
      <svg className="tee-overlay">
        {vt && Object.entries(pat.atlas.rects).map(([zone, r]) => (
          <text key={zone} className={`piece-label ${zone === activeZone ? 'on' : ''}`} x={vt.tx + (r.x + pat.panels[zone].w / 2) * vt.s}
            y={vt.ty + (r.y + pat.panels[zone].h) * vt.s - 12} textAnchor="middle">{PANEL_LABELS[zone].toUpperCase()}</text>
        ))}
        {handles}
      </svg>
      <div className="pe-bar" onPointerDown={(e) => e.stopPropagation()}>
        <button title="Zoom out" onClick={() => zoomAt(1 / 1.25)}><I.Minus /></button>
        <button className="pe-pct" title="Fit to screen" onClick={() => setVt(fitView())}>{vt ? Math.round((vt.s / fitS) * 100) : 100}%</button>
        <button title="Zoom in" onClick={() => zoomAt(1.25)}><I.Plus /></button>
        <span className="pe-sep" />
        <button title="Fit to screen" onClick={() => setVt(fitView())}><I.Fit /></button>
      </div>
    </div>
  );
}
