// Customer login (email OTP), profile, saved addresses, orders.
// The account is identified by its verified email; the mobile number is contact info.
import { Router } from 'express';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { pool, withTransaction, httpError } from '../db.js';
import { mailConfigured, sendOtpEmail, sendOrderEmail } from '../mailer.js';

const r = Router();
const JWT_SECRET = process.env.JWT_SECRET;
const DEV_OTP = process.env.OTP_DEV_MODE === 'true';
const OTP_TTL_MIN = 10;
const OTP_LENGTH = 6;
const RESEND_SECONDS = 30;
const MAX_ATTEMPTS = 5;

console.log(`[Email] SMTP ${mailConfigured() ? 'configured' : 'NOT configured'} · OTP dev mode ${DEV_OTP ? 'ON (code also shown on screen)' : 'off'}`);

const normPhone = (p) => String(p || '').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
const validPhone = (p) => /^[6-9]\d{9}$/.test(p);
const normEmail = (e) => String(e || '').trim().toLowerCase().slice(0, 120);
const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
const hashOtp = (email, code) => crypto.createHmac('sha256', JWT_SECRET).update(`${email}:${code}`).digest('hex');

// ---------- auth ----------
r.post('/auth/send-otp', async (req, res) => {
  const email = normEmail(req.body?.email);
  const phone = normPhone(req.body?.phone);
  if (!validEmail(email)) throw httpError(400, 'Please enter a valid email address');
  if (req.body?.phone !== undefined && !validPhone(phone)) throw httpError(400, 'Please enter a valid 10-digit mobile number');

  const { rows: [last] } = await pool.query(
    'SELECT created_at FROM otp_codes WHERE email = $1 ORDER BY created_at DESC LIMIT 1', [email]);
  if (last) {
    const wait = RESEND_SECONDS - Math.floor((Date.now() - new Date(last.created_at).getTime()) / 1000);
    if (wait > 0) throw httpError(429, `Please wait ${wait}s before requesting a new code`);
  }
  const { rows: [{ n }] } = await pool.query(
    "SELECT count(*)::int AS n FROM otp_codes WHERE email = $1 AND created_at > now() - interval '1 hour'", [email]);
  if (n >= 8) throw httpError(429, 'Too many code requests. Please try again in a while.');

  const { rows: [existing] } = await pool.query('SELECT name FROM customers WHERE lower(email) = $1', [email]);
  const code = String(crypto.randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, '0');

  if (mailConfigured()) {
    try {
      await sendOtpEmail(email, code, { name: existing?.name, minutes: OTP_TTL_MIN, isNew: !existing });
    } catch (err) {
      if (!DEV_OTP) throw httpError(503, 'We could not send the email right now. Please try again shortly.');
      console.warn(`[OTP] Email failed (${err.message}); continuing because OTP_DEV_MODE is on`);
    }
  } else if (!DEV_OTP) {
    throw httpError(503, 'Email service is not configured');
  }
  if (DEV_OTP) console.log(`[OTP] code for ${email}: ${code}`);

  await pool.query('UPDATE otp_codes SET used = true WHERE email = $1 AND NOT used', [email]);
  await pool.query(
    `INSERT INTO otp_codes (email, phone, code_hash, expires_at) VALUES ($1, $2, $3, now() + interval '${OTP_TTL_MIN} minutes')`,
    [email, phone || null, hashOtp(email, code)]);
  res.json({ ok: true, resend_in: RESEND_SECONDS, length: OTP_LENGTH, is_new: !existing, ...(DEV_OTP ? { dev_otp: code } : {}) });
});

