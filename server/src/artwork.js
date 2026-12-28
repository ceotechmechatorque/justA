// Original illustrated artwork for the studio's sticker collection and ready-made designs (shared/templates.js):
// anime-style, comic-hero-style, cute characters and retro graphics. All drawn here as vector shapes (no text,
// no outside images), so they print sharp at any size. Every piece is our own: no characters, logos or symbols
// from existing films, comics, anime or brands.

const S = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>`;
const K = '#151515'; // outline ink

const star = (cx, cy, R, r, n = 5, rot = 0) => {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (Math.PI / n) * i - Math.PI / 2 + rot;
    const rad = i % 2 ? r : R;
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
};
/** Irregular burst (comic explosion). */
const burst = (cx, cy, R, r, n, seed = 1) => {
  let s = seed; const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (Math.PI / n) * i - Math.PI / 2;
    const rad = (i % 2 ? r : R) * (0.86 + rnd() * 0.24);
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
};
const blossom = (cx, cy, r, petal = '#ffb7c5', centre = '#d6336c') => `<g transform="translate(${cx} ${cy})">${
  Array.from({ length: 5 }, (_, i) => `<path d="M0 0 C${-r * 0.55} ${-r * 0.35} ${-r * 0.5} ${-r * 1.05} 0 ${-r} C${r * 0.5} ${-r * 1.05} ${r * 0.55} ${-r * 0.35} 0 0Z" fill="${petal}" stroke="${K}" stroke-width="${Math.max(1.5, r * 0.08)}" transform="rotate(${i * 72})"/>`).join('')
}<circle r="${r * 0.22}" fill="${centre}"/></g>`;
const petal = (x, y, s, rot) => `<path d="M0 0 C${-s * 0.5} ${-s * 0.4} ${-s * 0.3} ${-s} 0 ${-s} C${s * 0.3} ${-s} ${s * 0.5} ${-s * 0.4} 0 0Z" fill="#ffc4d0" transform="translate(${x} ${y}) rotate(${rot})"/>`;
const dots = (x0, y0, w, h, step, rMax, colour, fade = 'x') => {
  let out = '';
  for (let y = y0; y <= y0 + h; y += step) {
    for (let x = x0; x <= x0 + w; x += step) {
      const t = fade === 'x' ? (x - x0) / w : fade === 'y' ? (y - y0) / h : Math.hypot(x - x0 - w / 2, y - y0 - h / 2) / (Math.min(w, h) / 2);
      const r = rMax * (1 - Math.min(1, t));
      if (r > 0.6) out += `<circle cx="${x}" cy="${y}" r="${r.toFixed(1)}" fill="${colour}"/>`;
    }
  }
  return out;
};

export const ARTWORK = [
  // ---------------- anime style ----------------
  { id: 'ronin', name: 'Ronin', category: 'Anime',
    svg: S(300, 340, `
      <circle cx="150" cy="138" r="122" fill="#d7263d"/>
      <path d="M30 40 L270 236" stroke="${K}" stroke-width="7" stroke-linecap="round"/>
      <path d="M44 52 L72 75" stroke="#e9e3d5" stroke-width="12" stroke-linecap="round"/>
      <path d="M150 74 L232 118 Q150 108 68 118 Z" fill="${K}"/>
      <path d="M128 118 Q150 112 172 118 L168 142 Q150 152 132 142 Z" fill="${K}"/>
      <path d="M118 146 C96 156 82 176 78 210 L64 300 L236 300 L222 210 C218 176 204 156 182 146 C170 158 130 158 118 146 Z" fill="${K}"/>
      <path d="M172 150 C214 150 246 162 276 150 C252 172 216 176 186 170 Z" fill="${K}"/>
      <path d="M150 166 L150 300" stroke="#d7263d" stroke-width="3" opacity=".9"/>
      <path d="M8 322 C60 300 110 312 150 304 C196 296 240 300 292 316 C240 334 180 326 150 330 C100 336 52 334 8 322 Z" fill="${K}"/>
      <circle cx="40" cy="300" r="5" fill="${K}"/><circle cx="262" cy="296" r="4" fill="${K}"/><circle cx="276" cy="282" r="2.5" fill="${K}"/>`) },
  { id: 'kitsune', name: 'Fox spirit mask', category: 'Anime',
    svg: S(260, 300, `
      <path d="M130 290 C100 270 60 222 40 172 C28 132 36 92 56 72 L40 6 L102 58 C120 52 140 52 158 58 L220 6 L204 72 C224 92 232 132 220 172 C200 222 160 270 130 290 Z" fill="#fbfaf5" stroke="${K}" stroke-width="7" stroke-linejoin="round"/>
      <path d="M52 26 L60 66 L90 56 Z M208 26 L200 66 L170 56 Z" fill="#d7263d"/>
      <path d="M130 72 C118 92 120 108 130 124 C140 108 142 92 130 72 Z" fill="#d7263d"/>
      <circle cx="112" cy="104" r="5" fill="#d7263d"/><circle cx="148" cy="104" r="5" fill="#d7263d"/>
      <path d="M66 152 C84 132 106 130 118 148 C104 160 84 162 66 152 Z M194 152 C176 132 154 130 142 148 C156 160 176 162 194 152 Z" fill="#f2b705" stroke="${K}" stroke-width="5" stroke-linejoin="round"/>
      <ellipse cx="94" cy="148" rx="3.5" ry="9" fill="${K}"/><ellipse cx="166" cy="148" rx="3.5" ry="9" fill="${K}"/>
      <path d="M56 186 C76 194 92 194 106 186 M62 204 C80 212 94 212 106 206 M204 186 C184 194 168 194 154 186 M198 204 C180 212 166 212 154 206" fill="none" stroke="#d7263d" stroke-width="6" stroke-linecap="round"/>
      <path d="M112 248 Q130 262 148 248" fill="none" stroke="${K}" stroke-width="5" stroke-linecap="round"/>
      <ellipse cx="130" cy="278" rx="11" ry="7" fill="${K}"/>`) },
  { id: 'oni', name: 'Oni mask', category: 'Anime',
    svg: S(280, 300, `
      <path d="M30 182 L8 130 L42 140 L26 90 L64 112 L72 70 L140 58 L208 70 L216 112 L254 90 L238 140 L272 130 L250 182 Z" fill="${K}"/>
      <path d="M140 292 C70 292 30 242 34 172 C36 112 72 70 140 66 C208 70 244 112 246 172 C250 242 210 292 140 292 Z" fill="#c1121f" stroke="${K}" stroke-width="7"/>
      <path d="M80 94 C62 62 58 32 74 6 C86 34 100 56 114 76 Z M200 94 C218 62 222 32 206 6 C194 34 180 56 166 76 Z" fill="#f1e3c8" stroke="${K}" stroke-width="6" stroke-linejoin="round"/>
      <path d="M60 120 C80 112 96 112 112 122 M220 120 C200 112 184 112 168 122 M120 96 Q140 86 160 96" fill="none" stroke="#7a0a12" stroke-width="5" stroke-linecap="round"/>
      <path d="M66 142 L126 160 L122 144 L74 126 Z M214 142 L154 160 L158 144 L206 126 Z" fill="${K}"/>
      <ellipse cx="98" cy="174" rx="21" ry="12" fill="#ffd23c" stroke="${K}" stroke-width="5"/><ellipse cx="182" cy="174" rx="21" ry="12" fill="#ffd23c" stroke="${K}" stroke-width="5"/>
      <circle cx="100" cy="174" r="6" fill="${K}"/><circle cx="180" cy="174" r="6" fill="${K}"/>
      <path d="M124 196 Q140 214 156 196" fill="none" stroke="${K}" stroke-width="5" stroke-linecap="round"/>
      <path d="M72 226 Q140 290 208 226 Q140 248 72 226 Z" fill="#3b0a0a" stroke="${K}" stroke-width="6" stroke-linejoin="round"/>
      <path d="M86 236 L100 241 L91 206 Z M194 236 L180 241 L189 206 Z" fill="#f1e3c8" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M118 244 L126 260 L134 245 M146 245 L154 260 L162 244" fill="#f1e3c8" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>`) },
  { id: 'neo-city', name: 'Neon city sunset', category: 'Anime',
    svg: S(320, 270, `
      <defs>
        <linearGradient id="sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe14d"/><stop offset=".55" stop-color="#ff7a3d"/><stop offset="1" stop-color="#ff2e88"/></linearGradient>
        <mask id="cuts"><rect width="320" height="270" fill="#fff"/>${[118, 140, 160, 178, 194].map((y, i) => `<rect x="0" y="${y}" width="320" height="${3 + i * 2}" fill="#000"/>`).join('')}</mask>
      </defs>
      <circle cx="160" cy="130" r="104" fill="url(#sun)" mask="url(#cuts)"/>
      <path d="M0 214 V170 H22 V150 H44 V182 H58 V120 H84 V176 H96 V140 H118 V190 H130 V100 H150 V84 H160 V100 H176 V184 H190 V132 H214 V178 H226 V146 H250 V186 H262 V126 H290 V172 H320 V214 Z" fill="#2b1055"/>
      ${[[64, 130], [64, 150], [72, 140], [136, 112], [144, 130], [136, 150], [166, 116], [196, 146], [204, 160], [268, 136], [276, 152], [232, 156]].map(([x, y]) => `<rect x="${x}" y="${y}" width="5" height="7" fill="#ffd166"/>`).join('')}
      <rect x="0" y="214" width="320" height="56" fill="#170633"/>
      <path d="M0 214 H320 M0 226 H320 M0 242 H320 M0 264 H320 M160 214 L160 270 M160 214 L100 270 M160 214 L40 270 M160 214 L-30 270 M160 214 L220 270 M160 214 L280 270 M160 214 L350 270" stroke="#ff2e88" stroke-width="2.2"/>`) },
  { id: 'sakura', name: 'Cherry blossom branch', category: 'Anime',
    svg: S(340, 200, `
      <path d="M6 150 C70 128 120 120 170 96 C214 74 252 70 300 40 M120 122 C134 100 150 88 178 82 M206 78 C220 96 240 106 268 106 M66 136 C78 156 96 168 122 172" fill="none" stroke="#4a2c22" stroke-width="9" stroke-linecap="round"/>
      ${blossom(178, 80, 22)}${blossom(122, 120, 18)}${blossom(268, 104, 20)}${blossom(300, 40, 18)}${blossom(70, 134, 16)}${blossom(124, 172, 15)}${blossom(226, 66, 14)}
      ${petal(40, 186, 12, 30)}${petal(210, 160, 11, -40)}${petal(320, 120, 10, 70)}${petal(160, 190, 9, 110)}${petal(250, 186, 10, 10)}`) },
  { id: 'mecha', name: 'Mecha helmet', category: 'Anime',
    svg: S(260, 250, `
      <path d="M130 6 L144 62 L116 62 Z" fill="#ffc300" stroke="${K}" stroke-width="5" stroke-linejoin="round"/>
      <rect x="22" y="70" width="14" height="70" rx="4" fill="#ffc300" stroke="${K}" stroke-width="4"/><rect x="224" y="70" width="14" height="70" rx="4" fill="#ffc300" stroke="${K}" stroke-width="4"/>
      <path d="M130 46 L210 76 L228 150 L196 222 L64 222 L32 150 L50 76 Z" fill="#eef1f4" stroke="${K}" stroke-width="7" stroke-linejoin="round"/>
      <path d="M78 74 L182 74 L172 108 L88 108 Z" fill="#1c5d99" stroke="${K}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M58 118 L202 118 L190 154 L70 154 Z" fill="#1f2228" stroke="${K}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M78 132 L116 128 L112 142 L82 144 Z M182 132 L144 128 L148 142 L178 144 Z" fill="#4cc9f0"/>
      <path d="M94 164 L166 164 L154 214 L106 214 Z" fill="#d7263d" stroke="${K}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M112 178 H148 M114 190 H146 M116 202 H144" stroke="${K}" stroke-width="4" stroke-linecap="round"/>
      <path d="M44 160 L70 170 L72 206 M216 160 L190 170 L188 206" fill="none" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>`) },
  { id: 'big-wave', name: 'Big wave', category: 'Anime',
    svg: S(340, 240, `
      <circle cx="270" cy="66" r="40" fill="#e63946"/>
      <path d="M182 204 L216 150 L250 204 Z" fill="#f1faee" stroke="#0b1d3a" stroke-width="4" stroke-linejoin="round"/>
      <path d="M204 168 L216 150 L228 168 L220 164 L216 170 L211 164 Z" fill="#0b1d3a"/>
      <path d="M10 232 C10 122 90 42 180 46 C236 50 262 92 250 128 C240 158 204 160 192 140 C182 122 196 104 212 108 C196 84 150 82 124 112 C96 144 96 196 120 232 Z" fill="#1d4e89" stroke="#0b1d3a" stroke-width="6" stroke-linejoin="round"/>
      <path d="M38 232 C42 150 100 92 160 90 C120 112 98 160 102 232 Z" fill="#4f86c6"/>
      <path d="M60 232 C66 170 110 124 150 112" fill="none" stroke="#a8c5e8" stroke-width="4" stroke-linecap="round"/>
      ${[[184, 48, 9], [202, 52, 8], [218, 60, 8], [232, 72, 7], [242, 88, 7], [246, 106, 6], [168, 48, 7], [152, 52, 6]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#f1faee" stroke="#0b1d3a" stroke-width="2.5"/>`).join('')}
      <path d="M150 234 C170 202 210 188 240 198 C222 202 214 216 226 228 C252 212 292 212 334 234 Z" fill="#1d4e89" stroke="#0b1d3a" stroke-width="5" stroke-linejoin="round"/>
      ${[[236, 194], [250, 200], [262, 206], [300, 214], [316, 222]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#f1faee"/>`).join('')}`) },
  { id: 'katanas', name: 'Crossed katanas', category: 'Anime',
    svg: S(300, 300, [-45, 45].map((rot) => `<g transform="rotate(${rot} 150 150)">
      <path d="M144 8 C152 40 156 120 156 186 L144 186 Z" fill="#e3e7ec" stroke="${K}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M149 30 C152 70 153 130 153 182" stroke="#9aa3ad" stroke-width="2"/>
      <ellipse cx="150" cy="192" rx="24" ry="8" fill="#c9a227" stroke="${K}" stroke-width="5"/>
      <rect x="141" y="198" width="18" height="78" rx="4" fill="${K}"/>
      ${[210, 226, 242, 258].map((y) => `<path d="M144 ${y} L150 ${y + 8} L156 ${y} L150 ${y - 8} Z" fill="#f4efe4"/>`).join('')}
      <rect x="138" y="276" width="24" height="12" rx="4" fill="#c9a227" stroke="${K}" stroke-width="4"/></g>`).join('')) },

  // ---------------- comic heroes (original emblems and effects) ----------------
  { id: 'hero-crest', name: 'Hero crest', category: 'Comic',
    svg: S(240, 262, `
      <path d="M120 6 L230 40 C230 150 192 222 120 256 C48 222 10 150 10 40 Z" fill="#d7263d" stroke="${K}" stroke-width="8" stroke-linejoin="round"/>
      <path d="M120 30 L206 56 C204 146 172 202 120 230 C68 202 36 146 34 56 Z" fill="#1d3557"/>
      <polygon points="134,48 84,146 118,146 100,212 160,112 126,112 146,48" fill="#ffd60a" stroke="${K}" stroke-width="6" stroke-linejoin="round"/>
      <polygon points="${star(66, 82, 11, 4.5)}" fill="#fff"/><polygon points="${star(176, 92, 9, 3.5)}" fill="#fff"/>`) },
  { id: 'comic-burst', name: 'Comic burst', category: 'Comic',
    svg: S(320, 280, `
      ${dots(214, 14, 96, 80, 10, 4.5, '#ef8a00', 'x')}
      <polygon points="${burst(166, 146, 150, 96, 14, 7)}" fill="${K}"/>
      <polygon points="${burst(160, 140, 146, 92, 14, 7)}" fill="#ffd60a" stroke="${K}" stroke-width="7" stroke-linejoin="round"/>
      <polygon points="${burst(160, 140, 98, 66, 12, 3)}" fill="#ef233c" stroke="${K}" stroke-width="5" stroke-linejoin="round"/>`) },
  { id: 'speech-bubble', name: 'Speech bubble', category: 'Comic',
    svg: S(300, 230, `
      <path d="M158 18 C236 18 292 56 292 104 C292 152 236 190 158 190 C140 190 124 188 108 184 L48 222 L70 170 C36 152 18 130 18 104 C18 56 80 18 158 18 Z" fill="${K}" transform="translate(6 6)"/>
      <path d="M150 12 C228 12 284 50 284 98 C284 146 228 184 150 184 C132 184 116 182 100 178 L40 216 L62 164 C28 146 10 124 10 98 C10 50 72 12 150 12 Z" fill="#fff" stroke="${K}" stroke-width="7" stroke-linejoin="round"/>`) },
  { id: 'hero-mask', name: 'Hero mask', category: 'Comic',
    svg: S(280, 130, `
      <path d="M20 54 C6 64 4 80 10 92 C40 90 52 78 62 66 M260 54 C274 64 276 80 270 92 C240 90 228 78 218 66" fill="#c1121f" stroke="${K}" stroke-width="5" stroke-linejoin="round"/>
      <path fill-rule="evenodd" d="M140 34 C176 20 236 16 254 40 C266 58 256 98 226 112 C196 124 164 110 140 90 C116 110 84 124 54 112 C24 98 14 58 26 40 C44 16 104 20 140 34 Z M70 52 C56 58 56 84 74 90 C96 96 116 82 116 70 C114 56 90 46 70 52 Z M210 52 C224 58 224 84 206 90 C184 96 164 82 164 70 C166 56 190 46 210 52 Z" fill="#e63946" stroke="${K}" stroke-width="7" stroke-linejoin="round"/>
      <path d="M44 46 C58 36 84 34 100 40" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/>`) },
  { id: 'speed-lines', name: 'Speed lines', category: 'Comic',
    svg: S(300, 300, Array.from({ length: 36 }, (_, i) => {
      const a = (i / 36) * Math.PI * 2 + (i % 3) * 0.02; const r0 = 70 + (i % 4) * 9; const r1 = 148; const wd = 0.035 + (i % 2) * 0.02;
      const p = (r, t) => `${(150 + r * Math.cos(t)).toFixed(1)},${(150 + r * Math.sin(t)).toFixed(1)}`;
      return `<polygon points="${p(r0, a)} ${p(r1, a - wd)} ${p(r1, a + wd)}" fill="${K}"/>`;
    }).join('')) },
  { id: 'halftone', name: 'Halftone dot', category: 'Comic',
    svg: S(240, 240, dots(0, 0, 240, 240, 12, 6.4, '#ef233c', 'r')) },

  // ---------------- characters (original, cute) ----------------
  { id: 'astro-cat', name: 'Astro cat', category: 'Characters',
    svg: S(260, 300, `
      <path d="M62 300 L70 222 C76 196 100 184 130 184 C160 184 184 196 190 222 L198 300 Z" fill="#f4f4f2" stroke="${K}" stroke-width="7" stroke-linejoin="round"/>
      <rect x="104" y="226" width="52" height="36" rx="6" fill="#dfe6ee" stroke="${K}" stroke-width="5"/>
      <circle cx="118" cy="244" r="6" fill="#e63946"/><circle cx="142" cy="244" r="6" fill="#4cc9f0"/>
      <circle cx="130" cy="112" r="102" fill="#dfe6ee" stroke="${K}" stroke-width="7"/>
      <circle cx="130" cy="114" r="84" fill="#9ad1f5" stroke="${K}" stroke-width="5"/>
      <path d="M72 96 L80 40 L112 72 Z M188 96 L180 40 L148 72 Z" fill="#f4a261" stroke="${K}" stroke-width="6" stroke-linejoin="round"/>
      <path d="M82 60 L88 82 L100 72 Z M178 60 L172 82 L160 72 Z" fill="#ffb4a2"/>
      <ellipse cx="130" cy="128" rx="66" ry="56" fill="#f4a261" stroke="${K}" stroke-width="6"/>
      <path d="M112 78 L118 98 M130 74 L130 96 M148 78 L142 98" stroke="#d9822b" stroke-width="6" stroke-linecap="round"/>
      <ellipse cx="104" cy="126" rx="13" ry="16" fill="${K}"/><ellipse cx="156" cy="126" rx="13" ry="16" fill="${K}"/>
      <circle cx="100" cy="120" r="5" fill="#fff"/><circle cx="152" cy="120" r="5" fill="#fff"/>
      <path d="M124 146 L136 146 L130 154 Z" fill="#ff7b9c" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M130 154 Q122 164 114 158 M130 154 Q138 164 146 158" fill="none" stroke="${K}" stroke-width="4" stroke-linecap="round"/>
      <path d="M86 150 L52 146 M86 158 L54 164 M174 150 L208 146 M174 158 L206 164" stroke="${K}" stroke-width="3" stroke-linecap="round"/>
      <path d="M84 56 C100 40 124 34 146 38" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".75"/>
      <polygon points="${star(26, 40, 12, 5)}" fill="#ffd60a"/><polygon points="${star(236, 214, 10, 4)}" fill="#ffd60a"/>`) },
  { id: 'ghost', name: 'Friendly ghost', category: 'Characters',
    svg: S(230, 250, `
      <path d="M115 10 C176 10 206 56 206 118 L206 222 C194 238 182 238 170 222 C158 238 146 238 134 222 C122 238 110 238 98 222 C86 238 74 238 62 222 C50 238 36 238 24 222 L24 118 C24 56 54 10 115 10 Z" fill="#fdfdfb" stroke="${K}" stroke-width="7" stroke-linejoin="round"/>
      <ellipse cx="86" cy="110" rx="12" ry="18" fill="${K}"/><ellipse cx="144" cy="110" rx="12" ry="18" fill="${K}"/>
      <circle cx="82" cy="103" r="5" fill="#fff"/><circle cx="140" cy="103" r="5" fill="#fff"/>
      <ellipse cx="66" cy="140" rx="14" ry="8" fill="#ffafc5"/><ellipse cx="164" cy="140" rx="14" ry="8" fill="#ffafc5"/>
      <ellipse cx="115" cy="148" rx="12" ry="14" fill="${K}"/><ellipse cx="115" cy="154" rx="7" ry="6" fill="#ff6b8b"/>
      <path d="M42 70 C52 46 70 34 92 30" fill="none" stroke="#e9edf2" stroke-width="10" stroke-linecap="round"/>
      <path d="M8 40 L14 52 L26 58 L14 64 L8 76 L2 64 L-10 58 L2 52 Z" fill="#ffd60a" transform="translate(12 0)"/>`) },
  { id: 'robo-pal', name: 'Robo pal', category: 'Characters',
    svg: S(230, 290, `
      <path d="M115 40 V14" stroke="${K}" stroke-width="6" stroke-linecap="round"/><circle cx="115" cy="12" r="10" fill="#e63946" stroke="${K}" stroke-width="5"/>
      <rect x="30" y="40" width="170" height="122" rx="26" fill="#bfc8d2" stroke="${K}" stroke-width="7"/>
      <rect x="18" y="82" width="14" height="40" rx="5" fill="#8d99a6" stroke="${K}" stroke-width="5"/><rect x="198" y="82" width="14" height="40" rx="5" fill="#8d99a6" stroke="${K}" stroke-width="5"/>
      <rect x="50" y="60" width="130" height="82" rx="16" fill="#1f2a37" stroke="${K}" stroke-width="5"/>
      <rect x="76" y="82" width="18" height="24" rx="6" fill="#56f0c8"/><rect x="136" y="82" width="18" height="24" rx="6" fill="#56f0c8"/>
      <path d="M92 118 Q115 134 138 118" fill="none" stroke="#56f0c8" stroke-width="6" stroke-linecap="round"/>
      <rect x="54" y="170" width="122" height="96" rx="18" fill="#d7dee5" stroke="${K}" stroke-width="7"/>
      <path d="M115 236 C96 220 92 206 102 200 C108 196 114 200 115 206 C116 200 122 196 128 200 C138 206 134 220 115 236 Z" fill="#e63946" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M54 192 C30 196 22 214 26 236 M176 192 C200 196 208 214 204 236" fill="none" stroke="${K}" stroke-width="10" stroke-linecap="round"/>
      <circle cx="26" cy="240" r="11" fill="#8d99a6" stroke="${K}" stroke-width="5"/><circle cx="204" cy="240" r="11" fill="#8d99a6" stroke="${K}" stroke-width="5"/>
      <rect x="76" y="266" width="24" height="18" rx="4" fill="#8d99a6" stroke="${K}" stroke-width="5"/><rect x="130" y="266" width="24" height="18" rx="4" fill="#8d99a6" stroke="${K}" stroke-width="5"/>`) },
  { id: 'ramen', name: 'Happy ramen', category: 'Characters',
    svg: S(290, 260, `
      <path d="M182 8 L118 132 M214 14 L140 134" stroke="#8a5a2b" stroke-width="9" stroke-linecap="round"/>
      <path d="M70 44 C62 30 76 22 70 8 M120 52 C112 38 126 30 120 16" fill="none" stroke="#9aa3ad" stroke-width="5" stroke-linecap="round" opacity=".8"/>
      <ellipse cx="145" cy="120" rx="128" ry="34" fill="#f6d58b" stroke="${K}" stroke-width="7"/>
      <path d="M40 116 C60 106 70 128 90 116 C110 104 120 128 140 116 C160 104 170 128 190 116 C210 104 220 126 244 114" fill="none" stroke="#e9b949" stroke-width="5" stroke-linecap="round"/>
      <ellipse cx="94" cy="108" rx="28" ry="16" fill="#fff" stroke="${K}" stroke-width="5"/><ellipse cx="94" cy="108" rx="13" ry="8" fill="#ffb703"/>
      <circle cx="196" cy="106" r="20" fill="#fff" stroke="${K}" stroke-width="5"/>
      <path d="M196 106 m-3 0 a3 3 0 1 1 6 0 a7 7 0 1 1 -14 0 a11 11 0 1 1 22 0" fill="none" stroke="#ef476f" stroke-width="3.5"/>
      <rect x="132" y="82" width="26" height="40" rx="3" fill="#2d6a4f" stroke="${K}" stroke-width="4" transform="rotate(-12 145 102)"/>
      <path d="M17 124 C22 204 80 248 145 248 C210 248 268 204 273 124 Z" fill="#d62828" stroke="${K}" stroke-width="7" stroke-linejoin="round"/>
      <path d="M40 166 H250" stroke="#fff" stroke-width="5" stroke-dasharray="14 10"/>
      <ellipse cx="114" cy="196" rx="8" ry="11" fill="${K}"/><ellipse cx="176" cy="196" rx="8" ry="11" fill="${K}"/>
      <circle cx="111" cy="191" r="3" fill="#fff"/><circle cx="173" cy="191" r="3" fill="#fff"/>
      <path d="M134 210 Q145 222 156 210" fill="none" stroke="${K}" stroke-width="5" stroke-linecap="round"/>
      <ellipse cx="92" cy="214" rx="12" ry="6" fill="#ff8fa3"/><ellipse cx="198" cy="214" rx="12" ry="6" fill="#ff8fa3"/>`) },
  { id: 'dino', name: 'Little dino', category: 'Characters',
    svg: S(290, 240, `
      <path d="M200 178 C236 182 268 198 286 226 C252 222 226 214 196 206 Z" fill="#52b788" stroke="${K}" stroke-width="6" stroke-linejoin="round"/>
      ${[[96, 58], [124, 50], [152, 58], [178, 76], [200, 102]].map(([x, y], i) => `<polygon points="${x - 12},${y + 10} ${x},${y - 14} ${x + 12},${y + 10}" fill="#ffd166" stroke="${K}" stroke-width="5" stroke-linejoin="round" transform="rotate(${-14 + i * 14} ${x} ${y})"/>`).join('')}
      <path d="M64 120 C40 120 20 104 22 80 C24 52 52 40 82 46 C120 54 150 54 182 84 C210 110 218 150 206 186 C196 214 170 226 140 226 L70 226 C58 226 56 212 66 206 L84 196 C70 180 66 150 72 132 Z" fill="#52b788" stroke="${K}" stroke-width="7" stroke-linejoin="round"/>
      <path d="M110 150 C120 186 150 206 186 196 C176 214 156 222 134 220 C110 218 98 190 110 150 Z" fill="#b7e4c7"/>
      <circle cx="58" cy="76" r="10" fill="${K}"/><circle cx="55" cy="72" r="3.5" fill="#fff"/>
      <path d="M26 98 C36 104 48 104 58 100" fill="none" stroke="${K}" stroke-width="4" stroke-linecap="round"/>
      <path d="M104 132 C116 140 120 150 114 160" fill="none" stroke="${K}" stroke-width="6" stroke-linecap="round"/>
      <path d="M92 226 V236 H120 V226 M150 226 V236 H178 V224" fill="#52b788" stroke="${K}" stroke-width="6" stroke-linejoin="round"/>
      <ellipse cx="80" cy="96" rx="10" ry="6" fill="#ff8fa3"/>`) },
  { id: 'ufo', name: 'UFO', category: 'Characters',
    svg: S(260, 250, `
      <path d="M96 150 L42 246 L218 246 L164 150 Z" fill="#ffe66d" opacity=".55"/>
      <path d="M78 96 C78 50 104 26 130 26 C156 26 182 50 182 96 Z" fill="#bde0fe" stroke="${K}" stroke-width="6"/>
      <ellipse cx="130" cy="78" rx="24" ry="26" fill="#80ed99" stroke="${K}" stroke-width="5"/>
      <ellipse cx="120" cy="76" rx="7" ry="10" fill="${K}"/><ellipse cx="140" cy="76" rx="7" ry="10" fill="${K}"/>
      <path d="M118 56 L108 36 M142 56 L152 36" stroke="${K}" stroke-width="4" stroke-linecap="round"/><circle cx="107" cy="34" r="5" fill="#80ed99" stroke="${K}" stroke-width="3"/><circle cx="153" cy="34" r="5" fill="#80ed99" stroke="${K}" stroke-width="3"/>
      <path d="M96 52 C104 40 116 34 126 34" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>
      <ellipse cx="130" cy="118" rx="124" ry="34" fill="#9aa5b1" stroke="${K}" stroke-width="7"/>
      <ellipse cx="130" cy="106" rx="86" ry="14" fill="#c7ced6"/>
      ${[30, 74, 130, 186, 230].map((x, i) => `<circle cx="${x}" cy="${[122, 132, 136, 132, 122][i]}" r="8" fill="${['#ffd166', '#ef476f', '#06d6a0', '#ef476f', '#ffd166'][i]}" stroke="${K}" stroke-width="3"/>`).join('')}`) },
  { id: 'skull', name: 'Skull', category: 'Retro',
    svg: S(220, 250, `
      <path d="M110 8 C170 8 210 48 210 104 C210 140 192 162 172 172 L172 206 C172 220 160 230 146 230 L74 230 C60 230 48 220 48 206 L48 172 C28 162 10 140 10 104 C10 48 50 8 110 8 Z" fill="#f4f1e8" stroke="${K}" stroke-width="7" stroke-linejoin="round"/>
      <path d="M44 112 C44 88 64 80 84 84 C98 88 100 106 94 120 C88 136 66 144 54 136 C48 130 44 124 44 112 Z M176 112 C176 88 156 80 136 84 C122 88 120 106 126 120 C132 136 154 144 166 136 C172 130 176 124 176 112 Z" fill="${K}"/>
      <path d="M110 136 L96 166 L124 166 Z" fill="${K}"/>
      <path d="M78 196 V230 M96 196 V230 M114 196 V230 M132 196 V230 M150 196 V230 M68 196 H160" stroke="${K}" stroke-width="5"/>
      <path d="M40 60 C56 36 80 24 104 22" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/>`) },
  { id: 'retro-sunset', name: 'Retro sunset', category: 'Retro',
    svg: S(280, 160, `
      <defs><linearGradient id="rs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd166"/><stop offset=".5" stop-color="#f77f00"/><stop offset="1" stop-color="#d62828"/></linearGradient>
      <mask id="rsm"><rect width="280" height="160" fill="#fff"/>${[88, 106, 122, 136].map((y, i) => `<rect x="0" y="${y}" width="280" height="${4 + i * 2}" fill="#000"/>`).join('')}</mask></defs>
      <path d="M20 150 A120 120 0 0 1 260 150 Z" fill="url(#rs)" mask="url(#rsm)"/>
      <rect x="6" y="150" width="268" height="8" rx="4" fill="#d62828"/>`) },
];
