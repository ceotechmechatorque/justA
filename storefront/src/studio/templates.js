// Ready-made designs: starting points customers can apply in the studio and then change freely.
// All artwork is the store's own (server/src/artwork.js + stickers.js), so it can be printed and sold.
//
// Each template has a layout per fit. The oversized tee has bigger pieces and a looser, streetwear look, so its
// layouts use larger prints and lean on the back; the regular tee keeps them chest-sized.
// Positions: fx/fy are fractions of the piece's width/height (front from the front, back from behind:
// fx > 0.5 on the front is the wearer's left chest). Sizes (w, size) are millimetres as printed.
// Text colour: a hex, 'ink' (black on light shirts, white on dark ones) or { l, d } for light / dark shirts.
import { pattern } from '../../../shared/pattern.js';
import { isDark } from './draw.js';

const W = '#f5f5f2'; const K = '#1b1b1d'; const G = '#b9babd'; const N = '#1f2a44';
const O = '#5b5f3f'; const M = '#5e1f2a'; const S = '#d8c7a6'; const B = '#9cc3e0';

export const TEMPLATE_CATEGORIES = ['All', 'Anime', 'Comic', 'Characters', 'Retro'];

const art = (s, zone, fx, fy, w, rot = 0) => ({ s, zone, fx, fy, w, rot });
const txt = (t, zone, fx, fy, font, size, c = 'ink', more = {}) => ({ t, zone, fx, fy, font, size, c, ...more });

