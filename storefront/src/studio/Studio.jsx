import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, img, rupees } from '../api.js';
import { API_URL } from '../config.js';
import { useShop } from '../store.jsx';
import {
  FONTS, SURFACE_LABELS, DEFAULT_FONT, emptyConfig, upgradeConfig, customizationPrice, surfacesUsed, fontVariant,
} from '../../../shared/design.js';
import { pattern } from '../../../shared/pattern.js';
import { sizeOf, isDark } from './draw.js';
import PatternEditor from './PatternEditor.jsx';
import { mockupsFor } from './mockups.js';
import { registerCssFonts } from './fonts.js';
import { TEMPLATES, TEMPLATE_CATEGORIES, buildTemplate, templateColors, mainZone } from './templates.js';
import TemplateThumb from './TemplateThumb.jsx';
import * as I from './icons.jsx';

const TeeScene = lazy(() => import('./TeeScene.jsx'));

const INK = ['#000000', '#ffffff', '#e1302a', '#f2b705', '#ff7a1a', '#2e9e4f', '#2a7de1', '#1f2a44', '#7b3fe4', '#ff7eb6', '#8a5a2b', '#9a9a9a'];
const TEXT_PRESETS = [
  { label: 'HEADLINE', text: 'STAY WILD', fontFamily: 'anton', bold: false },
  { label: 'Script', text: 'Good vibes', fontFamily: 'pacifico', bold: false },
  { label: 'Marker', text: 'Made in India', fontFamily: 'permanent-marker', bold: false },
  { label: 'RETRO', text: 'LEVEL UP', fontFamily: 'press-start-2p', bold: false },
  { label: 'Classic', text: 'Since 2026', fontFamily: 'playfair-display', italic: true },
  { label: 'BLOCK', text: 'STREET', fontFamily: 'bungee', bold: false },
];
const VIEWS = [['front', 'FRONT'], ['back', 'BACK'], ['left', 'LEFT'], ['right', 'RIGHT']];
const uid = () => Math.random().toString(36).slice(2, 10);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const DRAFT_KEY = 'studio_draft';

// ---------- undo / redo ----------
function useHistory(initial) {
  const [h, setH] = useState({ past: [], present: initial, future: [], base: null, mergeKey: null, mergeAt: 0 });
  const update = useCallback((fn, opts = {}) => setH((s) => {
    const next = fn(s.present);
    if (next === s.present) return s;
    if (opts.live) return { ...s, present: next, base: s.base ?? s.present };
    const now = Date.now();
    if (opts.merge && s.mergeKey === opts.merge && now - s.mergeAt < 1200 && !s.base) return { ...s, present: next, future: [], mergeAt: now };
    return { past: [...s.past.slice(-100), s.base ?? s.present], present: next, future: [], base: null, mergeKey: opts.merge || null, mergeAt: now };
  }), []);
  const commit = useCallback(() => setH((s) => (s.base ? { ...s, past: [...s.past.slice(-100), s.base], base: null, future: [], mergeKey: null } : s)), []);
  const undo = useCallback(() => setH((s) => (s.past.length ? { past: s.past.slice(0, -1), present: s.past[s.past.length - 1], future: [s.present, ...s.future], base: null, mergeKey: null } : s)), []);
  const redo = useCallback(() => setH((s) => (s.future.length ? { past: [...s.past, s.present], present: s.future[0], future: s.future.slice(1), base: null, mergeKey: null } : s)), []);
  const reset = useCallback((v) => setH({ past: [], present: v, future: [], base: null, mergeKey: null, mergeAt: 0 }), []);
  /** Change the current state without creating an undo step. */
  const silent = useCallback((fn) => setH((s) => ({ ...s, present: fn(s.present) })), []);
  return { doc: h.present, update, commit, undo, redo, reset, silent, canUndo: h.past.length > 0, canRedo: h.future.length > 0 };
}

