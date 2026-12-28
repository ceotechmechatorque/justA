import { useEffect, useState } from 'react';
import { Link, Navigate, Outlet, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { api, img, rupees, INDIAN_STATES } from '../api.js';
import { BRAND, MEMBERSHIP_THRESHOLD } from '../config.js';
import { useBanners, useShop } from '../store.jsx';
import { PageHead } from '../components/Layout.jsx';
import {
  UserIcon, PinIcon, BoxIcon, RefreshIcon, GiftIcon, StoreIcon, StarIcon, SparkIcon, ChevronRight, BrushIcon,
} from '../icons.jsx';
import { PRODUCTION_STATUSES, PRODUCTION_LABELS, SURFACE_LABELS } from '../../../shared/design.js';

/** Wraps all /account pages: sends logged-out visitors to /login. */
export function RequireLogin() {
  const { customer, authReady, token } = useShop();
  const { pathname } = useLocation();
  if (!authReady || (token && !customer)) return <div className="page"><div className="skeleton line" /></div>;
  if (!customer) return <Navigate to={`/login?next=${encodeURIComponent(pathname)}`} replace />;
  return <Outlet />;
}

const SECTIONS = [
  ['ACCOUNT', [
    ['PERSONAL INFORMATION', '/account/profile', UserIcon],
    ['SAVED ADDRESSES', '/account/addresses', PinIcon],
  ]],
  ['SHOPPING', [
    ['ORDERS', '/account/orders', BoxIcon],
    ['MY DESIGNS', '/account/designs', BrushIcon],
    ['REFUNDS', '/account/refunds', RefreshIcon],
    ['GIFTING', '/account/gifting', GiftIcon],
    ['FIND A STORE', '/stores', StoreIcon],
    ['RATE & REVIEW', '/account/rate-and-review', StarIcon],
  ]],
  ['COMMUNITY', [
    ['CREATE AND EARN', '/account/create-and-earn', SparkIcon],
  ]],
];

export default function Account() {
  const { customer, logout } = useShop();
  const navigate = useNavigate();
  const welcomeArt = useBanners('login')[0];
  const spent = Number(customer.total_spent || 0);
  const left = Math.max(0, MEMBERSHIP_THRESHOLD - spent);
  const pct = Math.min(100, (spent / MEMBERSHIP_THRESHOLD) * 100);

  return (
    <div className="account">
      <div className="welcome">
        <div className="welcome-left">
          <div>
            <div className="welcome-hi">Welcome</div>
            <div className="welcome-name">{(customer.name || 'there').split(' ')[0].toUpperCase()}</div>
          </div>
          {welcomeArt && <img src={img(welcomeArt.image_url)} alt="" />}
        </div>
        <div className="welcome-member">
          <div className="row-between">
            <div>
              <div className="member-title">{left > 0 ? 'SPEND MORE TO UNLOCK MEMBERSHIP' : 'YOU ARE A MEMBER'}</div>
              <Link to="/account/membership" className="member-btn">VIEW BENEFITS</Link>
            </div>
            <div className="member-brand">{BRAND.name} CLUB</div>
          </div>
          <div className="member-bar"><div style={{ width: `${pct}%` }} /><span className="member-gift"><GiftIcon width={18} height={18} /></span></div>
          <div className="member-note">{left > 0 ? <>Spend <b>{rupees(left)}</b> to unlock.</> : 'Enjoy early access and member-only offers.'}</div>
        </div>
      </div>

      {SECTIONS.map(([title, rows]) => (
        <section key={title} className="acc-section">
          <h3>{title}</h3>
          <div className="acc-list">
            {rows.map(([label, to, Icon]) => (
              <Link key={label} to={to} className="acc-row">
                <Icon width={22} height={22} /><span>{label}</span><ChevronRight width={20} height={20} />
              </Link>
            ))}
          </div>
        </section>
      ))}

      <div className="acc-foot">
        <Link to="/help">HELP</Link>
        <Link to="/account/profile">SETTINGS</Link>
        <button onClick={() => { logout(); navigate('/'); }}>LOGOUT</button>
      </div>
    </div>
  );
}

export function SubPage({ title, children }) {
  return (
    <div className="page narrow">
      <div className="crumbs"><Link to="/account">ACCOUNT</Link> / <span>{title}</span></div>
      <PageHead title={title} />
      <div className="pad-top">{children}</div>
    </div>
  );
}

export function Profile() {
  const { customer, refreshMe } = useShop();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: customer.name, phone: customer.phone || '' });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const welcome = params.get('welcome');

  const save = async (e) => {
    e.preventDefault();
    setError(''); setMsg('');
    try {
      await api.updateMe(form);
      await refreshMe();
      if (welcome) navigate(params.get('next') || '/account', { replace: true });
      else setMsg('Saved');
    } catch (err) { setError(err.message); }
  };

  return (
    <SubPage title="PERSONAL INFORMATION">
      {welcome && <p className="muted mb">Welcome! Tell us a little about yourself to finish setting up your account.</p>}
      <form className="form" onSubmit={save}>
        <label>FULL NAME<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
        <label>MOBILE NUMBER<input inputMode="numeric" maxLength={10} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '') })} /></label>
        <label>EMAIL (LOGIN ID)<input value={customer.email} disabled /></label>
        {error && <div className="error-box">{error}</div>}
        {msg && <div className="green">{msg}</div>}
        <button className="btn btn-black">{welcome ? 'CONTINUE' : 'SAVE'}</button>
      </form>
    </SubPage>
  );
}