export const TEMPLATES = [
  // ---------- Anime ----------
  {
    id: 'wandering-ronin', name: 'Wandering Ronin', category: 'Anime', colors: [S, W, G],
    regular: [art('ronin', 'back', 0.5, 0.33, 250), txt('THE WANDERING BLADE', 'back', 0.5, 0.56, 'oswald', 17, 'ink', { ls: 5 }), art('ronin', 'front', 0.69, 0.25, 64)],
    oversized: [art('ronin', 'back', 0.5, 0.36, 340), txt('THE WANDERING BLADE', 'back', 0.5, 0.64, 'oswald', 22, 'ink', { ls: 7 }), art('ronin', 'front', 0.7, 0.24, 78), txt('RONIN', 'left_sleeve', 0.5, 0.55, 'bebas-neue', 20, 'ink', { ls: 3 })],
  },
  {
    id: 'spirit-fox', name: 'Spirit Fox', category: 'Anime', colors: [K, N, M],
    regular: [art('kitsune', 'back', 0.5, 0.32, 200), txt('SPIRIT FOX', 'back', 0.5, 0.56, 'bebas-neue', 36, W, { ls: 9 }), art('kitsune', 'front', 0.69, 0.25, 58)],
    oversized: [art('kitsune', 'back', 0.5, 0.35, 270), txt('SPIRIT FOX', 'back', 0.5, 0.64, 'bebas-neue', 48, W, { ls: 12 }), art('kitsune', 'front', 0.7, 0.24, 70), txt('KITSUNE', 'right_sleeve', 0.5, 0.55, 'bebas-neue', 18, '#e1302a', { ls: 3 })],
  },
  {
    id: 'oni-mask', name: 'Demon Mode', category: 'Anime', colors: [K, O, G],
    regular: [art('oni', 'front', 0.5, 0.33, 210), txt('DEMON MODE', 'front', 0.5, 0.56, 'permanent-marker', 34, { l: '#a3161f', d: '#ff4b3e' })],
    oversized: [art('oni', 'back', 0.5, 0.36, 320), txt('DEMON MODE', 'back', 0.5, 0.64, 'permanent-marker', 46, { l: '#a3161f', d: '#ff4b3e' }), art('oni', 'front', 0.7, 0.24, 72)],
  },
  {
    id: 'neo-tokyo', name: 'Neo Tokyo', category: 'Anime', colors: [K, N, M],
    regular: [art('neo-city', 'front', 0.5, 0.31, 250), txt('NEO TOKYO', 'front', 0.5, 0.515, 'anton', 44, '#ff4fa3', { ls: 7 })],
    oversized: [art('neo-city', 'back', 0.5, 0.36, 370), txt('NEO TOKYO', 'back', 0.5, 0.645, 'anton', 62, '#ff4fa3', { ls: 10 }), txt('NEO TOKYO', 'front', 0.7, 0.23, 'anton', 15, '#ff4fa3', { ls: 2.5 })],
  },
  {
    id: 'sakura', name: 'Sakura Season', category: 'Anime', colors: [W, S, B, K],
    regular: [art('sakura', 'front', 0.6, 0.26, 230, -6), txt('Bloom where you are', 'back', 0.5, 0.2, 'pacifico', 30, { l: '#c2185b', d: '#ffb7d0' }), art('sakura', 'back', 0.5, 0.33, 300)],
    oversized: [art('sakura', 'front', 0.66, 0.22, 150, -10), art('sakura', 'back', 0.5, 0.3, 420), txt('Bloom where you are', 'back', 0.5, 0.47, 'pacifico', 40, { l: '#c2185b', d: '#ffb7d0' })],
  },
  {
    id: 'unit-07', name: 'Unit-07', category: 'Anime', colors: [G, W, N, K],
    regular: [art('mecha', 'front', 0.5, 0.32, 180), txt('UNIT-07', 'front', 0.5, 0.53, 'roboto-mono', 30, 'ink', { bold: true, ls: 4 })],
    oversized: [art('mecha', 'back', 0.5, 0.35, 290), txt('UNIT-07 // PILOT', 'back', 0.5, 0.6, 'roboto-mono', 30, 'ink', { bold: true, ls: 3 }), txt('UNIT-07', 'front', 0.7, 0.23, 'roboto-mono', 13, 'ink', { bold: true, ls: 1.5 }), txt('07', 'left_sleeve', 0.5, 0.55, 'press-start-2p', 18, '#e1302a')],
  },
  {
    id: 'big-wave', name: 'Ride the Wave', category: 'Anime', colors: [W, S, B, G],
    regular: [art('big-wave', 'back', 0.5, 0.33, 290), txt('RIDE THE WAVE', 'back', 0.5, 0.55, 'bebas-neue', 34, '#1d4e89', { ls: 8 }), art('big-wave', 'front', 0.69, 0.24, 72)],
    oversized: [art('big-wave', 'back', 0.5, 0.35, 390), txt('RIDE THE WAVE', 'back', 0.5, 0.62, 'bebas-neue', 46, '#1d4e89', { ls: 11 }), art('big-wave', 'front', 0.7, 0.23, 86)],
  },
  {
    id: 'twin-blades', name: 'Twin Blades', category: 'Anime', colors: [G, W, S],
    regular: [art('katanas', 'back', 0.5, 0.33, 260), txt('TWIN BLADES', 'back', 0.5, 0.57, 'oswald', 30, 'ink', { bold: true, ls: 10 })],
    oversized: [art('katanas', 'back', 0.5, 0.35, 360), txt('TWIN BLADES', 'back', 0.5, 0.63, 'oswald', 40, 'ink', { bold: true, ls: 12 }), art('katanas', 'front', 0.7, 0.23, 74)],
  },

  // ---------- Comic ----------
  {
    id: 'everyday-hero', name: 'Everyday Hero', category: 'Comic', colors: [N, G, W, K],
    regular: [art('hero-crest', 'front', 0.5, 0.31, 170), txt('EVERYDAY HERO', 'front', 0.5, 0.52, 'bungee', 30, { l: N, d: '#ffd000' })],
    oversized: [art('hero-crest', 'back', 0.5, 0.35, 280), txt('OFF-DUTY HERO', 'back', 0.5, 0.63, 'bungee', 40, { l: N, d: '#ffd000' }), art('hero-crest', 'front', 0.7, 0.24, 68)],
  },
  {
    id: 'pow', name: 'POW!', category: 'Comic', colors: [W, B, S, G],
    regular: [art('comic-burst', 'front', 0.5, 0.33, 270), txt('POW!', 'front', 0.48, 0.34, 'bungee', 62, W, { rot: -8, stroke: [2.2, '#111111'] })],
    oversized: [art('comic-burst', 'front', 0.5, 0.33, 340), txt('POW!', 'front', 0.48, 0.34, 'bungee', 80, W, { rot: -8, stroke: [2.8, '#111111'] }), txt('KA-BOOM', 'back', 0.5, 0.2, 'bungee', 30, '#e1302a', { stroke: [1.2, '#111111'] })],
  },
  {
    id: 'not-today', name: 'Not Today', category: 'Comic', colors: [W, S, B, G],
    regular: [art('speech-bubble', 'front', 0.5, 0.31, 250), txt('NOT TODAY.', 'front', 0.5, 0.29, 'permanent-marker', 33, '#111111', { rot: -4 })],
    oversized: [art('speech-bubble', 'front', 0.5, 0.31, 320), txt('NOT TODAY.', 'front', 0.5, 0.29, 'permanent-marker', 42, '#111111', { rot: -4 })],
  },
  {
    id: 'secret-identity', name: 'Secret Identity', category: 'Comic', colors: [K, N, G, W],
    regular: [art('hero-mask', 'front', 0.5, 0.3, 210), txt('SECRET IDENTITY', 'front', 0.5, 0.42, 'oswald', 22, 'ink', { ls: 8 })],
    oversized: [art('hero-mask', 'back', 0.5, 0.32, 330), txt('SECRET IDENTITY', 'back', 0.5, 0.46, 'oswald', 30, 'ink', { ls: 11 }), art('hero-mask', 'front', 0.7, 0.23, 80)],
  },
  {
    id: 'speed-mode', name: 'Speed Mode', category: 'Comic', colors: [W, S, G],
    regular: [art('speed-lines', 'front', 0.5, 0.33, 280), txt('SPEED\nMODE', 'front', 0.5, 0.33, 'anton', 46, '#e1302a', { italic: true, stroke: [1.6, W] })],
    oversized: [art('speed-lines', 'back', 0.5, 0.36, 400), txt('SPEED\nMODE', 'back', 0.5, 0.36, 'anton', 66, '#e1302a', { italic: true, stroke: [2.2, W] }), txt('SPEED MODE', 'front', 0.7, 0.23, 'anton', 16, '#e1302a', { italic: true })],
  },
  {
    id: 'pop-art', name: 'Pop Art', category: 'Comic', colors: [W, S, B],
    regular: [art('halftone', 'front', 0.5, 0.33, 250), txt('POP', 'front', 0.5, 0.33, 'anton', 110, '#111111', { ls: 3 })],
    oversized: [art('halftone', 'front', 0.5, 0.33, 330), txt('POP', 'front', 0.5, 0.33, 'anton', 150, '#111111', { ls: 4 }), art('halftone', 'back', 0.5, 0.25, 120)],
  },

  // ---------- Characters ----------
  {
    id: 'space-cadet', name: 'Space Cadet', category: 'Characters', colors: [N, K, B, W],
    regular: [art('astro-cat', 'front', 0.5, 0.32, 170), txt('SPACE CADET', 'front', 0.5, 0.53, 'press-start-2p', 17, { l: N, d: W })],
    oversized: [art('astro-cat', 'back', 0.5, 0.35, 260), txt('SPACE CADET', 'back', 0.5, 0.62, 'press-start-2p', 24, { l: N, d: W }), art('astro-cat', 'front', 0.7, 0.24, 66)],
  },
  {
    id: 'boo', name: 'Boo!', category: 'Characters', colors: [K, N, M, O],
    regular: [art('ghost', 'front', 0.5, 0.31, 150), txt('BOO!', 'front', 0.5, 0.5, 'bungee', 42, W)],
    oversized: [art('ghost', 'front', 0.5, 0.3, 190), txt('BOO!', 'front', 0.5, 0.5, 'bungee', 54, W), art('ghost', 'right_sleeve', 0.5, 0.55, 56)],
  },
  {
    id: 'beep-boop', name: 'Beep Boop', category: 'Characters', colors: [B, W, G, S],
    regular: [art('robo-pal', 'front', 0.5, 0.31, 160), txt('BEEP BOOP', 'front', 0.5, 0.52, 'press-start-2p', 18, N)],
    oversized: [art('robo-pal', 'front', 0.5, 0.3, 200), txt('BEEP BOOP', 'front', 0.5, 0.52, 'press-start-2p', 22, N), txt('HELLO, HUMAN.', 'back', 0.5, 0.2, 'press-start-2p', 16, N)],
  },
  {
    id: 'ramen-club', name: 'Ramen Club', category: 'Characters', colors: [W, S, K, B],
    regular: [art('ramen', 'front', 0.5, 0.31, 190), txt('RAMEN CLUB', 'front', 0.5, 0.51, 'bungee', 30, { l: '#c8102e', d: '#ff5a5f' })],
    oversized: [art('ramen', 'back', 0.5, 0.34, 300), txt('SLURP RESPONSIBLY', 'back', 0.5, 0.58, 'bebas-neue', 40, { l: '#c8102e', d: '#ff5a5f' }, { ls: 6 }), txt('RAMEN CLUB', 'front', 0.7, 0.23, 'bungee', 14, { l: '#c8102e', d: '#ff5a5f' })],
  },
  {
    id: 'rawr', name: 'Rawr', category: 'Characters', colors: [W, S, B, G],
    regular: [art('dino', 'front', 0.5, 0.31, 180), txt('RAWR', 'front', 0.5, 0.51, 'bungee', 44, '#2f8f5b')],
    oversized: [art('dino', 'front', 0.5, 0.31, 230), txt('RAWR', 'front', 0.5, 0.53, 'bungee', 58, '#2f8f5b'), art('dino', 'left_sleeve', 0.5, 0.55, 60)],
  },
  {
    id: 'take-me', name: 'Take Me With You', category: 'Characters', colors: [K, N, O, M],
    regular: [art('ufo', 'front', 0.5, 0.31, 220), txt('TAKE ME WITH YOU', 'front', 0.5, 0.5, 'bebas-neue', 32, W, { ls: 6 })],
    oversized: [art('ufo', 'back', 0.5, 0.34, 330), txt('TAKE ME WITH YOU', 'back', 0.5, 0.6, 'bebas-neue', 44, W, { ls: 9 }), art('ufo', 'front', 0.7, 0.23, 78)],
  },

  // ---------- Retro ----------
  {
    id: 'stay-wild', name: 'Stay Wild', category: 'Retro', colors: [K, N, M, S],
    regular: [art('retro-sunset', 'front', 0.5, 0.3, 240), txt('Stay Wild', 'front', 0.5, 0.42, 'pacifico', 48, { l: '#d9480f', d: '#ffb627' }, { rot: -6 })],
    oversized: [art('retro-sunset', 'back', 0.5, 0.32, 360), txt('Stay Wild', 'back', 0.5, 0.48, 'pacifico', 66, { l: '#d9480f', d: '#ffb627' }, { rot: -6 }), txt('Stay Wild', 'front', 0.7, 0.23, 'pacifico', 18, { l: '#d9480f', d: '#ffb627' })],
  },
  {
    id: 'memento-mori', name: 'Memento Mori', category: 'Retro', colors: [K, M, O, G],
    regular: [art('skull', 'back', 0.5, 0.31, 210), txt('MEMENTO MORI', 'back', 0.5, 0.55, 'playfair-display', 30, { l: '#1b1b1d', d: '#f2efe6' }, { ls: 8 }), art('skull', 'front', 0.69, 0.24, 56)],
    oversized: [art('skull', 'back', 0.5, 0.34, 290), txt('MEMENTO MORI', 'back', 0.5, 0.62, 'playfair-display', 40, { l: '#1b1b1d', d: '#f2efe6' }, { ls: 10 }), art('skull', 'front', 0.7, 0.23, 66)],
  },
];

