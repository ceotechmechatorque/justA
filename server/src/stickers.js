// Built-in sticker / graphic collection for the T-shirt studio.
// All vector (SVG), so they print sharp at any size. Served at /api/stickers/<id>.svg.

import { ARTWORK } from './artwork.js';

const S = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>`;

const star = (cx, cy, R, r, n = 5) => {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (Math.PI / n) * i - Math.PI / 2;
    const rad = i % 2 ? r : R;
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(2)},${(cy + rad * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(' ');
};

export const STICKERS = [
  { id: 'star', name: 'Star', category: 'Shapes',
    svg: S(200, 200, `<polygon points="${star(100, 106, 96, 40)}" fill="#ffc93c" stroke="#111" stroke-width="7" stroke-linejoin="round"/>`) },
  { id: 'heart', name: 'Heart', category: 'Shapes',
    svg: S(200, 180, `<path d="M100 170 C40 125 6 92 6 52 C6 24 28 6 54 6 C74 6 90 17 100 34 C110 17 126 6 146 6 C172 6 194 24 194 52 C194 92 160 125 100 170Z" fill="#e1302a" stroke="#111" stroke-width="7" stroke-linejoin="round"/><path d="M40 52 C40 36 50 28 62 28" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity=".8"/>`) },
  { id: 'bolt', name: 'Lightning', category: 'Shapes',
    svg: S(140, 220, `<polygon points="88,6 14,124 66,124 46,214 128,84 76,84 104,6" fill="#ffe14d" stroke="#111" stroke-width="7" stroke-linejoin="round"/>`) },
  { id: 'flame', name: 'Flame', category: 'Street',
    svg: S(170, 220, `<path d="M85 214 C34 214 8 178 8 140 C8 96 42 76 48 34 C70 54 76 74 74 96 C92 82 98 56 92 8 C140 40 162 92 162 140 C162 182 134 214 85 214Z" fill="#ff5a1f" stroke="#111" stroke-width="7" stroke-linejoin="round"/><path d="M85 200 C60 200 46 182 46 162 C46 138 64 128 68 106 C80 118 84 130 82 144 C94 136 100 122 98 100 C118 118 124 140 124 160 C124 184 108 200 85 200Z" fill="#ffd23c"/>`) },
  { id: 'smiley', name: 'Smiley', category: 'Fun',
    svg: S(200, 200, `<circle cx="100" cy="100" r="92" fill="#ffd400" stroke="#111" stroke-width="7"/><ellipse cx="70" cy="80" rx="10" ry="18" fill="#111"/><ellipse cx="130" cy="80" rx="10" ry="18" fill="#111"/><path d="M50 118 Q100 172 150 118" fill="none" stroke="#111" stroke-width="9" stroke-linecap="round"/>`) },
  { id: 'crown', name: 'Crown', category: 'Street',
    svg: S(220, 170, `<path d="M18 140 L8 40 L62 84 L110 14 L158 84 L212 40 L202 140Z" fill="#f2b705" stroke="#111" stroke-width="7" stroke-linejoin="round"/><rect x="18" y="140" width="184" height="24" rx="4" fill="#d99a00" stroke="#111" stroke-width="7"/><circle cx="110" cy="104" r="12" fill="#e1302a" stroke="#111" stroke-width="5"/><circle cx="58" cy="114" r="8" fill="#2f80ed" stroke="#111" stroke-width="4"/><circle cx="162" cy="114" r="8" fill="#2f80ed" stroke="#111" stroke-width="4"/>`) },
  { id: 'peace', name: 'Peace', category: 'Fun',
    svg: S(200, 200, `<circle cx="100" cy="100" r="88" fill="none" stroke="#111" stroke-width="18"/><path d="M100 12 V188 M100 100 L38 162 M100 100 L162 162" stroke="#111" stroke-width="18" stroke-linecap="round"/>`) },
  { id: 'sun', name: 'Sun', category: 'Nature',
    svg: S(220, 220, `${Array.from({ length: 12 }, (_, i) => `<rect x="104" y="6" width="12" height="40" rx="6" fill="#ff9f1c" transform="rotate(${i * 30} 110 110)"/>`).join('')}<circle cx="110" cy="110" r="58" fill="#ffcf3c" stroke="#111" stroke-width="6"/>`) },
  { id: 'moon', name: 'Moon & stars', category: 'Nature',
    svg: S(220, 200, `<path d="M120 10 A92 92 0 1 0 210 120 A72 72 0 1 1 120 10Z" fill="#f5e6a8" stroke="#111" stroke-width="6"/><polygon points="${star(48, 46, 20, 8)}" fill="#ffd400"/><polygon points="${star(176, 40, 13, 5)}" fill="#ffd400"/>`) },
  { id: 'flower', name: 'Flower', category: 'Nature',
    svg: S(200, 200, `${Array.from({ length: 8 }, (_, i) => `<ellipse cx="100" cy="48" rx="26" ry="44" fill="#ff7eb6" stroke="#111" stroke-width="5" transform="rotate(${i * 45} 100 100)"/>`).join('')}<circle cx="100" cy="100" r="30" fill="#ffd400" stroke="#111" stroke-width="5"/>`) },
  { id: 'palm', name: 'Palm tree', category: 'Nature',
    svg: S(200, 230, `<path d="M98 222 C104 170 112 120 104 74" fill="none" stroke="#7a4a1d" stroke-width="16" stroke-linecap="round"/><path d="M104 74 C70 40 30 44 8 70 C40 58 70 62 104 74Z M104 74 C80 30 96 10 120 6 C110 30 108 50 104 74Z M104 74 C136 40 174 42 194 66 C164 58 136 62 104 74Z M104 74 C140 74 170 96 178 126 C150 100 128 88 104 74Z M104 74 C70 76 42 98 34 128 C62 102 82 90 104 74Z" fill="#2e9e4f" stroke="#111" stroke-width="5" stroke-linejoin="round"/><rect x="40" y="214" width="120" height="12" rx="6" fill="#e9c46a"/>`) },
  { id: 'rocket', name: 'Rocket', category: 'Fun',
    svg: S(160, 240, `<path d="M80 8 C122 44 130 110 116 168 L44 168 C30 110 38 44 80 8Z" fill="#f1f1f1" stroke="#111" stroke-width="7"/><circle cx="80" cy="82" r="20" fill="#5bc0eb" stroke="#111" stroke-width="6"/><path d="M44 128 L12 178 L48 168Z M116 128 L148 178 L112 168Z" fill="#e1302a" stroke="#111" stroke-width="6" stroke-linejoin="round"/><path d="M56 170 C56 200 80 232 80 232 C80 232 104 200 104 170Z" fill="#ff9f1c" stroke="#111" stroke-width="5"/>`) },
  { id: 'wave', name: 'Wave', category: 'Nature',
    svg: S(240, 160, `<path d="M8 150 C8 70 60 14 130 14 C180 14 214 46 214 84 C214 116 190 132 168 132 C146 132 132 118 132 100 C132 86 142 76 156 78 C140 56 96 60 80 100 C70 126 72 140 80 150Z" fill="#2a7de1" stroke="#111" stroke-width="7" stroke-linejoin="round"/><path d="M8 150 H232" stroke="#111" stroke-width="7" stroke-linecap="round"/>`) },
  { id: 'eye', name: 'Eye', category: 'Street',
    svg: S(240, 140, `<path d="M8 70 C60 6 180 6 232 70 C180 134 60 134 8 70Z" fill="#fff" stroke="#111" stroke-width="8" stroke-linejoin="round"/><circle cx="120" cy="70" r="40" fill="#2a9d8f" stroke="#111" stroke-width="6"/><circle cx="120" cy="70" r="18" fill="#111"/><circle cx="108" cy="58" r="8" fill="#fff"/>`) },
  { id: 'cherry', name: 'Cherries', category: 'Fun',
    svg: S(200, 220, `<path d="M70 150 C76 100 100 50 150 14 M130 158 C130 110 136 60 150 14" fill="none" stroke="#2e7d32" stroke-width="8" stroke-linecap="round"/><path d="M150 14 C170 14 190 26 196 44 C176 46 160 36 150 14Z" fill="#43a047" stroke="#111" stroke-width="5"/><circle cx="64" cy="170" r="42" fill="#d90429" stroke="#111" stroke-width="7"/><circle cx="138" cy="174" r="40" fill="#d90429" stroke="#111" stroke-width="7"/><circle cx="50" cy="156" r="10" fill="#fff" opacity=".7"/><circle cx="124" cy="160" r="9" fill="#fff" opacity=".7"/>`) },
  { id: 'sparkle', name: 'Sparkle', category: 'Shapes',
    svg: S(200, 200, `<path d="M100 4 C108 70 130 92 196 100 C130 108 108 130 100 196 C92 130 70 108 4 100 C70 92 92 70 100 4Z" fill="#111"/>`) },
  // Stickers never use <text>: fonts differ between machines, so everything is drawn as shapes.
  { id: 'seal', name: 'Seal', category: 'Shapes',
    svg: S(240, 240, `<polygon points="${star(120, 120, 116, 100, 24)}" fill="#111"/><circle cx="120" cy="120" r="84" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="6 8"/><polygon points="${star(120, 120, 46, 19)}" fill="#fff"/><rect x="40" y="176" width="160" height="10" rx="5" fill="#e1302a"/>`) },
  { id: 'checker', name: 'Checkerboard', category: 'Shapes',
    svg: S(200, 200, Array.from({ length: 25 }, (_, i) => ((Math.floor(i / 5) + i) % 2 ? '' : `<rect x="${(i % 5) * 40}" y="${Math.floor(i / 5) * 40}" width="40" height="40" fill="#111"/>`)).join('')) },
  { id: 'arrow', name: 'Arrow', category: 'Shapes',
    svg: S(240, 120, `<path d="M8 44 H150 V8 L232 60 L150 112 V76 H8Z" fill="#111" stroke="#111" stroke-width="4" stroke-linejoin="round"/>`) },
  { id: 'globe', name: 'Globe', category: 'Street',
    svg: S(200, 200, `<circle cx="100" cy="100" r="92" fill="#fff" stroke="#111" stroke-width="7"/><ellipse cx="100" cy="100" rx="40" ry="92" fill="none" stroke="#111" stroke-width="6"/><path d="M8 100 H192 M24 52 H176 M24 148 H176" stroke="#111" stroke-width="6"/><path d="M100 8 V192" stroke="#111" stroke-width="6"/>`) },
];

// Illustrated artwork (anime style, comic heroes, characters, retro) — see artwork.js.
STICKERS.push(...ARTWORK);

const SIZE_RE = /viewBox="0 0 ([\d.]+) ([\d.]+)"/;
export const stickerList = () => STICKERS.map(({ id, name, category, svg }) => {
  const [, w, h] = svg.match(SIZE_RE);
  return { id, name, category, aspect: Number(h) / Number(w), url: `/api/stickers/${id}.svg` };
});
export const stickerSvg = (id) => STICKERS.find((s) => s.id === id)?.svg || null;
