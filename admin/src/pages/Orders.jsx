import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, img, rupees, dateTime, STATUSES } from '../api.js';
import { StatusPill } from '../components.jsx';

export function Orders() {
  const [items, setItems] = useState(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { setItems(null); api.orders(status).then(setItems).catch((e) => setError(e.message)); }, [status]);

  return (
    <>
      <div className="page-head"><h1>Orders</h1></div>
      <div className="tabs">
        {['', ...STATUSES].map((s) => <button key={s} className={status === s ? 'on' : ''} onClick={() => setStatus(s)}>{s || 'All'}</button>)}
      </div>
      {error && <div className="alert">{error}</div>}
      {!items ? <p className="muted">Loading…</p> : items.length === 0 ? <div className="panel empty">No orders here yet.</div> : (
        <div className="panel no-pad">
          <table className="table">
            <thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th></tr></thead>
            <tbody>
              {items.map((o) => (
                <tr key={o.id}>
                  <td><Link to={`/orders/${o.id}`} className="link strong">{o.order_number}</Link></td>
                  <td className="muted">{dateTime(o.created_at)}</td>
                  <td>{o.customer_name}<div className="muted small">{o.city}</div></td>
                  <td>{o.item_count}</td>
                  <td>{rupees(o.total)}</td>
                  <td>{o.payment_method}</td>
                  <td><StatusPill status={o.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export function OrderDetail() {
  const { id } = useParams();
  const [o, setO] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.order(id).then(setO).catch((e) => setError(e.message)); }, [id]);

  const change = async (status) => {
    if (status === 'CANCELLED' && !confirm('Cancel this order? Its items will be added back to stock.')) return;
    setBusy(true); setError('');
    try { const u = await api.setOrderStatus(id, status); setO({ ...o, ...u }); } catch (e) { setError(e.message); }
    setBusy(false);
  };

  if (!o) return error ? <div className="alert">{error}</div> : <p className="muted">Loading…</p>;
  return (
    <>
      <div className="page-head">
        <h1><Link to="/orders" className="muted">Orders</Link> / {o.order_number} <StatusPill status={o.status} /></h1>
        <label className="row">Status
          <select value={o.status} disabled={busy || o.status === 'CANCELLED'} onChange={(e) => change(e.target.value)}>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
      </div>
      {error && <div className="alert">{error}</div>}
      <div className="form-grid">
        <div className="panel no-pad">
          <table className="table">
            <thead><tr><th></th><th>Item</th><th>Size</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
            <tbody>
              {o.items.map((i) => (
                <tr key={i.id}>
                  <td><div className="mini-img">{i.image_url && <img src={img(i.image_url)} alt="" />}</div></td>
                  <td>
                    {i.product_id ? <Link to={`/products/${i.product_id}`} className="link">{i.title}</Link> : i.title}
                    {i.snapshot_id && (
                      <div className="small muted">
                        <span className="pill prod-design_processing">CUSTOMIZED</span> {i.color_name} · print: {(i.surfaces || []).join(', ').replace(/_/g, ' ')} ·{' '}
                        <Link to={`/custom-orders/${o.id}`} className="link">design &amp; print files →</Link>
                      </div>
                    )}
                  </td>
                  <td>{i.size}</td><td>{i.quantity}</td><td>{rupees(i.price)}</td><td>{rupees(i.price * i.quantity)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="totals">
            <div><span>Subtotal</span><span>{rupees(o.subtotal)}</span></div>
            <div><span>Shipping</span><span>{o.shipping ? rupees(o.shipping) : 'Free'}</span></div>
            <div className="strong"><span>Total ({o.payment_method})</span><span>{rupees(o.total)}</span></div>
          </div>
        </div>
        <div className="panel">
          <h3>Customer</h3>
          <p className="strong">{o.customer_name}</p>
          <p><a className="link" href={`mailto:${o.email}`}>{o.email}</a></p>
          <p><a className="link" href={`tel:${o.phone}`}>{o.phone}</a></p>
          <h3 style={{ marginTop: 18 }}>Shipping address</h3>
          <p>{o.address_line}<br />{o.city}, {o.state} – {o.pincode}</p>
          <p className="muted small" style={{ marginTop: 18 }}>Placed {dateTime(o.created_at)}</p>
        </div>
      </div>
    </>
  );
}
