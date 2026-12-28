import { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api, img, rupees, discountPct } from '../api.js';
import { BRAND } from '../config.js';
import { useBanners, useShop } from '../store.jsx';
import {
  BagIcon, CloseIcon, HeartIcon, MenuIcon, SearchIcon, UserIcon, StoreIcon, ArrowUp, InstaIcon, FbIcon, YtIcon,
} from '../icons.jsx';
import { ProductGrid, Trending } from './ProductCard.jsx';

export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { pathname, search } = useLocation();

  useEffect(() => { window.scrollTo(0, 0); setMenuOpen(false); setSearchOpen(false); }, [pathname, search]);
  useEffect(() => {
    document.body.style.overflow = menuOpen || searchOpen ? 'hidden' : '';
  }, [menuOpen, searchOpen]);

  return (
    <>
      <Header menuOpen={menuOpen} onMenu={() => setMenuOpen((o) => !o)} onSearch={() => setSearchOpen(true)} />
      {menuOpen && <MenuOverlay />}
      {searchOpen && <SearchOverlay onClose={() => setSearchOpen(false)} />}
      <main className="main"><Outlet /></main>
      <Footer />
      <FloatingButtons />
      <Toast />
    </>
  );
}

function Header({ menuOpen, onMenu, onSearch }) {
  const { totals, customer } = useShop();
  return (
    <header className="header">
      <div className="header-inner">
        <div className="header-left">
          <button className="icon-btn" onClick={onMenu} aria-label={menuOpen ? 'Close menu' : 'Menu'}>
            {menuOpen ? <CloseIcon /> : <MenuIcon />}
          </button>
        </div>
        <Link to="/" className="logo">{BRAND.name}</Link>
        <div className="header-right">
          <button className="icon-btn" onClick={onSearch} aria-label="Search"><SearchIcon /></button>
          <Link to="/bag" className="icon-btn" aria-label="Bag">
            <BagIcon />{totals.count > 0 && <span className="badge">{totals.count}</span>}
          </Link>
          <Link to="/wishlist" className="icon-btn hide-xs" aria-label="Wishlist"><HeartIcon /></Link>
          <Link to={customer ? '/account' : '/login'} className="icon-btn hide-xs" aria-label="Account"><UserIcon /></Link>
        </div>
      </div>
    </header>
  );
}

function MenuOverlay() {
  const { categories } = useShop();
  const tiles = useBanners('menu');
  const promos = useBanners('promo');
  const links = [
    { label: 'ALL', to: '/collections/all', bold: true },
    { label: 'NEW IN', to: '/collections/new-arrivals' },
    { label: 'BESTSELLERS', to: '/collections/bestsellers' },
    { label: 'CUSTOMIZE YOUR TEE', to: '/customize', badge: 'NEW' },
    ...categories.map((c) => ({ label: c.name.toUpperCase(), to: `/collections/${c.slug}`, badge: c.badge })),
    { label: 'WISHLIST', to: '/wishlist' },
    { label: 'STORES', to: '/stores' },
    { label: 'PRICE DROP', to: '/collections/sale', red: true },
  ];
  return (
    <div className="menu-overlay">
      {tiles.length > 0 && (
        <div className="menu-tiles">
          {tiles.map((t) => <Link key={t.id} to={t.link}><img src={img(t.image_url)} alt={t.title} /></Link>)}
        </div>
      )}
      <nav className="menu-links">
        {links.map((l) => (
          <Link key={l.to} to={l.to} className={`${l.bold ? 'bold' : ''} ${l.red ? 'red' : ''}`}>
            {l.label}{l.badge && <span className="menu-badge">{l.badge}</span>}
          </Link>
        ))}
      </nav>
      <PromoCards items={promos} />
      <Trending />
    </div>
  );
}

export function PromoCards({ items }) {
  if (!items.length) return null;
  return (
    <div className="promo-cards">
      {items.map((p) => <Link key={p.id} to={p.link}><img src={img(p.image_url)} alt={p.title} loading="lazy" /></Link>)}
    </div>
  );
}

