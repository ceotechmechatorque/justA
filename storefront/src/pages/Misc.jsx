import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, img, rupees } from '../api.js';
import { BRAND, STORES } from '../config.js';
import { PageHead } from '../components/Layout.jsx';
import { CheckIcon, PinIcon } from '../icons.jsx';

export function OrderSuccess() {
  const { num } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api.order(num).then(setOrder).catch((e) => setError(e.message)); }, [num]);

  if (error) return <div className="page empty-state"><p>{error}</p></div>;
  if (!order) return <div className="page"><div className="skeleton line" /></div>;
  return (
    <div className="page order-done">
      <div className="done-icon"><CheckIcon width={36} height={36} /></div>
      <h1>THANK YOU, {order.first_name.toUpperCase()}!</h1>
      <p>Your order <b>{order.order_number}</b> has been placed.</p>
      <p className="muted">Pay {rupees(order.total)} on delivery. We'll keep you posted on SMS and email.</p>
      <div className="order-box">
        {order.items.map((i, k) => (
          <div key={k} className="summary-item">
            <img src={img(i.image_url)} alt="" />
            <div className="grow"><div className="small">{i.title}</div><div className="muted small">Size {i.size} · Qty {i.quantity}</div></div>
            <b className="small">{rupees(i.price * i.quantity)}</b>
          </div>
        ))}
        <div className="row-between total"><span>Total</span><span>{rupees(order.total)}</span></div>
      </div>
      <div className="empty-actions">
        <Link to="/account/orders" className="btn btn-outline">VIEW ORDERS</Link>
        <Link to="/collections/all" className="btn btn-black">CONTINUE SHOPPING</Link>
      </div>
    </div>
  );
}

export function Stores() {
  return (
    <div className="page">
      <PageHead title="STORES" />
      <div className="stores-grid">
        {STORES.map((s) => (
          <div key={s.name} className="store-card">
            <div className="store-city">{s.city.toUpperCase()}</div>
            <b>{BRAND.name} · {s.name}</b>
            <p>{s.address}</p>
            <p className="muted small">Open {s.hours}</p>
            <div className="row small-gap">
              <a className="underline" href={`tel:${s.phone.replace(/\s/g, '')}`}>CALL STORE</a>
              <a className="underline" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.address)}`} target="_blank" rel="noreferrer">
                <PinIcon width={14} height={14} /> DIRECTIONS
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Help() {
  const faqs = [
    ['How long does delivery take?', 'Orders are dispatched within 24–48 hours and delivered in 3–7 business days.'],
    ['Is Cash on Delivery available?', 'Yes, COD is available on all orders across India.'],
    ['How do I return or exchange?', 'You can request a return or exchange within 7 days of delivery. Items must be unused with tags.'],
    ['How do I track my order?', 'Go to Account → Orders to see the latest status of every order.'],
  ];
  return (
    <div className="page narrow">
      <PageHead title="HELP" />
      <div className="pad-top">
        {faqs.map(([q, a]) => <details key={q} className="faq"><summary>{q}</summary><p>{a}</p></details>)}
        <p className="muted mt">Still need help? Write to <a className="underline" href={`mailto:${BRAND.supportEmail}`}>{BRAND.supportEmail}</a> or call {BRAND.supportPhone}.</p>
      </div>
    </div>
  );
}

export function NotFound() {
  return (
    <div className="page empty-state">
      <h2>PAGE NOT FOUND</h2>
      <div className="empty-actions single"><Link to="/" className="btn btn-black">GO HOME</Link></div>
    </div>
  );
}
