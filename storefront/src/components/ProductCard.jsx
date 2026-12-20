import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, img } from '../api.js';
import { useShop } from '../store.jsx';
import { HeartIcon, PlusIcon, CloseIcon } from '../icons.jsx';
import { Price } from './Layout.jsx';

export default function ProductCard({ product }) {
  const { addToCart, inWishlist, toggleWishlist, notify } = useShop();
  const [picker, setPicker] = useState(false);
  const [first, second] = product.images;
  const soldOut = product.variants.every((v) => v.stock <= 0);
  const liked = inWishlist(product.id);

  const add = (v) => {
    addToCart(product, v);
    setPicker(false);
    notify(`Added to bag · Size ${v.size}`, { label: 'View bag', to: '/bag' });
  };

  return (
    <div className="card" onMouseLeave={() => setPicker(false)}>
      <div className="card-media">
        <Link to={`/products/${product.slug}`}>
          {first && <img className="card-img" src={img(first)} alt={product.title} loading="lazy" />}
          {second && <img className="card-img card-img-hover" src={img(second)} alt="" loading="lazy" />}
        </Link>
        <button className={`wish ${liked ? 'on' : ''}`} onClick={() => toggleWishlist(product)} aria-label="Wishlist">
          <HeartIcon filled={liked} width={24} height={24} />
        </button>
        {soldOut && <span className="soldout">SOLD OUT</span>}
        {picker && (
          <div className="size-picker">
            <div className="size-picker-head">
              <span>SELECT SIZE</span>
              <button onClick={() => setPicker(false)} aria-label="Close"><CloseIcon width={18} height={18} /></button>
            </div>
            <div className="size-picker-sizes">
              {product.variants.map((v) => (
                <button key={v.id} disabled={v.stock <= 0} onClick={() => add(v)}>{v.size}</button>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="card-info">
        <Link to={`/products/${product.slug}`} className="card-title">{product.title}</Link>
        <div className="card-row">
          <Price price={product.price} mrp={product.mrp} size="sm" />
          {!soldOut && <button className="plus" onClick={() => setPicker(!picker)} aria-label="Quick add"><PlusIcon width={22} height={22} /></button>}
        </div>
      </div>
    </div>
  );
}

export function ProductGrid({ products, cols = 4 }) {
  return <div className={`grid grid-${cols}`}>{products.map((p) => <ProductCard key={p.id} product={p} />)}</div>;
}

export function CardSkeletons({ n = 8, cols = 4 }) {
  return (
    <div className={`grid grid-${cols}`}>
      {Array.from({ length: n }, (_, i) => <div key={i}><div className="skeleton skel-img" /><div className="skeleton line" /><div className="skeleton line short" /></div>)}
    </div>
  );
}

/** "TRENDING" block with category tabs, used on home, menu and search. */
export function Trending({ title = 'TRENDING', limit = 10 }) {
  const { categories } = useShop();
  const [tab, setTab] = useState('all');
  const [items, setItems] = useState(null);

  useEffect(() => {
    setItems(null);
    api.products({ collection: tab, limit, sort: 'featured' }).then((r) => setItems(r.items)).catch(() => setItems([]));
  }, [tab, limit]);

  return (
    <section className="trending">
      <h2 className="block-title">{title}</h2>
      <div className="tabs">
        <button className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>ALL</button>
        {categories.map((c) => (
          <button key={c.id} className={tab === c.slug ? 'on' : ''} onClick={() => setTab(c.slug)}>{c.name.toUpperCase()}</button>
        ))}
      </div>
      {!items ? <CardSkeletons n={5} cols={5} /> : items.length ? <ProductGrid products={items} cols={5} /> : <p className="muted pad">No products yet.</p>}
    </section>
  );
}