const colorFor = (c, shirt) => {
  const dark = isDark(shirt);
  if (c === 'ink') return dark ? '#ffffff' : '#111111';
  if (typeof c === 'object') return dark ? c.d : c.l;
  return c;
};

/** The template's colours this product offers (in the template's order), or all the product's colours. */
export function templateColors(tpl, productColors) {
  const hexes = productColors.map((c) => c.hex.toLowerCase());
  const ok = tpl.colors.filter((h) => hexes.includes(h.toLowerCase()));
  return ok.length ? ok : productColors.map((c) => c.hex);
}

/** Studio elements (config v3) for a template on a fit and shirt colour. stickers: the studio's sticker list. */
export function buildTemplate(tpl, fit, shirt, stickers, uid) {
  const pieces = pattern(fit).panels;
  const byId = new Map((stickers || []).map((s) => [s.id, s]));
  const out = [];
  for (const e of tpl[fit] || tpl.regular) {
    const pc = pieces[e.zone];
    const pos = { zone: e.zone, x: Math.round(e.fx * pc.w * 10) / 10, y: Math.round(e.fy * pc.h * 10) / 10, rotation: e.rot || 0, opacity: 1 };
    if (e.s) {
      const st = byId.get(e.s);
      if (!st) continue;
      out.push({ id: uid(), type: 'image', source: 'sticker', sticker: st.id, src: st.url, w: e.w, aspect: st.aspect, ...pos });
    } else {
      out.push({
        id: uid(), type: 'text', text: e.t, fontFamily: e.font, fontSize: e.size, color: colorFor(e.c, shirt),
        bold: !!e.bold, italic: !!e.italic, align: 'center', letterSpacing: e.ls || 0,
        strokeWidth: e.stroke ? e.stroke[0] : 0, strokeColor: e.stroke ? e.stroke[1] : '#ffffff', ...pos,
      });
    }
  }
  return out;
}

/** The piece with the biggest print, to show it first. */
export function mainZone(els) {
  let best = null; let area = -1;
  for (const e of els) {
    const a = e.type === 'text' ? (e.fontSize * e.text.length * 0.6) * e.fontSize : e.w * e.w * e.aspect;
    if (a > area) { area = a; best = e.zone; }
  }
  return best || 'front';
}
