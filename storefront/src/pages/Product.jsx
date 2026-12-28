import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, img } from '../api.js';
import { useShop } from '../store.jsx';
import { Price } from '../components/Layout.jsx';
import { ProductGrid } from '../components/ProductCard.jsx';
import { ChevronDown, CloseIcon, HeartIcon, TruckIcon, ReturnIcon, CashIcon } from '../icons.jsx';

export default function Product() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { addToCart, inWishlist, toggleWishlist, notify, customer } = useShop();
  const [product, setProduct] = useState(null);
  const [error, setError] = useState('');
  const [active, setActive] = useState(0);
  const [variantId, setVariantId] = useState(null);
  const [sizeError, setSizeError] = useState(false);
  const [chartOpen, setChartOpen] = useState(false);
  const [pin, setPin] = useState('');
  const [pinMsg, setPinMsg] = useState('');
  const scroller = useRef(null);

  useEffect(() => {
    setProduct(null); setError(''); setActive(0); setVariantId(null); setPinMsg('');
    api.product(slug).then((p) => { setProduct(p); document.title = p.title; }).catch((e) => setError(e.message));
  }, [slug]);

  if (error) return <div className="page wide empty"><p>{error}</p><Link to="/collections/all" className="btn btn-black">CONTINUE SHOPPING</Link></div>;
  if (!product) return <div className="page wide pdp"><div className="pdp-gallery"><div className="skeleton pdp-skel" /></div><div className="pdp-info"><div className="skeleton line" /><div className="skeleton line short" /></div></div>;

  const variant = product.variants.find((v) => v.id === variantId);
  const soldOut = product.variants.every((v) => v.stock <= 0);
  const liked = inWishlist(product.id);
  const isBottom = product.variants.some((v) => /^\d+$/.test(v.size));

  const add = (buyNow) => {
    if (!variant) { setSizeError(true); return; }
    addToCart(product, variant, 1);
    if (buyNow) navigate(customer ? '/checkout' : '/login?next=/checkout');
    else notify(`Added to bag · Size ${variant.size}`, { label: 'View bag', to: '/bag' });
  };

  const checkPin = (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(pin)) { setPinMsg('Please enter a valid 6-digit pincode'); return; }
    const d = new Date(Date.now() + 4 * 86400000).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
    setPinMsg(`✓ Delivery by ${d} · Free shipping · COD available`);
  };

  const onScroll = () => {
    const el = scroller.current;
    if (el) setActive(Math.round(el.scrollLeft / el.clientWidth));
  };

  return (
    <>
      <div className="page wide">
        <div className="crumbs">
          <Link to="/">Home</Link> / {product.category_slug && <><Link to={`/collections/${product.category_slug}`}>{product.category_name}</Link> / </>}
          <span>{product.title}</span>
        </div>
        <div className="pdp">
          <div className="pdp-gallery">
            <div className="thumbs only-desktop">
              {product.images.map((u, k) => (
                <button key={u} className={k === active ? 'on' : ''} onClick={() => setActive(k)}><img src={img(u)} alt="" /></button>
              ))}
            </div>
            <div className="pdp-main only-desktop">
              {product.images[active] && <img src={img(product.images[active])} alt={product.title} />}
            </div>
            <div className="pdp-swipe only-mobile" ref={scroller} onScroll={onScroll}>
              {product.images.map((u) => <img key={u} src={img(u)} alt={product.title} />)}
            </div>
            {product.images.length > 1 && (
              <div className="dots dots-dark only-mobile">{product.images.map((u, k) => <span key={u} className={k === active ? 'on' : ''} />)}</div>
            )}
          </div>

          <div className="pdp-info">
            <h1 className="pdp-title">{product.title}</h1>
            <Price price={product.price} mrp={product.mrp} size="lg" />
            <div className="muted small">MRP incl. of all taxes</div>

            {product.color && <div className="pdp-color">Color: <b>{product.color}</b></div>}

            <div className="size-head">
              <span>Select Size</span>
              <button className="link-btn" onClick={() => setChartOpen(true)}>Size Chart</button>
            </div>
            <div className="sizes">
              {product.variants.map((v) => (
                <button key={v.id} disabled={v.stock <= 0}
                  className={`size ${variantId === v.id ? 'on' : ''} ${v.stock <= 0 ? 'oos' : ''}`}
                  onClick={() => { setVariantId(v.id); setSizeError(false); }}>
                  {v.size}
                </button>
              ))}
            </div>
            {sizeError && <div className="error-text">Please select a size</div>}
            {variant && variant.stock <= 5 && <div className="low-stock">Hurry! Only {variant.stock} left in stock</div>}

            {product.is_customizable && !soldOut && (
              <Link to={`/customize/${product.slug}`} className="btn btn-black btn-block pdp-customize">CUSTOMIZE THIS TEE IN 3D</Link>
            )}
            {soldOut ? (
              <button className="btn btn-black btn-block" disabled>SOLD OUT</button>
            ) : (
              <div className="pdp-actions">
                <button className="btn btn-black" onClick={() => add(false)}>ADD TO BAG</button>
                <button className="btn btn-outline" onClick={() => add(true)}>BUY NOW</button>
                <button className={`btn btn-outline wish-btn ${liked ? 'on' : ''}`} onClick={() => toggleWishlist(product)} aria-label="Wishlist">
                  <HeartIcon filled={liked} width={20} />
                </button>
              </div>
            )}

            <form className="pincode" onSubmit={checkPin}>
              <div className="label">Check delivery</div>
              <div className="pincode-row">
                <input inputMode="numeric" maxLength={6} placeholder="Enter pincode" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
                <button className="link-btn">Check</button>
              </div>
              {pinMsg && <div className="small pin-msg">{pinMsg}</div>}
            </form>

            <div className="pdp-usp">
              <div><TruckIcon /><span>Free Shipping</span></div>
              <div><ReturnIcon /><span>7 Day Returns</span></div>
              <div><CashIcon /><span>COD Available</span></div>
            </div>

            <Accordion title="Description" open>{product.description || 'No description yet.'}</Accordion>
            <Accordion title="Product Details">
              <table className="specs"><tbody>
                {product.fabric && <tr><td>Fabric</td><td>{product.fabric}</td></tr>}
                {product.fit && <tr><td>Fit</td><td>{product.fit}</td></tr>}
                {product.color && <tr><td>Color</td><td>{product.color}</td></tr>}
                {product.category_name && <tr><td>Category</td><td>{product.category_name}</td></tr>}
                <tr><td>Wash care</td><td>Machine wash cold, do not bleach</td></tr>
                <tr><td>Country of origin</td><td>India</td></tr>
              </tbody></table>
            </Accordion>
            <Accordion title="Shipping & Returns">
              Free shipping on all orders. Orders are dispatched within 24–48 hours and delivered in 3–7 business days.
              Easy returns and exchanges within 7 days of delivery. Items must be unused with original tags.
            </Accordion>
          </div>
        </div>
      </div>

      {product.related.length > 0 && <section className="trending"><h2 className="block-title">YOU MAY ALSO LIKE</h2><ProductGrid products={product.related.slice(0, 5)} cols={5} /></section>}

      {chartOpen && (
        <div className="modal" onClick={() => setChartOpen(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head"><h3 className="drawer-title">Size Chart (inches)</h3><button className="icon-btn" onClick={() => setChartOpen(false)}><CloseIcon /></button></div>
            {isBottom ? (
              <table className="chart"><thead><tr><th>Size</th><th>Waist</th><th>Hip</th><th>Length</th></tr></thead><tbody>
                {[['28', 28, 36, 39], ['30', 30, 38, 40], ['32', 32, 40, 40.5], ['34', 34, 42, 41], ['36', 36, 44, 41.5]].map((r) => <tr key={r[0]}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>)}
              </tbody></table>
            ) : (
              <table className="chart"><thead><tr><th>Size</th><th>Chest</th><th>Length</th><th>Shoulder</th></tr></thead><tbody>
                {[['S', 38, 27, 17], ['M', 40, 28, 17.5], ['L', 42, 29, 18], ['XL', 44, 30, 18.5], ['XXL', 46, 31, 19]].map((r) => <tr key={r[0]}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>)}
              </tbody></table>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function Accordion({ title, children, open: initial = false }) {
  const [open, setOpen] = useState(initial);
  return (
    <div className={`acc ${open ? 'open' : ''}`}>
      <button className="acc-head" onClick={() => setOpen(!open)}><span>{title}</span><ChevronDown width={18} /></button>
      {open && <div className="acc-body">{children}</div>}
    </div>
  );
}
