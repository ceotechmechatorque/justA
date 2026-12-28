// Seeds test categories, banners and products (with placeholder garment images).
// Usage: npm run seed            -> only seeds an empty database
//        npm run seed -- --force -> wipes catalog + orders and reseeds
import fs from 'node:fs';
import path from 'node:path';
import { pool, withTransaction, slugify } from './db.js';
import { UPLOAD_DIR } from './routes/admin.js';

const force = process.argv.includes('--force');
const SEED_DIR = path.join(UPLOAD_DIR, 'seed');
fs.mkdirSync(SEED_DIR, { recursive: true });

// ---------- placeholder image generator ----------
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const c = (s) => Math.max(0, Math.min(255, ((n >> s) & 255) + amt));
  return `#${((c(16) << 16) | (c(8) << 8) | c(0)).toString(16).padStart(6, '0')}`;
}

const SHAPES = {
  tee: (c, s) => `
    <path d="M215 150 L150 175 L70 265 L130 330 L180 295 L180 680 Q300 692 420 680 L420 295 L470 330 L530 265 L450 175 L385 150 Q300 215 215 150 Z" fill="${c}" stroke="${s}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M215 150 Q300 215 385 150" fill="none" stroke="${s}" stroke-width="10"/>
    <path d="M180 295 L180 330 M420 295 L420 330" stroke="${s}" stroke-width="3" opacity=".5"/>`,
  shirt: (c, s) => `
    <path d="M220 145 L160 165 L120 230 L85 560 L140 572 L182 330 L182 690 L418 690 L418 330 L460 572 L515 560 L480 230 L440 165 L380 145 L300 205 Z" fill="${c}" stroke="${s}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M220 145 L300 205 L380 145 L362 116 L300 160 L238 116 Z" fill="${shade(c, -12)}" stroke="${s}" stroke-width="4" stroke-linejoin="round"/>
    <line x1="300" y1="205" x2="300" y2="690" stroke="${s}" stroke-width="3"/>
    ${[250, 320, 390, 460, 530, 600].map((y) => `<circle cx="312" cy="${y}" r="6" fill="${s}"/>`).join('')}
    <rect x="205" y="270" width="62" height="72" rx="4" fill="none" stroke="${s}" stroke-width="3"/>`,
  pants: (c, s) => `
    <path d="M195 110 L405 110 L432 690 L325 690 L300 300 L275 690 L168 690 Z" fill="${c}" stroke="${s}" stroke-width="4" stroke-linejoin="round"/>
    <rect x="195" y="110" width="210" height="30" fill="${shade(c, -14)}" stroke="${s}" stroke-width="4"/>
    <path d="M300 140 L300 262 M210 150 Q240 190 255 150 M390 150 Q360 190 345 150" fill="none" stroke="${s}" stroke-width="3"/>`,
  jacket: (c, s) => `
    <path d="M215 140 L150 162 L110 230 L78 570 L140 582 L180 330 L180 690 L420 690 L420 330 L460 582 L522 570 L490 230 L450 162 L385 140 L300 190 Z" fill="${c}" stroke="${s}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M215 140 L300 190 L385 140 L370 108 L300 150 L230 108 Z" fill="${shade(c, -18)}" stroke="${s}" stroke-width="4" stroke-linejoin="round"/>
    <line x1="300" y1="190" x2="300" y2="690" stroke="${shade(s, -20)}" stroke-width="6"/>
    <rect x="180" y="650" width="240" height="40" fill="${shade(c, -18)}" stroke="${s}" stroke-width="3"/>
    <path d="M210 470 L262 470 L262 560 M390 470 L338 470 L338 560" fill="none" stroke="${s}" stroke-width="3"/>`,
};

function productSvg(shape, color, bg, zoom = 1) {
  const stroke = shade(color, -45);
  const t = zoom === 1 ? '' : `transform="translate(300 400) scale(${zoom}) translate(-300 -360)"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" width="600" height="800">
  <rect width="600" height="800" fill="${bg}"/>
  <ellipse cx="300" cy="735" rx="190" ry="16" fill="#000" opacity=".06"/>
  <g ${t}>${SHAPES[shape](color, stroke)}</g>
</svg>`;
}

