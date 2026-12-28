import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, NavLink, Outlet, Route, Routes, useNavigate } from 'react-router-dom';
import { api, auth, STORE_URL } from './api.js';
import Dashboard from './pages/Dashboard.jsx';
import Products from './pages/Products.jsx';
import ProductForm from './pages/ProductForm.jsx';
import Categories from './pages/Categories.jsx';
import Banners from './pages/Banners.jsx';
import Customers from './pages/Customers.jsx';
import { Orders, OrderDetail } from './pages/Orders.jsx';
import { CustomOrders, CustomOrderDetail } from './pages/CustomOrders.jsx';
import PrintSettings from './pages/PrintSettings.jsx';
import './styles.css';

function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const r = await api.login(email, password);
      auth.set(r.token, r.email);
      navigate('/');
    } catch (err) { setError(err.message); setBusy(false); }
  };
  return (
    <div className="login">
      <form className="login-box" onSubmit={submit}>
        <div className="brand">ADMIN CONSOLE</div>
        <p className="muted">Sign in to manage your store</p>
        <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus /></label>
        <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
        {error && <div className="alert">{error}</div>}
        <button className="btn btn-black" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>
  );
}

function Shell() {
  const navigate = useNavigate();
  if (!auth.token) return <Navigate to="/login" replace />;
  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">ADMIN</div>
        <nav>
          <NavLink to="/" end>Dashboard</NavLink>
          <NavLink to="/products">Products</NavLink>
          <NavLink to="/categories">Categories</NavLink>
          <NavLink to="/banners">Banners &amp; Images</NavLink>
          <NavLink to="/orders">Orders</NavLink>
          <NavLink to="/custom-orders">Custom T-Shirt Orders</NavLink>
          <NavLink to="/print-settings">Print &amp; Studio Settings</NavLink>
          <NavLink to="/customers">Customers</NavLink>
        </nav>
        <div className="side-foot">
          <a href={STORE_URL} target="_blank" rel="noreferrer">View store ↗</a>
          <div className="muted small">{auth.email}</div>
          <button className="link" onClick={() => { auth.clear(); navigate('/login'); }}>Log out</button>
        </div>
      </aside>
      <main className="content"><Outlet /></main>
    </div>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<Shell />}>
          <Route index element={<Dashboard />} />
          <Route path="products" element={<Products />} />
          <Route path="products/new" element={<ProductForm />} />
          <Route path="products/:id" element={<ProductForm />} />
          <Route path="categories" element={<Categories />} />
          <Route path="banners" element={<Banners />} />
          <Route path="orders" element={<Orders />} />
          <Route path="orders/:id" element={<OrderDetail />} />
          <Route path="customers" element={<Customers />} />
          <Route path="custom-orders" element={<CustomOrders />} />
          <Route path="custom-orders/:id" element={<CustomOrderDetail />} />
          <Route path="print-settings" element={<PrintSettings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>
);
