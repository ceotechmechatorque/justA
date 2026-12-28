// Loads the studio fonts. The same .woff files are used by the print exporter on the server,
// and both turn text into vector paths with opentype.js, so the print matches the preview.
import { parse } from 'opentype.js';
import { API_URL } from '../config.js';
import { FONTS, fontVariant } from '../../../shared/design.js';

const pending = new Map();
const loaded = new Map();

export const fontUrl = (file) => `${API_URL}/api/fonts/${file}.woff`;

export function loadFontFile(file) {
  if (!pending.has(file)) {
    pending.set(file, fetch(fontUrl(file))
      .then((r) => { if (!r.ok) throw new Error('font'); return r.arrayBuffer(); })
      .then((buf) => { const f = parse(buf); loaded.set(file, f); return f; })
      .catch((e) => { pending.delete(file); throw e; }));
  }
  return pending.get(file);
}

/** opentype font for a text element if already loaded (else null and starts loading). */
export function fontFor(el, onLoad) {
  const v = fontVariant(el.fontFamily, el.bold, el.italic);
  const f = loaded.get(v.file);
  if (!f) loadFontFile(v.file).then(onLoad, () => {});
  return f || null;
}

/** Registers each font's regular style with CSS so the font picker can show names in their own font. */
let cssDone = false;
export function registerCssFonts() {
  if (cssDone || typeof FontFace === 'undefined') return;
  cssDone = true;
  for (const f of FONTS) {
    const face = new FontFace(`studio-${f.id}`, `url(${fontUrl(`${f.id}-400-normal`)})`);
    face.load().then((ff) => document.fonts.add(ff)).catch(() => {});
  }
}