function bannerSvg(bg, accent, items) {
  const garments = items.map(([shape, color], i) =>
    `<g transform="translate(${760 + i * 270} ${110 + (i % 2) * 40}) scale(.62)">${SHAPES[shape](color, shade(color, -45))}</g>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 700" width="1600" height="700">
  <defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="${bg}"/><stop offset="1" stop-color="${accent}"/></linearGradient></defs>
  <rect width="1600" height="700" fill="url(#g)"/>${garments}
</svg>`;
}

// Light studio-style hero (copy is rendered by the website on the left).
function heroSvg(items) {
  const garments = items.map(([shape, color], i) =>
    `<g transform="translate(${820 + i * 250} ${70 + (i === 1 ? 0 : 50)}) scale(${i === 1 ? 0.78 : 0.68})">${SHAPES[shape](color, shade(color, -45))}</g>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 680" width="1600" height="680">
  <defs><radialGradient id="g" cx=".65" cy=".4" r=".9"><stop offset="0" stop-color="#fafafa"/><stop offset="1" stop-color="#e6e6e6"/></radialGradient></defs>
  <rect width="1600" height="680" fill="url(#g)"/>${garments}
</svg>`;
}

// Tile with text baked in (menu tiles, promo cards).
function tileSvg(w, h, bg, text, color, shape, garment, sub = '') {
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  text = esc(text); sub = esc(sub);
  const g = shape ? `<g transform="translate(${w * 0.04} ${h * 0.06}) scale(${h / 820})">${SHAPES[shape](garment, shade(garment, -45))}</g>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <rect width="${w}" height="${h}" fill="${bg}"/>${g}
  <text x="${w * 0.93}" y="${h * (sub ? 0.5 : 0.58)}" text-anchor="end" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="${h * 0.2}" fill="${color}">${text}</text>
  ${sub ? `<text x="${w * 0.93}" y="${h * 0.68}" text-anchor="end" font-family="Arial, sans-serif" font-size="${h * 0.09}" fill="${color}" opacity=".85">${sub}</text>` : ''}
</svg>`;
}

function loginSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 1000" width="900" height="1000">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9ced3"/><stop offset="1" stop-color="#5d6873"/></linearGradient></defs>
  <rect width="900" height="1000" fill="url(#g)"/>
  <g transform="translate(70 120) scale(.95)">${SHAPES.jacket('#7a5536', '#4a3320')}</g>
  <g transform="translate(400 180) scale(.85)">${SHAPES.shirt('#8b2f3a', '#5a1d25')}</g>
</svg>`;
}

function writeSvg(name, svg) {
  fs.writeFileSync(path.join(SEED_DIR, name), svg);
  return `/uploads/seed/${name}`;
}

// ---------- test data ----------
const TOPS = ['S', 'M', 'L', 'XL', 'XXL'];
const BOTTOMS = ['28', '30', '32', '34', '36'];

const CATEGORIES = [
  { name: 'Shirts', shape: 'shirt', color: '#e9e4da', badge: '' },
  { name: 'T-Shirts', shape: 'tee', color: '#222222', badge: '' },
  { name: 'Jeans', shape: 'pants', color: '#4f6f96', badge: '' },
  { name: 'Trousers', shape: 'pants', color: '#cdb894', badge: '' },
  { name: 'Jackets', shape: 'jacket', color: '#5f6b45', badge: 'NEW' },
];

const PRODUCTS = [
  ['Shirts', 'Oxford Cotton Shirt', 'White', '#f4f2ec', 1299, 2299, 'Slim Fit', '100% Cotton', true, true],
  ['Shirts', 'Linen Blend Resort Shirt', 'Sage', '#9caf88', 1499, 2799, 'Relaxed Fit', 'Linen Blend', true, false],
  ['Shirts', 'Satin Party Shirt', 'Black', '#1c1c1c', 1399, 2499, 'Regular Fit', 'Satin', false, true],
  ['Shirts', 'Striped Casual Shirt', 'Sky Blue', '#7fa3c9', 1199, 1999, 'Regular Fit', 'Cotton', false, false],
  ['Shirts', 'Corduroy Shirt', 'Rust', '#9a4b2c', 1599, 2999, 'Oversized Fit', 'Corduroy', true, false],
  ['T-Shirts', 'Oversized Heavyweight Tee', 'Black', '#1f1f1f', 899, 1499, 'Oversized Fit', '240 GSM Cotton', true, true],
  ['T-Shirts', 'Essential Crew Neck Tee', 'Olive', '#5b6340', 599, 999, 'Regular Fit', '100% Cotton', false, true],
  ['T-Shirts', 'Boxy Fit Tee', 'Beige', '#d8c7a8', 799, 1299, 'Boxy Fit', 'Cotton', true, false],
  ['T-Shirts', 'Waffle Knit Tee', 'Navy', '#1f2a44', 999, 1699, 'Slim Fit', 'Waffle Knit', false, false],
  ['Jeans', 'Baggy Fit Jeans', 'Light Blue', '#8fb0cf', 1799, 2999, 'Baggy Fit', 'Denim', true, true],
  ['Jeans', 'Slim Fit Stretch Jeans', 'Dark Indigo', '#2c3e5c', 1599, 2799, 'Slim Fit', 'Stretch Denim', false, true],
  ['Jeans', 'Straight Fit Jeans', 'Grey', '#7b7d80', 1699, 2899, 'Straight Fit', 'Denim', true, false],
  ['Trousers', 'Korean Pleated Trousers', 'Beige', '#cdb894', 1499, 2499, 'Relaxed Fit', 'Poly Viscose', true, true],
  ['Trousers', 'Relaxed Cargo Pants', 'Olive', '#5f6b45', 1599, 2699, 'Relaxed Fit', 'Cotton Twill', false, false],
  ['Trousers', 'Formal Slim Trousers', 'Charcoal', '#3b3d40', 1299, 2199, 'Slim Fit', 'Poly Viscose', false, false],
  ['Jackets', 'Classic Denim Jacket', 'Mid Blue', '#4f6f96', 2499, 3999, 'Regular Fit', 'Denim', true, true],
  ['Jackets', 'Nylon Bomber Jacket', 'Black', '#232323', 2799, 4499, 'Regular Fit', 'Nylon', true, false],
  ['Jackets', 'Corduroy Overshirt', 'Brown', '#7a5536', 1999, 3299, 'Oversized Fit', 'Corduroy', false, true],
];

const SHAPE_FOR = Object.fromEntries(CATEGORIES.map((c) => [c.name, c.shape]));

// ---------- blank tees for the 3D T-shirt studio ----------
// Added if missing (also on a database that already has products), never duplicated.
const CUSTOM_TEES = [
  { title: 'Custom Classic Crew Neck Tee', slug: 'custom-classic-crew-neck-tee', price: 499, mrp: 799, fit: 'Regular Fit', fabric: '180 GSM 100% Combed Cotton',
    config: { fit: 'regular' }, stock: [12, 25, 30, 25, 12],
    description: 'Design your own T-shirt. A soft, breathable 180 GSM combed-cotton crew neck in a regular fit — printed with your text and artwork using DTF printing for vivid, long-lasting colours.' },
  { title: 'Custom Oversized Heavyweight Tee', slug: 'custom-oversized-heavyweight-tee', price: 699, mrp: 1099, fit: 'Oversized Fit', fabric: '240 GSM Heavyweight Cotton',
    config: { fit: 'oversized' }, stock: [8, 20, 24, 20, 10],
    description: 'Design your own oversized tee. Heavyweight 240 GSM cotton with dropped shoulders and a boxy, relaxed drape — printed with your design using DTF printing.' },
];

async function seedCustomTees(db) {
  const { rows: [cat] } = await db.query("SELECT id FROM categories WHERE slug = 't-shirts'");
  let added = 0;
  for (const t of CUSTOM_TEES) {
    const { rows: [exists] } = await db.query('SELECT id FROM products WHERE slug = $1', [t.slug]);
    if (exists) continue;
    const { rows: [p] } = await db.query(
      `INSERT INTO products (title, slug, description, category_id, price, mrp, color, fabric, fit, is_new, is_bestseller, is_customizable, custom_config)
       VALUES ($1,$2,$3,$4,$5,$6,'Choose your colour',$7,$8,true,false,true,$9) RETURNING id`,
      [t.title, t.slug, t.description, cat?.id || null, t.price, t.mrp, t.fabric, t.fit, t.config]);
    const images = [
      writeSvg(`${t.slug}-1.svg`, productSvg('tee', '#f5f5f2', '#ececec')),
      writeSvg(`${t.slug}-2.svg`, productSvg('tee', '#1b1b1d', '#e8e4dd')),
      writeSvg(`${t.slug}-3.svg`, productSvg('tee', '#1f2a44', '#dcdcdc')),
    ];
    for (const [pos, url] of images.entries()) await db.query('INSERT INTO product_images (product_id, url, position) VALUES ($1,$2,$3)', [p.id, url, pos]);
    for (const [pos, size] of TOPS.entries()) {
      await db.query('INSERT INTO product_variants (product_id, size, sku, stock, sort_order) VALUES ($1,$2,$3,$4,$5)',
        [p.id, size, `CUSTOM-${p.id}-${size}`, t.stock[pos] ?? 10, pos]);
    }
    added++;
  }
  return added;
}

// ---------- run ----------
const { rows: [{ n }] } = await pool.query('SELECT count(*)::int AS n FROM products');
if (n > 0 && !force) {
  const added = await withTransaction(seedCustomTees);
  console.log(`Database already has ${n} products${added ? `; added ${added} customizable tee(s) for the T-shirt studio` : ''}. Run "npm run seed -- --force" to wipe and reseed.`);
  await pool.end();
  process.exit(0);
}

await withTransaction(async (db) => {
  await db.query('TRUNCATE print_exports, production_events, order_items, orders, design_snapshots, designs, product_variants, product_images, products, categories, banners RESTART IDENTITY CASCADE');

  const catIds = {};
  for (const [i, c] of CATEGORIES.entries()) {
    const slug = slugify(c.name);
    const img = writeSvg(`cat-${slug}.svg`, productSvg(c.shape, c.color, '#efefef'));
    const { rows } = await db.query(
      'INSERT INTO categories (name, slug, image_url, sort_order, badge) VALUES ($1,$2,$3,$4,$5) RETURNING id',
      [c.name, slug, img, i, c.badge]
    );
    catIds[c.name] = rows[0].id;
  }

  const addBanner = (placement, position, file, svg, title = '', subtitle = '', link = '/collections/all') =>
    db.query('INSERT INTO banners (placement, position, image_url, title, subtitle, link) VALUES ($1,$2,$3,$4,$5,$6)',
      [placement, position, writeSvg(file, svg), title, subtitle, link]);

  // Home hero slider
  await addBanner('hero', 0, 'hero-1.svg', heroSvg([['jacket', '#232323'], ['shirt', '#9fb3cf'], ['pants', '#7b7d80']]), 'LAYER UP', 'Fits for the\ncold season', '/collections/jackets');
  await addBanner('hero', 1, 'hero-2.svg', heroSvg([['shirt', '#9caf88'], ['shirt', '#f4f2ec'], ['shirt', '#1c1c1c']]), 'SHIRT SHOP', 'Flat 40% off\non bestsellers', '/collections/shirts');
  await addBanner('hero', 2, 'hero-3.svg', heroSvg([['pants', '#8fb0cf'], ['jacket', '#4f6f96'], ['pants', '#2c3e5c']]), 'DENIM EDIT', 'Baggy. Straight.\nSlim.', '/collections/jeans');

  // Menu tiles (top of the hamburger menu)
  await addBanner('menu', 0, 'menu-1.svg', tileSvg(800, 320, '#000', 'NEW IN', '#ffe600', 'shirt', '#2b2b2b'), 'New In', '', '/collections/new-arrivals');
  await addBanner('menu', 1, 'menu-2.svg', tileSvg(800, 320, '#e9e5dc', 'DENIM EDIT', '#1b2a3d', 'pants', '#4f6f96'), 'Denim', '', '/collections/jeans');
  await addBanner('menu', 2, 'menu-3.svg', tileSvg(800, 320, '#7a5536', 'OUTERWEAR', '#fff', 'jacket', '#232323'), 'Jackets', '', '/collections/jackets');
  await addBanner('menu', 3, 'menu-4.svg', tileSvg(800, 320, '#1f2a44', 'BESTSELLERS', '#fff', 'tee', '#d8c7a8'), 'Bestsellers', '', '/collections/bestsellers');

  // Promo cards (menu + home)
  await addBanner('promo', 0, 'promo-1.svg', tileSvg(800, 300, '#3b2fc9', 'GIFT CARD', '#ffd43b', null, null, 'FOR EVERY OCCASION'), 'Gift card', '', '/account/gifting');
  await addBanner('promo', 1, 'promo-2.svg', tileSvg(800, 300, '#c8263f', 'FIND A STORE', '#fff', null, null, 'NEAR YOU'), 'Stores', '', '/stores');
  await addBanner('promo', 2, 'promo-3.svg', tileSvg(800, 300, '#4b1a9e', 'CREATE & EARN', '#fff', null, null, 'JOIN THE SQUAD'), 'Create and earn', '', '/account/create-and-earn');

  // Login page image
  await addBanner('login', 0, 'login.svg', loginSvg(), "WEAR WHAT'S NEXT", '', '/');

  // Top searches (search overlay). Image reuses product art.
  const TOP = [['LINEN SHIRTS', 'linen', 'shirt', '#9caf88'], ['WHITE SHIRTS', 'white', 'shirt', '#f4f2ec'], ['BLACK SHIRTS', 'satin', 'shirt', '#1c1c1c'],
    ['OVERSIZED TEES', 'oversized', 'tee', '#1f1f1f'], ['STRAIGHT FIT JEANS', 'straight', 'pants', '#7b7d80'], ['BAGGY JEANS', 'baggy', 'pants', '#8fb0cf'],
    ['CARGO PANTS', 'cargo', 'pants', '#5f6b45'], ['KOREAN TROUSERS', 'korean', 'pants', '#cdb894'], ['DENIM JACKETS', 'denim jacket', 'jacket', '#4f6f96'], ['OVERSHIRTS', 'overshirt', 'jacket', '#7a5536']];
  for (const [i, [label, q, shape, color]] of TOP.entries()) {
    await addBanner('search', i, `search-${i + 1}.svg`, productSvg(shape, color, '#ececec'), label, '', `/search?q=${encodeURIComponent(q)}`);
  }

  for (const [i, [cat, name, colorName, hex, price, mrp, fit, fabric, isNew, best]] of PRODUCTS.entries()) {
    const title = `${name} - ${colorName}`;
    const slug = slugify(title);
    const shape = SHAPE_FOR[cat];
    const description = `Elevate your everyday wardrobe with this ${fit.toLowerCase()} ${name.toLowerCase()} in ${colorName.toLowerCase()}. ` +
      `Crafted from ${fabric.toLowerCase()} for all-day comfort, it pairs effortlessly with your favourite essentials.`;
    // Spread created_at so "new" sorting has a stable order.
    const { rows: [p] } = await db.query(
      `INSERT INTO products (title, slug, description, category_id, price, mrp, color, fabric, fit, is_new, is_bestseller, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11, now() - ($12 || ' hours')::interval) RETURNING id`,
      [title, slug, description, catIds[cat], price, mrp, colorName, fabric, fit, isNew, best, String(i * 5)]
    );
    const images = [
      writeSvg(`${slug}-1.svg`, productSvg(shape, hex, '#f2f2f2')),
      writeSvg(`${slug}-2.svg`, productSvg(shape, hex, '#e8e4dd', 1.6)),
      writeSvg(`${slug}-3.svg`, productSvg(shape, hex, '#dcdcdc')),
    ];
    for (const [pos, url] of images.entries()) {
      await db.query('INSERT INTO product_images (product_id, url, position) VALUES ($1,$2,$3)', [p.id, url, pos]);
    }
    const sizes = shape === 'pants' ? BOTTOMS : TOPS;
    for (const [pos, size] of sizes.entries()) {
      const stock = (i * 7 + pos * 3) % 13; // mix of in-stock, low-stock and sold-out sizes
      await db.query('INSERT INTO product_variants (product_id, size, sku, stock, sort_order) VALUES ($1,$2,$3,$4,$5)',
        [p.id, size, `SKU-${p.id}-${size}`, stock, pos]);
    }
  }
  await seedCustomTees(db);
});

console.log(`Seeded ${CATEGORIES.length} categories, banners/tiles and ${PRODUCTS.length} products.`);
await pool.end();
