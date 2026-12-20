// Dual-SMTP mailer with automatic failover + branded email templates.
// Primary SMTP is used until it fails or hits SMTP_LIMIT_PER_HOUR, then the secondary (SMTP2_*) takes over.
import dns from 'node:dns/promises';
import nodemailer from 'nodemailer';

const BRAND = process.env.BRAND_NAME || 'JUSTA';
const STORE_URL = process.env.STORE_URL || 'http://localhost:5173';
const LIMIT_PER_HOUR = parseInt(process.env.SMTP_LIMIT_PER_HOUR || '450');
const HOUR_MS = 60 * 60 * 1000;

// Some home routers never answer IPv6 (AAAA) DNS queries, which makes nodemailer's own lookup time out.
// So we resolve the IPv4 address with the OS resolver and connect to it, keeping TLS checks on the real hostname.
async function makeTransport(prefix) {
  const port = parseInt(process.env[`${prefix}_PORT`] || '587');
  const host = process.env[`${prefix}_HOST`] || 'smtp.gmail.com';
  let address = host;
  try { ({ address } = await dns.lookup(host, { family: 4 })); } catch { /* let nodemailer try the hostname */ }
  return nodemailer.createTransport({
    host: address,
    port,
    secure: port === 465,
    tls: { servername: host },
    auth: { user: process.env[`${prefix}_USER`], pass: process.env[`${prefix}_PASS`] },
    pool: true,
    maxConnections: 5,
    maxMessages: 100,
  });
}

const senders = [
  { name: 'PRIMARY', prefix: 'SMTP', from: () => process.env.EMAIL_FROM || process.env.SMTP_USER },
  { name: 'SECONDARY', prefix: 'SMTP2', from: () => process.env.EMAIL2_FROM || process.env.SMTP2_USER },
].map((s) => ({ ...s, transport: null, count: 0, resetAt: Date.now() + HOUR_MS }));

const configured = (s) => !!(process.env[`${s.prefix}_USER`] && process.env[`${s.prefix}_PASS`]);
export const mailConfigured = () => senders.some(configured);