r.post('/auth/verify-otp', async (req, res) => {
  const email = normEmail(req.body?.email);
  const code = String(req.body?.otp || '');
  if (!validEmail(email) || !new RegExp(`^\\d{${OTP_LENGTH}}$`).test(code)) throw httpError(400, `Please enter the ${OTP_LENGTH}-digit code`);

  const { rows: [otp] } = await pool.query(
    'SELECT * FROM otp_codes WHERE email = $1 AND NOT used AND expires_at > now() ORDER BY created_at DESC LIMIT 1', [email]);
  if (!otp) throw httpError(400, 'Code expired. Please request a new one.');
  if (otp.attempts >= MAX_ATTEMPTS) throw httpError(429, 'Too many wrong attempts. Please request a new code.');

  const ok = crypto.timingSafeEqual(Buffer.from(otp.code_hash), Buffer.from(hashOtp(email, code)));
  if (!ok) {
    await pool.query('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = $1', [otp.id]);
    throw httpError(400, 'Incorrect code. Please try again.');
  }
  await pool.query('UPDATE otp_codes SET used = true WHERE id = $1', [otp.id]);

  // Find or create the account for this (now verified) email. The mobile number entered at login is saved as contact info.
  const { rows: [customer] } = await pool.query(
    `INSERT INTO customers (email, phone, last_login_at) VALUES ($1, $2, now())
     ON CONFLICT (lower(email)) WHERE email <> '' DO UPDATE
       SET last_login_at = now(), phone = COALESCE(EXCLUDED.phone, customers.phone)
     RETURNING *`, [email, otp.phone]);
  const token = jwt.sign({ role: 'customer', sub: customer.id }, JWT_SECRET, { expiresIn: '30d' });
  res.json({ token, customer });
});

// ---------- everything below needs a logged-in customer ----------
export function requireCustomer(req, _res, next) {
  try {
    const payload = jwt.verify((req.headers.authorization || '').replace(/^Bearer /, ''), JWT_SECRET);
    if (payload.role !== 'customer') throw new Error();
    req.customerId = payload.sub;
    next();
  } catch {
    next(httpError(401, 'Please log in to continue'));
  }
}

r.get('/me', requireCustomer, async (req, res) => {
  const { rows: [c] } = await pool.query(
    `SELECT c.*, COALESCE((SELECT sum(total) FROM orders o WHERE o.customer_id = c.id AND o.status <> 'CANCELLED'), 0) AS total_spent
     FROM customers c WHERE c.id = $1`, [req.customerId]);
  if (!c) throw httpError(401, 'Please log in to continue');
  res.json(c);
});

// Email is the verified login id, so only name and mobile can be edited here.
r.put('/me', requireCustomer, async (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 80);
  const phone = normPhone(req.body?.phone);
  if (!name) throw httpError(400, 'Please enter your name');
  if (phone && !validPhone(phone)) throw httpError(400, 'Please enter a valid 10-digit mobile number');
  const { rows: [c] } = await pool.query('UPDATE customers SET name = $1, phone = $2 WHERE id = $3 RETURNING *',
    [name, phone || null, req.customerId]);
  res.json(c);
});

// ---------- addresses ----------
function addressFields(b = {}) {
  const a = {
    name: String(b.name || '').trim(), phone: normPhone(b.phone), address_line: String(b.address_line || '').trim(),
    city: String(b.city || '').trim(), state: String(b.state || '').trim(), pincode: String(b.pincode || '').trim(),
  };
  if (!a.name || !a.address_line || !a.city || !a.state) throw httpError(400, 'Please fill in all address fields');
  if (!validPhone(a.phone)) throw httpError(400, 'Please enter a valid 10-digit mobile number');
  if (!/^\d{6}$/.test(a.pincode)) throw httpError(400, 'Please enter a valid 6-digit pincode');
  return a;
}

r.get('/me/addresses', requireCustomer, async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM customer_addresses WHERE customer_id = $1 ORDER BY id DESC', [req.customerId]);
  res.json(rows);
});