export default function Studio() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { customer, authReady, addCustomToCart, notify } = useShop();

  const [products, setProducts] = useState([]);
  const [product, setProduct] = useState(null);
  const [studio, setStudio] = useState(null);
  const [error, setError] = useState('');
  const [designId, setDesignId] = useState(null);
  const [savedSig, setSavedSig] = useState(null);
  const hist = useHistory(null);
  const { doc, update } = hist;

  const [selectedId, setSelectedId] = useState(null);
  const [tab, setTab] = useState('text');
  const [tplCat, setTplCat] = useState('All');
  const [big3d, setBig3d] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [mockup, setMockup] = useState(null); // which 3D model shows the shirt (null: the fit's default)
  const [activeZone, setActiveZone] = useState('front');
  const [view, setView] = useState({ name: 'front', n: 0 });
  const [assetsVersion, setAssetsVersion] = useState(0);
  const [busy, setBusy] = useState('');
  const [sizeError, setSizeError] = useState(false);
  const [library, setLibrary] = useState([]);
  const [bg, setBg] = useState({ strength: 30, inside: false, busy: false, error: '', note: '' }); // remove background
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [newText, setNewText] = useState('');
  const [mobilePanel, setMobilePanel] = useState('');
  const sceneApi = useRef(null);
  const editorApi = useRef(null);
  const images = useRef(new Map());

  useEffect(() => { registerCssFonts(); }, []);
  const bump = useCallback(() => setAssetsVersion((v) => v + 1), []);

  // ---------- load product, studio config, design / draft ----------
  useEffect(() => {
    let alive = true;
    setError('');
    Promise.all([api.customProducts(), api.studioConfig()]).then(([list, cfg]) => {
      if (!alive) return;
      setProducts(list); setStudio(cfg);
    }).catch((e) => setError(e.message));
    return () => { alive = false; };
  }, []);

  const wantedDesign = params.get('design');
  const wantedTemplate = params.get('template');
  useEffect(() => {
    if (!products.length || !authReady) return;
    let alive = true;
    const start = async () => {
      let draft = null;
      try { draft = JSON.parse(localStorage.getItem(DRAFT_KEY)); } catch { /* none */ }
      if (wantedDesign) {
        if (!customer) { navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`, { replace: true }); return; }
        const d = await api.design(wantedDesign);
        const p = products.find((x) => x.id === d.product_id) || products.find((x) => x.slug === slug) || products[0];
        if (!alive) return;
        const restoreDraft = params.get('restore') && draft?.designId === d.id;
        const fit = p.custom_config.fit;
        const loaded = restoreDraft ? { ...draft.doc, config: upgradeConfig(draft.doc.config, fit) }
          : { name: d.name, color: d.color_hex, size: d.size, config: upgradeConfig(d.config, fit) };
        setProduct(p); setDesignId(d.id); hist.reset(loaded);
        setSavedSig(restoreDraft ? null : JSON.stringify(loaded));
        if (p.slug !== slug) navigate(`/customize/${p.slug}?design=${d.id}`, { replace: true });
        return;
      }
      const p = products.find((x) => x.slug === slug);
      if (!p) { setError('This T-shirt is not available for customizing.'); return; }
      setProduct(p); setDesignId(null);
      const tpl = TEMPLATES.find((t) => t.id === wantedTemplate);
      if (tpl && studio) { // opened from a ready-made design: start from it
        const color = templateColors(tpl, p.custom_config.colors)[0];
        const els = buildTemplate(tpl, p.custom_config.fit, color, studio.stickers, uid);
        hist.reset({ name: tpl.name, color, size: '', config: { ...emptyConfig(), elements: els } });
        setSavedSig(null); setTab('designs');
        const z = mainZone(els); setActiveZone(z); setView({ name: z === 'back' ? 'back' : 'front', n: Date.now() });
        navigate(`/customize/${p.slug}`, { replace: true });
        return;
      }
      if (draft && !draft.designId && (draft.slug === slug || params.get('restore'))) {
        hist.reset({ ...draft.doc, config: upgradeConfig(draft.doc.config, p.custom_config.fit) }); setSavedSig(null);
        if (!params.get('restore')) notify('We restored your unsaved design');
      } else {
        hist.reset({ name: 'My design', color: p.custom_config.colors[0].hex, size: '', config: emptyConfig() });
        setSavedSig(null); setTab('designs');
      }
    };
    start().catch((e) => {
      if (e.status === 404) setError('Design not found. It may have been deleted.');
      else setError(e.message);
    });
    return () => { alive = false; };
  }, [products, studio, authReady, wantedDesign]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (customer) api.designAssets().then(setLibrary).catch(() => {}); }, [customer]);

  // Keep a local draft so nothing is lost (e.g. when logging in to save).
  const dirty = !!doc && JSON.stringify(doc) !== savedSig;
  useEffect(() => {
    if (!doc || !product || !dirty) return;
    const t = setTimeout(() => localStorage.setItem(DRAFT_KEY, JSON.stringify({ slug: product.slug, designId, doc, at: Date.now() })), 400);
    return () => clearTimeout(t);
  }, [doc, product, designId, dirty]);
  useEffect(() => {
    if (!dirty) return;
    const h = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  // Load every image used by the design.
  useEffect(() => {
    if (!doc) return;
    for (const el of doc.config.elements) {
      if (el.type !== 'image' || !el.src || images.current.has(el.src)) continue;
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = bump;
      im.src = img(el.src);
      images.current.set(el.src, im);
    }
  }, [doc, bump]);

  // ---------- derived ----------
  const pricing = studio?.pricing;
  const extra = doc && pricing ? customizationPrice(doc.config, pricing) : 0;
  const total = product ? product.price + extra : 0;
  const elements = doc?.config.elements || [];
  const fit = product?.custom_config.fit || 'regular';
  const pat = pattern(fit);
  const shownMockup = (mockupsFor(fit).find((m) => m.id === mockup) || mockupsFor(fit)[0]).id;
  const pieces = pat.panels;
  const selected = useMemo(() => (doc && selectedId ? doc.config.elements.find((x) => x.id === selectedId) || null : null), [doc, selectedId]);

  // ---------- element editing ----------
  const setEls = (fn, opts) => update((d) => ({ ...d, config: { ...d.config, elements: fn(d.config.elements) } }), opts);
  const patchEl = (id, patch, opts) => setEls((els) => els.map((e) => (e.id === id ? { ...e, ...(typeof patch === 'function' ? patch(e) : patch) } : e)), opts);
  const addEl = (el) => { setEls((els) => [...els, el]); setSelectedId(el.id); };
  // New items go in the middle of the piece being worked on (the chest on the front and back).
  const spot = (at) => {
    if (at) return at;
    const z = pieces[activeZone] ? activeZone : 'front'; const pc = pieces[z];
    return { zone: z, x: Math.round(pc.w / 2), y: Math.round(z.endsWith('sleeve') ? pc.h * 0.45 : pc.h * 0.3) };
  };
  const isSleeve = (pl) => String(pl.zone).endsWith('sleeve');
  const ink = () => (isDark(doc.color) ? '#ffffff' : '#000000');

  const addText = (opts = {}, at) => {
    const pl = spot(at, 120);
    addEl({
      id: uid(), type: 'text', text: opts.text || newText.trim() || 'YOUR TEXT', fontFamily: opts.fontFamily || DEFAULT_FONT,
      fontSize: isSleeve(pl) ? 13 : 36, color: ink(), bold: opts.bold ?? true, italic: !!opts.italic, align: 'center',
      letterSpacing: 0, strokeWidth: 0, strokeColor: isDark(doc.color) ? '#000000' : '#ffffff', rotation: 0, opacity: 1, ...pl,
    });
    setNewText('');
  };
  const addSticker = (st, at) => {
    const pl = spot(at, 110);
    const w = Math.min(isSleeve(pl) ? 55 : 110, (isSleeve(pl) ? 70 : 220) / st.aspect);
    addEl({ id: uid(), type: 'image', source: 'sticker', sticker: st.id, src: st.url, w: Math.round(w), aspect: st.aspect, rotation: 0, opacity: 1, ...pl });
  };
  const addAsset = (asset, at) => {
    const pl = spot(at, 200);
    const w = Math.min(isSleeve(pl) ? 70 : 240, (isSleeve(pl) ? 80 : 300) / asset.aspect);
    addEl({
      id: uid(), type: 'image', source: 'upload', assetId: asset.id, src: asset.url, mime: asset.mime, pxW: asset.vector ? 0 : asset.width_px,
      w: Math.round(w), aspect: asset.aspect, rotation: 0, opacity: 1, ...pl,
    });
  };
  const removeEl = (id) => { setEls((els) => els.filter((e) => e.id !== id)); setSelectedId(null); };
  const moveTo = (el, x, y, opts) => patchEl(el.id, { x, y }, opts);
  const duplicateEl = (id) => {
    const e = doc.config.elements.find((x) => x.id === id);
    if (!e) return;
    const copy = { ...e, x: e.x + 12, y: e.y + 12, id: uid() };
    setEls((els) => [...els, copy]); setSelectedId(copy.id);
  };
  const moveLayer = (id, dir) => {
    setEls((els) => {
      const i = els.findIndex((e) => e.id === id); const j = i + dir;
      if (i < 0 || j < 0 || j >= els.length) return els;
      const out = [...els]; [out[i], out[j]] = [out[j], out[i]]; return out;
    });
  };

  // ---------- callbacks from the flat editor and the 3D shirt ----------
  const editCallbacks = {
    onSelect: (id) => { setSelectedId(id); const e = id && doc.config.elements.find((x) => x.id === id); if (e) setActiveZone(e.zone); },
    onChange: (id, patch, opts) => patchEl(id, patch, opts),
    onCommit: () => hist.commit(),
    onDelete: (id) => removeEl(id),
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e) => {
      const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); if (e.shiftKey) hist.redo(); else hist.undo(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !typing) { e.preventDefault(); hist.redo(); return; }
      if (typing || !selected) return;
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeEl(selected.id); }
      const step = e.shiftKey ? 10 : 2;
      const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      if (moves[e.key]) { e.preventDefault(); const [dx, dy] = moves[e.key]; moveTo(selected, selected.x + dx, selected.y + dy, { merge: `nudge-${selected.id}` }); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicateEl(selected.id); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // ---------- uploads ----------
  const requireLogin = (why) => {
    if (customer) return true;
    if (doc && product) localStorage.setItem(DRAFT_KEY, JSON.stringify({ slug: product.slug, designId, doc, at: Date.now() }));
    notify(why);
    const back = `${location.pathname}?${designId ? `design=${designId}&` : ''}restore=1`;
    navigate(`/login?next=${encodeURIComponent(back)}`);
    return false;
  };
  const uploadFiles = async (files, at) => {
    const file = files?.[0];
    if (!file) return;
    if (!requireLogin('Please log in to upload your artwork')) return;
    setUploadError('');
    if (file.size > 25 * 1024 * 1024) { setUploadError('That file is larger than 25 MB'); return; }
    setUploading(true);
    try {
      const a = await api.uploadArtwork(file);
      setLibrary((l) => [a, ...l]);
      addAsset(a, at);
    } catch (e) { setUploadError(e.message); }
    setUploading(false);
  };

  // ---------- remove background (uploaded photos and artwork) ----------
  const swapAsset = (el, a) => patchEl(el.id, { assetId: a.id, src: a.url, mime: a.mime, pxW: a.vector ? 0 : a.width_px, aspect: a.aspect });
  const removeBg = async (el) => {
    setBg((b) => ({ ...b, busy: true, error: '', note: '' }));
    try {
      const a = await api.removeBackground(el.assetId, { strength: bg.strength, inside: bg.inside });
      setLibrary((l) => [a, ...l.filter((x) => x.id !== a.id)]);
      swapAsset(el, a);
      setBg((b) => ({ ...b, busy: false, note: `Background removed (${Math.round(a.removed * 100)}% of the image).` }));
    } catch (e) { setBg((b) => ({ ...b, busy: false, error: e.message })); }
  };

  // ---------- drag & drop onto the pieces or the 3D shirt ----------
  const dropItem = (e, at) => {
    e.preventDefault();
    if (at) setActiveZone(at.zone);
    const sticker = e.dataTransfer.getData('application/x-sticker');
    const asset = e.dataTransfer.getData('application/x-asset');
    if (sticker) addSticker(JSON.parse(sticker), at);
    else if (asset) addAsset(JSON.parse(asset), at);
    else if (e.dataTransfer.files?.length) uploadFiles(e.dataTransfer.files, at);
  };

  // ---------- save / bag ----------
  const save = async () => {
    if (!requireLogin('Please log in to save your design')) return null;
    setBusy('save'); setError('');
    try {
      setSelectedId(null);
      const preview = sceneApi.current?.capture('front');
      const backPreview = sceneApi.current?.capture('back');
      const saved = await api.saveDesign({
        id: designId, product_id: product.id, name: doc.name, color_hex: doc.color, size: doc.size, config: doc.config,
        preview, back_preview: backPreview,
      });
      setDesignId(saved.id);
      setSavedSig(JSON.stringify(doc));
      localStorage.removeItem(DRAFT_KEY);
      if (String(saved.id) !== params.get('design')) setParams({ design: saved.id }, { replace: true });
      return saved;
    } catch (e) { setError(e.message); return null; } finally { setBusy(''); }
  };
  const onSave = async () => { if (await save()) notify('Design saved to My Designs', { label: 'VIEW', to: '/account/designs' }); };

  const toBag = async (buyNow) => {
    if (!doc.size) { setSizeError(true); setMobilePanel('product'); return; }
    if (!surfacesUsed(doc.config).length) { setError('Add some text or artwork to your T-shirt first'); return; }
    if (!requireLogin('Please log in to add your design to the bag')) return;
    const saved = dirty || !designId ? await save() : { id: designId };
    if (!saved) return;
    setBusy(buyNow ? 'buy' : 'bag'); setError('');
    try {
      const line = await api.snapshotDesign(saved.id, doc.size);
      addCustomToCart(line);
      if (buyNow) navigate('/checkout');
      else notify('Added to bag', { label: 'VIEW BAG', to: '/bag' });
    } catch (e) { setError(e.message); } finally { setBusy(''); }
  };

  // Ready-made designs: replace the prints (one undo step) and use a shirt colour that suits the design.
  const applyTemplate = (t, color) => {
    if (doc.config.elements.length && !confirm(`Replace what's on your T-shirt with "${t.name}"? You can undo this.`)) return;
    const els = buildTemplate(t, fit, color, studio.stickers, uid);
    update((d) => ({
      ...d, color,
      name: !d.name.trim() || d.name === 'My design' || TEMPLATES.some((x) => x.name === d.name) ? t.name : d.name,
      config: { ...d.config, elements: els },
    }));
    setSelectedId(null); setMobilePanel('');
    const z = mainZone(els); setActiveZone(z); goView(z === 'back' ? 'back' : 'front');
    notify(`"${t.name}" added. Change anything you like`);
  };
  const resetDesign = () => {
    if (!confirm('Remove everything from this T-shirt?')) return;
    update((d) => ({ ...d, config: emptyConfig() }));
    setSelectedId(null);
  };

  const goView = (name) => { setView({ name, n: Date.now() }); setAutoRotate(false); };
  const open3d = (on, rotate = false) => { setBig3d(on); setAutoRotate(on && rotate); if (rotate) setSelectedId(null); };
  useEffect(() => {
    if (!big3d) return;
    const esc = (e) => { if (e.key === 'Escape') open3d(false); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [big3d]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- render ----------
  if (error && !doc) {
    return (
      <div className="page narrow"><div className="empty-state small"><h2>OOPS</h2><p>{error}</p>
        <div className="empty-actions single"><Link className="btn btn-black" to="/customize">CHOOSE A T-SHIRT</Link></div></div></div>
    );
  }
  if (!doc || !product || !studio) return <div className="studio-loading"><div className="spinner" /><span>Loading the studio…</span></div>;

  const sel = selected;
  const colors = product.custom_config.colors;
  const lowDpi = sel?.type === 'image' && sel.source === 'upload' && sel.pxW ? Math.round(sel.pxW / (sel.w / 25.4)) : null;

  return (
    <div className={`studio ${big3d ? 'is-3d' : ''}`}>
      {/* top toolbar */}
      <div className="studio-top">
        <Link to="/customize" className="studio-back"><I.Back /> <span>CUSTOMIZE</span></Link>
        <input className="studio-name" value={doc.name} maxLength={60} aria-label="Design name"
          onChange={(e) => update((d) => ({ ...d, name: e.target.value }), { merge: 'name' })} />
        <div className="studio-tools">
          <button onClick={hist.undo} disabled={!hist.canUndo} title="Undo (Ctrl+Z)"><I.Undo /><span>UNDO</span></button>
          <button onClick={hist.redo} disabled={!hist.canRedo} title="Redo (Ctrl+Y)"><I.Redo /><span>REDO</span></button>
          <button onClick={resetDesign} title="Remove everything"><I.Reset /><span>RESET</span></button>
          <span className="studio-sep" />
          <button className={big3d ? 'on' : ''} onClick={() => open3d(!big3d, !big3d)} title="Preview in 3D">
            <I.Eye /><span>{big3d ? 'EXIT PREVIEW' : 'PREVIEW'}</span>
          </button>
          <button className="studio-save" onClick={onSave} disabled={!!busy}>
            <I.Save /><span>{busy === 'save' ? 'SAVING…' : dirty || !designId ? 'SAVE' : 'SAVED'}</span>
          </button>
        </div>
      </div>

      <div className="studio-body">
        {/* left sidebar */}
        <aside className={`studio-left ${mobilePanel === 'add' ? 'm-open' : ''}`}>
          <nav className="studio-tabs">
            {[['designs', 'DESIGNS', I.Tee], ['text', 'TEXT', I.Text], ['stickers', 'STICKERS', I.Sticker], ['upload', 'UPLOAD', I.Upload], ['layers', 'LAYERS', I.Layers]].map(([k, l, Icon]) => (
              <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}><Icon /><span>{l}</span></button>
            ))}
          </nav>
          <div className="studio-panel">
            {tab === 'designs' && (
              <>
                <h4>READY-MADE DESIGNS</h4>
                <p className="studio-hint">Pick a design to start from. The dots are the shirt colours it looks best on. Afterwards you can move, resize, recolour or delete anything, and add your own text.</p>
                <div className="tpl-cats">
                  {TEMPLATE_CATEGORIES.map((c) => <button key={c} className={tplCat === c ? 'on' : ''} onClick={() => setTplCat(c)}>{c.toUpperCase()}</button>)}
                </div>
                <div className="tpl-list">
                  {TEMPLATES.filter((t) => tplCat === 'All' || t.category === tplCat).map((t) => {
                    const cols = templateColors(t, colors);
                    const shown = cols.includes(doc.color) ? doc.color : cols[0];
                    return (
                      <div key={t.id} className="tpl-card">
                        <button className="tpl-apply" onClick={() => applyTemplate(t, shown)} title={`Use "${t.name}"`}>
                          <TemplateThumb tpl={t} fit={fit} color={shown} stickers={studio.stickers} width={250} />
                        </button>
                        <div className="tpl-meta">
                          <span><b>{t.name}</b><small>{t.category}</small></span>
                          <span className="tpl-colors">
                            {cols.slice(0, 4).map((h) => (
                              <button key={h} style={{ background: h }} className={h === shown ? 'on' : ''}
                                title={`${colors.find((c) => c.hex.toLowerCase() === h.toLowerCase())?.name || h}`} aria-label={`Use on ${h}`}
                                onClick={() => applyTemplate(t, h)} />
                            ))}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
            {tab === 'text' && (
              <>
                <h4>ADD TEXT</h4>
                <textarea rows={2} placeholder="Type your text" value={newText} maxLength={300} onChange={(e) => setNewText(e.target.value)} />
                <button className="btn btn-black btn-block" onClick={() => addText()}>ADD TEXT</button>
                <h4 className="mt-s">TEXT STYLES</h4>
                <div className="preset-grid">
                  {TEXT_PRESETS.map((p) => (
                    <button key={p.label} onClick={() => addText(p)} style={{ fontFamily: `studio-${p.fontFamily}` }}>{p.text}</button>
                  ))}
                </div>
                <p className="studio-hint">New text goes on the piece you last clicked. Drag it anywhere on the front, back or sleeves — on the flat pieces or right on the 3D shirt. Use the corner handle to resize and the round handle to rotate.</p>
              </>
            )}
            {tab === 'stickers' && (
              <>
                <h4>STICKERS & GRAPHICS</h4>
                <p className="studio-hint">Click to add, or drag onto a piece or the 3D shirt.</p>
                <div className="sticker-grid">
                  {studio.stickers.map((st) => (
                    <button key={st.id} title={st.name} draggable onClick={() => addSticker(st)}
                      onDragStart={(e) => e.dataTransfer.setData('application/x-sticker', JSON.stringify(st))}>
                      <img src={`${API_URL}${st.url}`} alt={st.name} draggable={false} />
                    </button>
                  ))}
                </div>
              </>
            )}
            {tab === 'upload' && (
              <>
                <h4>UPLOAD ARTWORK</h4>
                <label className={`upload-drop ${uploading ? 'busy' : ''}`}
                  onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); uploadFiles(e.dataTransfer.files); }}>
                  <input type="file" accept="image/png,image/jpeg,image/svg+xml,.svg" hidden
                    onClick={(e) => { if (!customer) { e.preventDefault(); requireLogin('Please log in to upload your artwork'); } }}
                    onChange={(e) => { uploadFiles(e.target.files); e.target.value = ''; }} />
                  <I.Upload width={28} height={28} />
                  <b>{uploading ? 'UPLOADING…' : 'CHOOSE FILE OR DROP IT HERE'}</b>
                  <span>PNG, JPG or SVG · up to 25 MB</span>
                </label>
                {uploadError && <div className="error-box">{uploadError}</div>}
                <p className="studio-hint">For a sharp print use high-resolution artwork: about 3500 × 4700 px for a full front, or a transparent PNG / SVG.</p>
                {library.length > 0 && <h4 className="mt-s">YOUR UPLOADS</h4>}
                <div className="sticker-grid uploads">
                  {library.map((a) => (
                    <div key={a.id} className="upload-item">
                      <button title={a.name} draggable onClick={() => addAsset(a)}
                        onDragStart={(e) => e.dataTransfer.setData('application/x-asset', JSON.stringify(a))}>
                        <img src={img(a.url)} alt={a.name} draggable={false} />
                      </button>
                      <button className="upload-del" title="Delete" onClick={async () => {
                        try { await api.deleteAsset(a.id); setLibrary((l) => l.filter((x) => x.id !== a.id)); } catch (e) { setUploadError(e.message); }
                      }}><I.Trash width={14} height={14} /></button>
                    </div>
                  ))}
                </div>
              </>
            )}
            {tab === 'layers' && (
              <>
                <h4>LAYERS</h4>
                {elements.length === 0 && <p className="studio-hint">Nothing on your T-shirt yet.</p>}
                <div className="layer-list">
                  {[...elements].reverse().map((e, i) => (
                    <div key={e.id} className={`layer ${e.id === selectedId ? 'on' : ''}`} onClick={() => setSelectedId(e.id)}>
                      <span className="layer-thumb">{e.type === 'text' ? <span style={{ fontFamily: `studio-${e.fontFamily}`, color: e.color }}>Aa</span> : <img src={img(e.src)} alt="" />}</span>
                      <span className="layer-name">{e.type === 'text' ? e.text.split('\n')[0] : e.source === 'sticker' ? 'Sticker' : 'Artwork'}<small>{SURFACE_LABELS[e.zone] || ''}</small></span>
                      <button title="Move up" disabled={i === 0} onClick={(ev) => { ev.stopPropagation(); moveLayer(e.id, 1); }}><I.Up /></button>
                      <button title="Move down" disabled={i === elements.length - 1} onClick={(ev) => { ev.stopPropagation(); moveLayer(e.id, -1); }}><I.Down /></button>
                      <button title="Delete" onClick={(ev) => { ev.stopPropagation(); removeEl(e.id); }}><I.Trash /></button>
                    </div>
                  ))}
                </div>
                <p className="studio-hint">Printing is charged per area used: front, back and each sleeve.</p>
              </>
            )}
          </div>
        </aside>

        {/* flat pattern pieces */}
        <main className="studio-stage">
          <PatternEditor pat={pat} color={doc.color} elements={elements} selectedId={selectedId} images={images.current}
            assetsVersion={assetsVersion} onFont={bump} apiRef={editorApi} activeZone={activeZone} onZone={setActiveZone}
            onDropAt={(e, at) => dropItem(e, at)} {...editCallbacks} />
          {elements.length === 0 && <div className="stage-label">ADD TEXT, STICKERS OR ARTWORK · DRAG THEM ANYWHERE ON THE PIECES</div>}
          <div className="studio-mobile-bar">
            <button onClick={() => setMobilePanel(mobilePanel === 'add' ? '' : 'add')} className={mobilePanel === 'add' ? 'on' : ''}>ADD</button>
            <button onClick={() => setMobilePanel(mobilePanel === 'edit' ? '' : 'edit')} className={mobilePanel === 'edit' ? 'on' : ''} disabled={!sel}>EDIT</button>
            <button onClick={() => open3d(true)}>3D VIEW</button>
            <button onClick={() => setMobilePanel(mobilePanel === 'product' ? '' : 'product')} className={mobilePanel === 'product' ? 'on' : ''}>COLOUR & SIZE</button>
          </div>
        </main>

        {/* right sidebar */}
        <aside className={`studio-right ${mobilePanel === 'edit' || mobilePanel === 'product' ? 'm-open' : ''} m-${mobilePanel}`}>
          {/* live 3D preview: a card here, or large over the editor */}
          <div className={`tee3d ${big3d ? 'big' : ''}`} onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => dropItem(e, sceneApi.current?.pick(e.clientX, e.clientY))}>
            <Suspense fallback={<div className="studio-loading over"><div className="spinner" /></div>}>
              <TeeScene fit={fit} mockup={mockup} color={doc.color} elements={elements} selectedId={selectedId} preview={false} compact={!big3d}
                images={images.current} assetsVersion={assetsVersion} onFont={bump} apiRef={sceneApi} view={view} autoRotate={autoRotate}
                {...editCallbacks} />
            </Suspense>
            <span className="tee3d-tag">3D</span>
            {mockupsFor(fit).length > 1 && (
              <div className="tee3d-models">
                {mockupsFor(fit).map((m) => (
                  <button key={m.id} className={shownMockup === m.id ? 'on' : ''}
                    onClick={() => setMockup(m.id)}>{m.label}</button>
                ))}
              </div>
            )}
            <div className="tee3d-tools">
              <button title="Rotate 360°" className={autoRotate ? 'on' : ''} onClick={() => setAutoRotate(!autoRotate)}><I.Rotate width={18} height={18} /></button>
              {big3d && <button title="Zoom in" onClick={() => sceneApi.current?.zoom?.(0.8)}><I.Plus width={18} height={18} /></button>}
              {big3d && <button title="Zoom out" onClick={() => sceneApi.current?.zoom?.(1.25)}><I.Minus width={18} height={18} /></button>}
              <button title={big3d ? 'Close the large view' : 'Open the large 3D view'} onClick={() => open3d(!big3d)}>
                {big3d ? <I.Close width={18} height={18} /> : <I.Expand width={18} height={18} />}
              </button>
            </div>
            <div className="studio-views">
              {VIEWS.map(([k, label]) => (
                <button key={k} className={view.name === k ? 'on' : ''} onClick={() => goView(k)}>{label}</button>
              ))}
            </div>
            {big3d && <div className="tee3d-hint">Drag to turn the shirt · drag a print to move it · scroll to zoom</div>}
          </div>
          <div className="sr-scroll">
          <section className="sr-product">
            {products.length > 1 && (
              <div className="sr-block">
                <h4>T-SHIRT</h4>
                <div className="tee-switch">
                  {products.map((p) => (
                    <button key={p.id} className={p.id === product.id ? 'on' : ''} onClick={() => {
                      if (p.custom_config.fit !== fit) { // same place on the other shape's pieces
                        const to = pattern(p.custom_config.fit).panels;
                        setEls((els) => els.map((e) => ({ ...e, x: (e.x / pieces[e.zone].w) * to[e.zone].w, y: (e.y / pieces[e.zone].h) * to[e.zone].h })));
                      }
                      setProduct(p);
                      if (!p.custom_config.colors.some((c) => c.hex === doc.color)) update((d) => ({ ...d, color: p.custom_config.colors[0].hex }));
                      navigate(`/customize/${p.slug}${designId ? `?design=${designId}` : ''}`, { replace: true });
                    }}>
                      <b>{p.title.replace(/^Custom /, '')}</b><span>{rupees(p.price)}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="sr-block">
              <h4>COLOUR: <span className="muted">{colors.find((c) => c.hex === doc.color)?.name || ''}</span></h4>
              <div className="swatches">
                {colors.map((c) => (
                  <button key={c.hex} title={c.name} className={c.hex === doc.color ? 'on' : ''} style={{ background: c.hex }}
                    onClick={() => update((d) => ({ ...d, color: c.hex }))} aria-label={c.name} />
                ))}
              </div>
            </div>
            <div className="sr-block">
              <h4>SIZE {sizeError && !doc.size && <span className="red small"> · please select a size</span>}</h4>
              <div className="sizes">
                {product.variants.map((v) => (
                  <button key={v.id} className={`size ${doc.size === v.size ? 'on' : ''} ${v.stock < 1 ? 'oos' : ''}`} disabled={v.stock < 1}
                    onClick={() => { setSizeError(false); update((d) => ({ ...d, size: v.size }), { merge: 'size' }); }}>{v.size}</button>
                ))}
              </div>
              {doc.size && product.variants.find((v) => v.size === doc.size)?.stock <= 5 && (
                <div className="small orange">Only {product.variants.find((v) => v.size === doc.size).stock} left in {doc.size}</div>
              )}
            </div>
          </section>

          <section className="sr-props">
            <h4>{sel ? (sel.type === 'text' ? 'TEXT' : sel.source === 'sticker' ? 'STICKER' : 'ARTWORK') : 'EDIT'}</h4>
            {!sel && <p className="studio-hint">Select text or artwork on the pieces or the 3D shirt to edit it, or add something from the left panel.</p>}
            {sel?.type === 'text' && (
              <>
                <textarea rows={2} value={sel.text} maxLength={300}
                  onChange={(e) => patchEl(sel.id, { text: e.target.value }, { merge: `text-${sel.id}` })} />
                <label className="prop">FONT</label>
                <div className="font-list">
                  {FONTS.map((f) => (
                    <button key={f.id} className={sel.fontFamily === f.id ? 'on' : ''} style={{ fontFamily: `studio-${f.id}` }}
                      onClick={() => patchEl(sel.id, { fontFamily: f.id })}>{f.name}</button>
                  ))}
                </div>
                <Range label="SIZE" unit="mm" min={4} max={200} value={sel.fontSize}
                  onChange={(v, done) => patchEl(sel.id, { fontSize: v }, done ? {} : { merge: `fs-${sel.id}` })} />
                <div className="prop-row">
                  <div className="toggle-group">
                    <button className={sel.bold ? 'on' : ''} onClick={() => patchEl(sel.id, { bold: !sel.bold })} title="Bold"><b>B</b></button>
                    <button className={sel.italic ? 'on' : ''} onClick={() => patchEl(sel.id, { italic: !sel.italic })} title="Italic"><i>I</i></button>
                  </div>
                  <div className="toggle-group">
                    {['left', 'center', 'right'].map((a) => (
                      <button key={a} className={sel.align === a ? 'on' : ''} onClick={() => patchEl(sel.id, { align: a })} title={`Align ${a}`}><I.Align a={a} /></button>
                    ))}
                  </div>
                </div>
                {(() => { const v = fontVariant(sel.fontFamily, sel.bold, sel.italic); return (v.fakeBold || v.fakeItalic) ? <p className="studio-hint">{v.font.name} has no {[v.fakeBold && 'bold', v.fakeItalic && 'italic'].filter(Boolean).join(' / ')} style, so it is simulated.</p> : null; })()}
                <label className="prop">COLOUR</label>
                <ColorPicker value={sel.color} onChange={(c) => patchEl(sel.id, { color: c }, { merge: `color-${sel.id}` })} />
                <Range label="LETTER SPACING" unit="mm" min={0} max={12} step={0.1} value={sel.letterSpacing || 0}
                  onChange={(v) => patchEl(sel.id, { letterSpacing: v }, { merge: `ls-${sel.id}` })} />
                <Range label="OUTLINE" unit="mm" min={0} max={5} step={0.1} value={sel.strokeWidth || 0}
                  onChange={(v) => patchEl(sel.id, { strokeWidth: v }, { merge: `sw-${sel.id}` })} />
                {sel.strokeWidth > 0 && <ColorPicker value={sel.strokeColor} onChange={(c) => patchEl(sel.id, { strokeColor: c }, { merge: `sc-${sel.id}` })} />}
              </>
            )}
            {sel?.type === 'image' && (
              <>
                <Range label="WIDTH" unit="mm" min={5} max={600} value={sel.w}
                  onChange={(v) => patchEl(sel.id, { w: v }, { merge: `w-${sel.id}` })} />
                <div className="muted small">Height {Math.round(sel.w * sel.aspect)} mm</div>
                {lowDpi !== null && (
                  <div className={`dpi ${lowDpi < 150 ? 'bad' : lowDpi < 250 ? 'ok' : 'good'}`}>
                    Print quality: <b>{lowDpi} DPI</b> — {lowDpi < 150 ? 'too low at this size; make it smaller or upload a bigger image' : lowDpi < 250 ? 'good' : 'excellent'}
                  </div>
                )}
                <Range label="OPACITY" unit="%" min={10} max={100} value={Math.round((sel.opacity ?? 1) * 100)}
                  onChange={(v) => patchEl(sel.id, { opacity: v / 100 }, { merge: `op-${sel.id}` })} />
                <button className="btn btn-outline btn-sm" onClick={() => patchEl(sel.id, { flipX: !sel.flipX })}><I.Flip /> FLIP</button>
                {sel.source === 'upload' && sel.mime !== 'image/svg+xml' && (() => {
                  const asset = library.find((a) => a.id === sel.assetId);
                  const original = asset?.derived_from && library.find((a) => a.id === asset.derived_from);
                  return (
                    <div className="bg-remove">
                      <label className="prop">BACKGROUND</label>
                      <button className="btn btn-outline btn-sm" disabled={bg.busy} onClick={() => removeBg(sel)}>
                        <I.Wand /> {bg.busy ? 'REMOVING…' : asset?.derived_from ? 'REDO WITH THESE SETTINGS' : 'REMOVE BACKGROUND'}
                      </button>
                      <Range label="STRENGTH" unit="" min={1} max={100} value={bg.strength} onChange={(v) => setBg((b) => ({ ...b, strength: Math.min(100, Math.max(1, Math.round(v))) }))} />
                      <label className="check-row"><input type="checkbox" checked={bg.inside} onChange={(e) => setBg((b) => ({ ...b, inside: e.target.checked }))} /> Also inside letters and closed shapes</label>
                      {original && <button className="btn btn-outline btn-sm" disabled={bg.busy} onClick={() => { swapAsset(sel, original); setBg((b) => ({ ...b, note: '' })); }}>RESTORE ORIGINAL</button>}
                      {bg.note && asset?.derived_from && <div className="muted small">{bg.note}</div>}
                      {bg.error && <div className="error-box">{bg.error}</div>}
                      <p className="studio-hint">Best for logos and photos on a plain background. Raise the strength if some background is left; lower it if parts of your artwork disappear.</p>
                    </div>
                  );
                })()}
              </>
            )}
            {sel && (
              <>
                <Range label="ROTATION" unit="°" min={-180} max={180} value={Math.round(sel.rotation || 0)}
                  onChange={(v) => patchEl(sel.id, { rotation: v }, { merge: `rot-${sel.id}` })} />
                <label className="prop">POSITION ON THE {(SURFACE_LABELS[sel.zone] || '').toUpperCase()} PIECE</label>
                <div className="toggle-group pieces">
                  {Object.keys(pieces).map((z) => (
                    <button key={z} className={sel.zone === z ? 'on' : ''} title={`Move to the ${SURFACE_LABELS[z].toLowerCase()}`} onClick={() => {
                      if (z === sel.zone) return;
                      patchEl(sel.id, { zone: z, x: (sel.x / pieces[sel.zone].w) * pieces[z].w, y: z.endsWith('sleeve') === sel.zone.endsWith('sleeve') ? sel.y : pieces[z].h * (z.endsWith('sleeve') ? 0.45 : 0.3) });
                      setActiveZone(z);
                    }}>{{ front: 'FRONT', back: 'BACK', left_sleeve: 'L SLEEVE', right_sleeve: 'R SLEEVE' }[z]}</button>
                  ))}
                </div>
                <div className="prop-row xy">
                  <label>X <input type="number" value={Math.round(sel.x)} onChange={(e) => moveTo(sel, Number(e.target.value) || 0, sel.y, { merge: `x-${sel.id}` })} /> mm</label>
                  <label>Y <input type="number" value={Math.round(sel.y)} onChange={(e) => moveTo(sel, sel.x, Number(e.target.value) || 0, { merge: `y-${sel.id}` })} /> mm</label>
                </div>
                <div className="prop-actions">
                  <button onClick={() => moveTo(sel, Math.round(pieces[sel.zone].w / 2 * 10) / 10, sel.y)} title="Centre on the piece"><I.CenterH /> CENTRE</button>
                  <button onClick={() => duplicateEl(sel.id)} title="Duplicate (Ctrl+D)"><I.Copy /> COPY</button>
                  <button onClick={() => moveLayer(sel.id, 1)} title="Bring forward"><I.Up /> FWD</button>
                  <button onClick={() => moveLayer(sel.id, -1)} title="Send backward"><I.Down /> BACK</button>
                  <button className="danger" onClick={() => removeEl(sel.id)} title="Delete"><I.Trash /> DELETE</button>
                </div>
                <p className="studio-hint">Drag it on the flat pieces or on the 3D shirt — over a seam onto another piece too. Arrow keys nudge it. Anything past a piece's edge is cut off, like the fabric.</p>
              </>
            )}
          </section>

          </div>

          <section className="sr-buy">
            <div className="price-lines">
              <div className="row-between"><span>{product.title.replace(/^Custom /, '')}</span><span>{rupees(product.price)}</span></div>
              {surfacesUsed(doc.config).map((s) => (
                <div key={s} className="row-between muted"><span>{SURFACE_LABELS[s]} print</span><span>+{rupees(pricing[s])}</span></div>
              ))}
              <div className="row-between total"><span>TOTAL</span><span>{rupees(total)}</span></div>
            </div>
            {error && <div className="error-box">{error}</div>}
            <div className="buy-row">
              <button className="btn btn-black btn-block" disabled={!!busy} onClick={() => toBag(false)}>{busy === 'bag' ? 'ADDING…' : 'ADD TO BAG'}</button>
              <button className="btn btn-outline btn-block" disabled={!!busy} onClick={() => toBag(true)}>{busy === 'buy' ? 'PLEASE WAIT…' : 'ORDER NOW'}</button>
            </div>
            <p className="studio-hint center">Printed with DTF for vivid, long-lasting colour. {designId ? 'Saved in My Designs.' : ''}</p>
          </section>
        </aside>
      </div>
    </div>
  );
}

function Range({ label, unit, min, max, step = 1, value, onChange }) {
  const v = Number(value) || 0;
  return (
    <div className="range">
      <div className="row-between"><label className="prop">{label}</label>
        <span><input type="number" value={Math.round(v * 10) / 10} step={step} onChange={(e) => onChange(clamp(Number(e.target.value) || 0, min, max * 3))} /> {unit}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={clamp(v, min, max)} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

function ColorPicker({ value, onChange }) {
  return (
    <div className="ink-row">
      {INK.map((c) => <button key={c} className={value === c ? 'on' : ''} style={{ background: c }} onClick={() => onChange(c)} aria-label={c} />)}
      <label className="ink-custom" title="Custom colour" style={{ background: INK.includes(value) ? undefined : value }}>
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} />+
      </label>
    </div>
  );
}