export async function sendMail(options) {
  let lastError;
  for (const s of senders) {
    if (!configured(s)) continue;
    if (Date.now() > s.resetAt) { s.count = 0; s.resetAt = Date.now() + HOUR_MS; }
    if (s.count >= LIMIT_PER_HOUR) {
      console.warn(`[Email] ${s.name} SMTP hourly limit reached (${s.count}/${LIMIT_PER_HOUR}), trying next`);
      continue;
    }
    try {
      s.transport ||= await makeTransport(s.prefix);
      const result = await s.transport.sendMail({ from: `"${BRAND}" <${s.from()}>`, ...options });
      s.count++;
      console.log(`[Email] Sent via ${s.name} SMTP to ${options.to} (count this hour: ${s.count})`);
      return result;
    } catch (err) {
      lastError = err;
      s.transport?.close();
      s.transport = null; // re-resolve and reconnect next time
      console.error(`[Email] ${s.name} SMTP failed: ${err.message}`);
    }
  }
  throw new Error(lastError ? 'All SMTP services failed. Could not send email.' : 'No SMTP service is configured.');
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Black & white layout matching the storefront. */
function layout({ preheader, body }) {
  const year = new Date().getFullYear();
  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${esc(BRAND)}</title></head>
<body style="margin:0;padding:0;background:#f2f2f2;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;color:#111;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(preheader)}</div>
  <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background:#f2f2f2;">
    <tr><td align="center" style="padding:32px 12px;">
      <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width:560px;background:#ffffff;">
        <tr>
          <td align="center" style="background:#000000;padding:28px 20px;">
            <a href="${esc(STORE_URL)}" style="color:#ffffff;text-decoration:none;font-size:30px;font-weight:800;letter-spacing:8px;">${esc(BRAND)}</a>
          </td>
        </tr>
        <tr><td style="padding:40px 40px 32px;">${body}</td></tr>
        <tr>
          <td style="border-top:1px solid #e5e5e5;padding:22px 40px;text-align:center;">
            <a href="${esc(STORE_URL)}/collections/new-arrivals" style="color:#111;font-size:12px;text-decoration:none;margin:0 10px;">NEW IN</a>
            <a href="${esc(STORE_URL)}/collections/bestsellers" style="color:#111;font-size:12px;text-decoration:none;margin:0 10px;">BESTSELLERS</a>
            <a href="${esc(STORE_URL)}/stores" style="color:#111;font-size:12px;text-decoration:none;margin:0 10px;">STORES</a>
            <a href="${esc(STORE_URL)}/help" style="color:#111;font-size:12px;text-decoration:none;margin:0 10px;">HELP</a>
          </td>
        </tr>
        <tr>
          <td style="background:#000000;padding:18px 40px;text-align:center;">
            <p style="margin:0;font-size:11px;color:#8a8a8a;">© ${year} ${esc(BRAND)}. All rights reserved.</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

/** Login / sign-up verification code. */
export async function sendOtpEmail(email, otp, { name, minutes = 10, isNew = false } = {}) {
  const greeting = name ? `HI ${esc(name.split(' ')[0]).toUpperCase()},` : isNew ? 'WELCOME!' : 'HELLO,';
  const intro = isNew
    ? `Use the code below to verify your email and create your ${esc(BRAND)} account.`
    : `Use the code below to log in to your ${esc(BRAND)} account.`;
  const digits = String(otp).split('').map((d) =>
    `<td align="center" style="width:46px;height:58px;border-bottom:3px solid #000;font-size:32px;font-weight:700;color:#000;font-family:'Courier New',monospace;">${d}</td><td style="width:8px;"></td>`).join('');

  const body = `
    <h1 style="margin:0 0 10px;font-size:24px;font-weight:700;letter-spacing:-0.5px;color:#000;">${greeting}</h1>
    <p style="margin:0 0 28px;font-size:15px;line-height:1.6;color:#444;">${intro}</p>
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background:#f6f6f6;">
      <tr><td align="center" style="padding:26px 10px 24px;">
        <p style="margin:0 0 14px;font-size:12px;letter-spacing:2px;color:#6f6f6f;">YOUR VERIFICATION CODE</p>
        <table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr>${digits}</tr></table>
        <p style="margin:16px 0 0;font-size:13px;color:#6f6f6f;">Valid for ${minutes} minutes</p>
      </td></tr>
    </table>
    <p style="margin:28px 0 0;font-size:13px;line-height:1.6;color:#6f6f6f;">
      Never share this code with anyone, including ${esc(BRAND)} staff. If you didn't try to log in, you can safely ignore this email.
    </p>
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin-top:28px;">
      <tr><td style="background:#000;"><a href="${esc(STORE_URL)}" style="display:inline-block;padding:14px 34px;color:#fff;text-decoration:none;font-size:14px;letter-spacing:1px;">START SHOPPING</a></td></tr>
    </table>`;

  return sendMail({
    to: email,
    subject: `${otp} is your ${BRAND} login code`,
    html: layout({ preheader: `Your ${BRAND} verification code is ${otp}. Valid for ${minutes} minutes.`, body }),
    text: `Your ${BRAND} verification code is ${otp}. It is valid for ${minutes} minutes. Never share this code with anyone.`,
  });
}

/** Sent after an order is placed. */
export async function sendOrderEmail(email, order, items) {
  const rupees = (n) => `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
  const rows = items.map((i) => `
    <tr>
      <td style="padding:12px 0;border-bottom:1px solid #eee;font-size:14px;">${esc(i.title)}<br><span style="color:#6f6f6f;font-size:12px;">Size ${esc(i.size)} · Qty ${i.quantity}</span></td>
      <td align="right" style="padding:12px 0;border-bottom:1px solid #eee;font-size:14px;white-space:nowrap;">${rupees(i.price * i.quantity)}</td>
    </tr>`).join('');
  const body = `
    <h1 style="margin:0 0 10px;font-size:24px;font-weight:700;letter-spacing:-0.5px;color:#000;">THANK YOU, ${esc(order.customer_name.split(' ')[0]).toUpperCase()}!</h1>
    <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#444;">Your order <b>${esc(order.order_number)}</b> has been placed. We'll let you know when it ships.</p>
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">${rows}
      <tr><td style="padding:14px 0 0;font-size:16px;font-weight:700;">TOTAL (${esc(order.payment_method)})</td><td align="right" style="padding:14px 0 0;font-size:16px;font-weight:700;">${rupees(order.total)}</td></tr>
    </table>
    <p style="margin:24px 0 0;font-size:13px;line-height:1.6;color:#6f6f6f;">Delivering to: ${esc(order.customer_name)}, ${esc(order.address_line)}, ${esc(order.city)}, ${esc(order.state)} – ${esc(order.pincode)}</p>
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin-top:28px;">
      <tr><td style="background:#000;"><a href="${esc(STORE_URL)}/account/orders" style="display:inline-block;padding:14px 34px;color:#fff;text-decoration:none;font-size:14px;letter-spacing:1px;">VIEW ORDER</a></td></tr>
    </table>`;
  return sendMail({
    to: email,
    subject: `Order ${order.order_number} confirmed – ${BRAND}`,
    html: layout({ preheader: `Your order ${order.order_number} is confirmed.`, body }),
    text: `Thank you! Your order ${order.order_number} (${rupees(order.total)}, ${order.payment_method}) has been placed.`,
  });
}