r.post('/me/addresses', requireCustomer, async (req, res) => {
  const a = addressFields(req.body);
  const { rows: [row] } = await pool.query(
    `INSERT INTO customer_addresses (customer_id, name, phone, address_line, city, state, pincode)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [req.customerId, a.name, a.phone, a.address_line, a.city, a.state, a.pincode]);
  res.status(201).json(row);
});

r.put('/me/addresses/:id', requireCustomer, async (req, res) => {
  const a = addressFields(req.body);
  const { rows: [row] } = await pool.query(
    `UPDATE customer_addresses SET name=$1, phone=$2, address_line=$3, city=$4, state=$5, pincode=$6
     WHERE id = $7 AND customer_id = $8 RETURNING *`,
    [a.name, a.phone, a.address_line, a.city, a.state, a.pincode, Number(req.params.id), req.customerId]);
  if (!row) throw httpError(404, 'Address not found');
  res.json(row);
});

r.delete('/me/addresses/:id', requireCustomer, async (req, res) => {
  await pool.query('DELETE FROM customer_addresses WHERE id = $1 AND customer_id = $2', [Number(req.params.id), req.customerId]);
  res.status(204).end();
});

// ---------- orders ----------
r.get('/me/orders', requireCustomer, async (req, res) => {
  const { rows } = await pool.query(
    `SELECT o.id, o.order_number, o.status, o.production_status, o.total, o.payment_method, o.created_at,
            o.customer_name, o.address_line, o.city, o.state, o.pincode,
            COALESCE((SELECT json_agg(json_build_object('title', i.title, 'size', i.size, 'price', i.price,
                       'quantity', i.quantity, 'image_url', i.image_url, 'slug', p.slug,
                       'customization_price', i.customization_price, 'color_name', i.color_name,
                       'custom', s.id IS NOT NULL, 'design_id', s.design_id, 'design_name', s.design_name,
                       'surfaces', s.surfaces, 'back_image_url', s.back_preview_url) ORDER BY i.id)
                      FROM order_items i LEFT JOIN products p ON p.id = i.product_id
                      LEFT JOIN design_snapshots s ON s.id = i.snapshot_id WHERE i.order_id = o.id), '[]') AS items,
            COALESCE((SELECT json_agg(json_build_object('status', e.status, 'at', e.created_at) ORDER BY e.id)
                      FROM production_events e WHERE e.order_id = o.id), '[]') AS production_events
     FROM orders o WHERE o.customer_id = $1 ORDER BY o.id DESC`, [req.customerId]);
  res.json(rows);
});

r.post('/orders', requireCustomer, async (req, res) => {
  const body = req.body || {};
  const { rows: [customer] } = await pool.query('SELECT * FROM customers WHERE id = $1', [req.customerId]);
  if (!customer) throw httpError(401, 'Please log in to continue');
  const email = customer.email;

  // Address: either a saved one or a new one (which is then saved to the account).
  let addr;
  if (body.address_id) {
    const { rows: [a] } = await pool.query('SELECT * FROM customer_addresses WHERE id = $1 AND customer_id = $2', [Number(body.address_id), customer.id]);
    if (!a) throw httpError(400, 'Please choose a delivery address');
    addr = a;
  } else {
    addr = addressFields(body.address);
  }

  // Bag lines: a normal item is a variant; a customized item is a variant + a design snapshot.
  // Lines with the same variant and snapshot are merged; stock is checked per variant across all lines.
  const lines = new Map();
  for (const it of Array.isArray(body.items) ? body.items : []) {
    const id = parseInt(it.variant_id);
    const n = parseInt(it.quantity);
    const snapshot = it.snapshot ? String(it.snapshot) : null;
    if (!id || !n || n < 1 || n > 20) throw httpError(400, 'Invalid bag item');
    if (snapshot && !/^[0-9a-f-]{36}$/.test(snapshot)) throw httpError(400, 'Invalid customized item');
    const key = `${id}:${snapshot || ''}`;
    const prev = lines.get(key);
    lines.set(key, { variant_id: id, snapshot, quantity: (prev?.quantity || 0) + n });
  }
  if (!lines.size || lines.size > 50) throw httpError(400, 'Your bag is empty');
  const qty = new Map();
  for (const l of lines.values()) qty.set(l.variant_id, (qty.get(l.variant_id) || 0) + l.quantity);

  const order = await withTransaction(async (db) => {
    if (!body.address_id) {
      await db.query(
        `INSERT INTO customer_addresses (customer_id, name, phone, address_line, city, state, pincode) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [customer.id, addr.name, addr.phone, addr.address_line, addr.city, addr.state, addr.pincode]);
    }
    if (!customer.name) await db.query('UPDATE customers SET name = $1 WHERE id = $2', [addr.name, customer.id]);

    const { rows: variants } = await db.query(
      `SELECT v.id, v.size, v.stock, p.id AS product_id, p.title, p.price, p.is_active, p.is_customizable,
              (SELECT url FROM product_images i WHERE i.product_id = p.id ORDER BY position, id LIMIT 1) AS image_url
       FROM product_variants v JOIN products p ON p.id = v.product_id
       WHERE v.id = ANY($1) FOR UPDATE OF v`, [[...qty.keys()]]);
    if (variants.length !== qty.size) throw httpError(409, 'Some items in your bag are no longer available');
    const byId = new Map(variants.map((v) => [v.id, v]));

    // Customized items: the snapshot must belong to this customer and be for this product.
    const uuids = [...new Set([...lines.values()].map((l) => l.snapshot).filter(Boolean))];
    const { rows: snaps } = uuids.length
      ? await db.query('SELECT * FROM design_snapshots WHERE uuid = ANY($1) AND customer_id = $2', [uuids, customer.id]) : { rows: [] };
    const snapByUuid = new Map(snaps.map((s) => [s.uuid, s]));

    let subtotal = 0;
    for (const v of variants) {
      if (!v.is_active) throw httpError(409, `${v.title} is no longer available`);
      if (v.stock < qty.get(v.id)) throw httpError(409, `Only ${v.stock} left of ${v.title} (${v.size})`);
    }
    for (const l of lines.values()) {
      const v = byId.get(l.variant_id);
      l.v = v;
      l.unit = v.price;
      if (l.snapshot) {
        const s = snapByUuid.get(l.snapshot);
        if (!s || s.product_id !== v.product_id || !v.is_customizable) throw httpError(409, 'A customized item in your bag is no longer valid. Please add it again.');
        l.s = s;
        l.unit = v.price + Number(s.customization_price);
      }
      subtotal += l.unit * l.quantity;
    }
    const hasCustom = [...lines.values()].some((l) => l.s);
    const orderNumber = `#${Date.now().toString().slice(-7)}${crypto.randomInt(10, 99)}`;
    const { rows: [o] } = await db.query(
      `INSERT INTO orders (order_number, customer_id, customer_name, email, phone, address_line, city, state, pincode, payment_method, subtotal, shipping, total, production_status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'COD',$10,0,$10,$11) RETURNING *`,
      [orderNumber, customer.id, addr.name, email, addr.phone, addr.address_line, addr.city, addr.state, addr.pincode, subtotal,
        hasCustom ? 'ORDER_RECEIVED' : null]);
    if (hasCustom) await db.query("INSERT INTO production_events (order_id, status) VALUES ($1, 'ORDER_RECEIVED')", [o.id]);
    for (const [id, n] of qty) await db.query('UPDATE product_variants SET stock = stock - $1 WHERE id = $2', [n, id]);
    const mailLines = [];
    for (const l of lines.values()) {
      const title = l.s ? `Custom ${l.v.title.replace(/^Custom /i, "")} – ${l.s.design_name}` : l.v.title;
      await db.query(
        `INSERT INTO order_items (order_id, product_id, variant_id, title, size, price, quantity, image_url, snapshot_id, customization_price, color_name)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [o.id, l.v.product_id, l.v.id, title, l.v.size, l.unit, l.quantity, l.s?.preview_url || l.v.image_url,
          l.s?.id || null, l.s ? Number(l.s.customization_price) : 0, l.s?.color_name || null]);
      mailLines.push({ title, size: l.v.size, price: l.unit, quantity: l.quantity });
    }
    return { ...o, lines: mailLines };
  });
  if (mailConfigured()) sendOrderEmail(email, order, order.lines).catch((e) => console.error('[Email] order mail failed:', e.message));
  res.status(201).json({ order_number: order.order_number, total: order.total });
});

export default r;
