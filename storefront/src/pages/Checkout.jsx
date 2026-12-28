import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { api, img, rupees } from '../api.js';
import { useShop, lineKey } from '../store.jsx';
import { PageHead } from '../components/Layout.jsx';
import { AddressForm, AddressCard } from './Account.jsx';

export default function Checkout() {
  const { cart, totals, clearCart, customer, authReady, token } = useShop();
  const navigate = useNavigate();
  const [addresses, setAddresses] = useState(null);
  const [addressId, setAddressId] = useState(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!customer) return;
    api.addresses().then((list) => {
      setAddresses(list);
      setAddressId(list[0]?.id ?? null);
      setAdding(list.length === 0);
    });
  }, [customer]);

  if (!authReady || (token && !customer)) return <div className="page"><div className="skeleton line" /></div>;
  if (!customer) return <Navigate to="/login?next=/checkout" replace />;
  if (cart.length === 0) return <Navigate to="/bag" replace />;

  const place = async () => {
    if (!addressId) { setError('Please add a delivery address'); return; }
    setBusy(true); setError('');
    try {
      const res = await api.placeOrder({ address_id: addressId, items: cart.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity, snapshot: i.snapshot })) });
      clearCart();
      navigate(`/order/${encodeURIComponent(res.order_number.replace('#', ''))}`);
    } catch (err) { setError(err.message); setBusy(false); }
  };

  return (
    <div className="page">
      <PageHead title="CHECKOUT" />
      <div className="bag-layout">
        <div>
          <h3 className="form-title">DELIVERY ADDRESS</h3>
          {addresses === null ? <div className="skeleton line" /> : (
            <div className="address-pick">
              {addresses.map((a) => (
                <label key={a.id} className={`address-option ${addressId === a.id ? 'on' : ''}`}>
                  <input type="radio" name="addr" checked={addressId === a.id} onChange={() => setAddressId(a.id)} />
                  <AddressCard a={a} />
                </label>
              ))}
            </div>
          )}
          {adding ? (
            <AddressForm submitLabel="SAVE & DELIVER HERE"
              onSaved={(a) => { setAddresses([a, ...(addresses || [])]); setAddressId(a.id); setAdding(false); }}
              onCancel={addresses?.length ? () => setAdding(false) : undefined} />
          ) : (
            <button className="btn btn-outline" onClick={() => setAdding(true)}>+ ADD NEW ADDRESS</button>
          )}

          <h3 className="form-title">CONTACT</h3>
          <div className="form">
            <label>ORDER UPDATES WILL BE SENT TO<input value={customer.email} disabled /></label>
          </div>

          <h3 className="form-title">PAYMENT</h3>
          <label className="pay-option on"><input type="radio" checked readOnly /><span><b>CASH ON DELIVERY</b><br /><span className="muted small">Pay with cash or UPI when your order arrives</span></span></label>
          <label className="pay-option disabled"><input type="radio" disabled /><span><b>UPI / CARDS / NETBANKING</b><br /><span className="muted small">Coming soon</span></span></label>
        </div>

        <aside className="bag-summary">
          <h3>ORDER SUMMARY ({totals.count})</h3>
          {cart.map((i) => (
            <div key={lineKey(i)} className="summary-item">
              <img src={img(i.image)} alt="" />
              <div className="grow">
                <div className="small">{i.title}</div>
                {i.custom && <div className="muted small">Customized · “{i.custom.design_name}” · {i.custom.color_name}</div>}
                <div className="muted small">Size {i.size} · Qty {i.quantity}</div>
              </div>
              <b className="small">{rupees(i.price * i.quantity)}</b>
            </div>
          ))}
          <div className="row-between"><span>Bag total</span><span>{rupees(totals.mrpTotal)}</span></div>
          {totals.savings > 0 && <div className="row-between green"><span>Discount on MRP</span><span>−{rupees(totals.savings)}</span></div>}
          <div className="row-between"><span>Delivery fee</span><span className="green">FREE</span></div>
          <div className="row-between total"><span>Total amount</span><span>{rupees(totals.subtotal)}</span></div>
          {error && <div className="error-box">{error}</div>}
          <button className="btn btn-black btn-block" disabled={busy || !addressId || adding} onClick={place}>
            {busy ? 'PLACING ORDER…' : `PLACE ORDER · ${rupees(totals.subtotal)}`}
          </button>
          <Link to="/bag" className="underline center-text">BACK TO BAG</Link>
        </aside>
      </div>
    </div>
  );
}