function SearchOverlay({ onClose }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState(null);
  const input = useRef(null);
  const navigate = useNavigate();
  const top = useBanners('search');

  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  useEffect(() => {
    if (q.trim().length < 2) { setResults(null); return; }
    const t = setTimeout(() => api.products({ q: q.trim(), limit: 10 }).then(setResults).catch(() => {}), 250);
    return () => clearTimeout(t);
  }, [q]);

  const submit = (e) => {
    e.preventDefault();
    if (q.trim()) navigate(`/search?q=${encodeURIComponent(q.trim())}`);
  };

  return (
    <div className="search-overlay">
      <form className="search-bar" onSubmit={submit}>
        <SearchIcon width={26} height={26} />
        <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close search"><CloseIcon width={24} height={24} /></button>
      </form>

      {results ? (
        <div className="search-results">
          <div className="search-results-head">
            <h3>{results.total} RESULTS FOR “{q.trim().toUpperCase()}”</h3>
            {results.total > results.items.length && <button className="underline" onClick={submit}>VIEW ALL</button>}
          </div>
          {results.items.length ? <ProductGrid products={results.items} cols={5} /> : <p className="muted">No products found. Try another search.</p>}
        </div>
      ) : top.length > 0 && (
        <section className="top-searches">
          <h3>TOP SEARCHES</h3>
          <div className="top-search-row">
            {top.map((t) => (
              <Link key={t.id} to={t.link} className="top-search">
                <img src={img(t.image_url)} alt="" />
                <span>{t.title}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
      <Trending />
    </div>
  );
}

function FloatingButtons() {
  const [show, setShow] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 600);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  if (pathname.startsWith('/customize/')) return null; // the 3D studio uses the whole screen
  return (
    <div className="fabs">
      {show && <button className="to-top" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Back to top"><ArrowUp /></button>}
      <Link to="/stores" className="stores-fab"><StoreIcon width={30} height={30} /><span>Stores</span></Link>
    </div>
  );
}

function Toast() {
  const { toast } = useShop();
  if (!toast) return null;
  return (
    <div className="toast" key={toast.id}>
      <span>{toast.msg}</span>
      {toast.action && <Link to={toast.action.to}>{toast.action.label}</Link>}
    </div>
  );
}

function Footer() {
  const { categories } = useShop();
  return (
    <footer className="footer">
      <div className="footer-grid">
        <div>
          <div className="logo logo-footer">{BRAND.name}</div>
          <p className="footer-text">{BRAND.tagline}. Trend-led menswear, designed in India and delivered to your doorstep.</p>
          <div className="socials">
            <a href="#" aria-label="Instagram"><InstaIcon width={22} /></a>
            <a href="#" aria-label="Facebook"><FbIcon width={22} /></a>
            <a href="#" aria-label="YouTube"><YtIcon width={22} /></a>
          </div>
        </div>
        <div>
          <h4>SHOP</h4>
          <Link to="/collections/new-arrivals">New In</Link>
          <Link to="/collections/bestsellers">Bestsellers</Link>
          <Link to="/customize">Customize Your T-Shirt</Link>
          {categories.map((c) => <Link key={c.id} to={`/collections/${c.slug}`}>{c.name}</Link>)}
        </div>
        <div>
          <h4>HELP</h4>
          <Link to="/account/orders">Track Order</Link>
          <Link to="/account/refunds">Returns &amp; Refunds</Link>
          <Link to="/stores">Find a Store</Link>
          <Link to="/help">FAQs</Link>
        </div>
        <div>
          <h4>CONTACT US</h4>
          <a href={`mailto:${BRAND.supportEmail}`}>{BRAND.supportEmail}</a>
          <a href={`tel:${BRAND.supportPhone.replace(/\s/g, '')}`}>{BRAND.supportPhone}</a>
          <p className="footer-text">Mon – Sat, 10am – 7pm</p>
        </div>
      </div>
      <div className="footer-bottom">© {new Date().getFullYear()} {BRAND.name}. All rights reserved.</div>
    </footer>
  );
}

export function Price({ price, mrp, size = 'md' }) {
  const off = discountPct(price, mrp);
  return (
    <div className={`price price-${size}`}>
      <span className={`price-now ${off ? 'sale' : ''}`}>{rupees(price)}</span>
      {off > 0 && <span className="price-mrp">{rupees(mrp)}</span>}
      {off > 0 && <span className="price-off">{off}% off</span>}
    </div>
  );
}

export function PageHead({ title }) {
  return <div className="page-head"><h1>{title}</h1></div>;
}