const EMPTY_ADDRESS = { name: '', phone: '', address_line: '', city: '', state: '', pincode: '' };

export function AddressForm({ initial, onSaved, onCancel, submitLabel = 'SAVE ADDRESS' }) {
  const { customer } = useShop();
  const [a, setA] = useState(initial || { ...EMPTY_ADDRESS, name: customer?.name || '', phone: customer?.phone || '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setA({ ...a, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try { onSaved(await api.saveAddress(a)); } catch (err) { setError(err.message); }
    setBusy(false);
  };
  return (
    <form className="form address-form" onSubmit={submit}>
      <div className="form-row">
        <label>FULL NAME<input value={a.name} onChange={set('name')} required /></label>
        <label>MOBILE NUMBER<input inputMode="numeric" maxLength={10} value={a.phone} onChange={(e) => setA({ ...a, phone: e.target.value.replace(/\D/g, '') })} required /></label>
      </div>
      <label>ADDRESS (HOUSE NO, BUILDING, STREET, AREA)<input value={a.address_line} onChange={set('address_line')} required /></label>
      <div className="form-row three">
        <label>PINCODE<input inputMode="numeric" maxLength={6} value={a.pincode} onChange={(e) => setA({ ...a, pincode: e.target.value.replace(/\D/g, '') })} required /></label>
        <label>CITY<input value={a.city} onChange={set('city')} required /></label>
        <label>STATE
          <select value={a.state} onChange={set('state')} required>
            <option value="">Select</option>
            {INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
      </div>
      {error && <div className="error-box">{error}</div>}
      <div className="row">
        <button className="btn btn-black" disabled={busy}>{submitLabel}</button>
        {onCancel && <button type="button" className="btn btn-outline" onClick={onCancel}>CANCEL</button>}
      </div>
    </form>
  );
}

export function AddressCard({ a, children }) {
  return (
    <div className="address-card">
      <b>{a.name}</b>
      <div>{a.address_line}</div>
      <div>{a.city}, {a.state} – {a.pincode}</div>
      <div className="muted">Mobile: +91 {a.phone}</div>
      {children}
    </div>
  );
}

export function Addresses() {
  const [list, setList] = useState(null);
  const [edit, setEdit] = useState(null);
  const load = () => api.addresses().then(setList);
  useEffect(() => { load(); }, []);

  return (
    <SubPage title="SAVED ADDRESSES">
      {edit ? (
        <AddressForm initial={edit.id ? edit : undefined} onSaved={() => { setEdit(null); load(); }} onCancel={() => setEdit(null)} />
      ) : (
        <button className="btn btn-outline mb" onClick={() => setEdit({})}>+ ADD NEW ADDRESS</button>
      )}
      {list && list.length === 0 && !edit && <p className="muted">You have no saved addresses yet.</p>}
      <div className="address-grid">
        {list?.map((a) => (
          <AddressCard key={a.id} a={a}>
            <div className="row small-gap">
              <button className="underline" onClick={() => setEdit(a)}>EDIT</button>
              <button className="underline red" onClick={async () => { if (confirm('Delete this address?')) { await api.deleteAddress(a.id); load(); } }}>DELETE</button>
            </div>
          </AddressCard>
        ))}
      </div>
    </SubPage>
  );
}

export function Orders() {
  const [orders, setOrders] = useState(null);
  useEffect(() => { api.myOrders().then(setOrders); }, []);
  return (
    <SubPage title="ORDERS">
      {!orders ? <div className="skeleton line" /> : orders.length === 0 ? (
        <div className="empty-state small">
          <h2>NO ORDERS YET</h2>
          <p>When you place an order, it will show up here.</p>
          <div className="empty-actions single"><Link to="/collections/all" className="btn btn-black">START SHOPPING</Link></div>
        </div>
      ) : orders.map((o) => (
        <div key={o.order_number} className="order-card">
          <div className="order-card-head">
            <div>
              <b>ORDER {o.order_number}</b>
              <div className="muted small">Placed on {new Date(o.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} · {o.payment_method}</div>
            </div>
            <span className={`status status-${o.status.toLowerCase()}`}>{o.status}</span>
          </div>
          {o.production_status && o.status !== 'CANCELLED' && <ProductionTracker status={o.production_status} events={o.production_events} />}
          {o.items.map((i, k) => (
            <div key={k} className="order-line">
              <img src={img(i.image_url)} alt="" />
              <div className="grow">
                {i.custom
                  ? (i.design_id && i.slug ? <Link to={`/customize/${i.slug}?design=${i.design_id}`}>{i.title}</Link> : i.title)
                  : i.slug ? <Link to={`/products/${i.slug}`}>{i.title}</Link> : i.title}
                {i.custom && <div className="muted small"><span className="custom-tag">CUSTOMIZED</span> {i.color_name} · Print: {(i.surfaces || []).map((s) => SURFACE_LABELS[s]).join(', ')}</div>}
                <div className="muted small">Size {i.size} · Qty {i.quantity}</div>
              </div>
              <b>{rupees(i.price * i.quantity)}</b>
            </div>
          ))}
          <div className="order-card-foot">
            <span className="muted small">Deliver to {o.customer_name}, {o.city} – {o.pincode}</span>
            <b>Total {rupees(o.total)}</b>
          </div>
        </div>
      ))}
    </SubPage>
  );
}

/** Production progress of an order with customized T-shirts. */
function ProductionTracker({ status, events = [] }) {
  const at = Object.fromEntries(events.map((e) => [e.status, e.at]));
  const current = PRODUCTION_STATUSES.indexOf(status);
  return (
    <div className="tracker">
      <div className="tracker-title">CUSTOM PRINT STATUS: <b>{PRODUCTION_LABELS[status].toUpperCase()}</b></div>
      <ol>
        {PRODUCTION_STATUSES.map((s, i) => (
          <li key={s} className={i < current ? 'done' : i === current ? 'now' : ''}>
            <i />
            <span>{PRODUCTION_LABELS[s]}</span>
            {at[s] && <em>{new Date(at[s]).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</em>}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function ComingSoon({ title, text = 'This section is coming soon.' }) {
  return (
    <SubPage title={title}>
      <div className="empty-state small">
        <p>{text}</p>
        <div className="empty-actions single"><Link to="/account" className="btn btn-outline">BACK TO ACCOUNT</Link></div>
      </div>
    </SubPage>
  );
}
