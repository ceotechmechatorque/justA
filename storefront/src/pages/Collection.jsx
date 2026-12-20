import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useShop } from '../store.jsx';
import { api } from '../api.js';
import { ProductGrid, CardSkeletons } from '../components/ProductCard.jsx';
import { CloseIcon, FilterIcon } from '../icons.jsx';

const SORTS = [
  ['featured', 'Featured'],
  ['new', 'New Arrivals'],
  ['price_asc', 'Price: Low to High'],
  ['price_desc', 'Price: High to Low'],
  ['discount', 'Better Discount'],
];
const PRICES = [['', '', 'All prices'], ['', '999', 'Under ₹999'], ['1000', '1999', '₹1,000 – ₹1,999'], ['2000', '2999', '₹2,000 – ₹2,999'], ['3000', '', '₹3,000 & above']];
const SPECIAL = { all: 'All Products', 'new-arrivals': 'New Arrivals', bestsellers: 'Bestsellers', sale: 'Sale' };
const PAGE = 24;

export default function Collection({ search = false }) {
  const { slug = 'all' } = useParams();
  const { categories } = useShop();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [extra, setExtra] = useState([]);
  const [loadingMore, setLoadingMore] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);

  const q = params.get('q') || '';
  const sort = params.get('sort') || 'featured';
  const sizes = params.get('sizes') || '';
  const min = params.get('min') || '';
  const max = params.get('max') || '';
  const selectedSizes = sizes ? sizes.split(',') : [];

  const query = { collection: search ? 'all' : slug, q: search ? q : undefined, sort, sizes, min, max, limit: PAGE };

  useEffect(() => {
    setData(null); setExtra([]);
    api.products(query).then(setData).catch(() => setData({ items: [], total: 0, sizes: [] }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, q, sort, sizes, min, max, search]);

  const setParam = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };
  const toggleSize = (s) => {
    const set = new Set(selectedSizes);
    set.has(s) ? set.delete(s) : set.add(s);
    setParam({ sizes: [...set].join(',') });
  };
  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const r = await api.products({ ...query, offset: data.items.length + extra.length });
      setExtra((e) => [...e, ...r.items]);
    } finally { setLoadingMore(false); }
  };

  const category = categories.find((c) => c.slug === slug);
  const title = search ? `Search: "${q}"` : SPECIAL[slug] || category?.name || slug.replace(/-/g, ' ');
  const items = data ? [...data.items, ...extra] : [];
  const activeFilters = selectedSizes.length + (min || max ? 1 : 0);

  const filters = (
    <div className="filters">
      <div className="filter-group">
        <h4>Size</h4>
        <div className="size-chips">
          {(data?.sizes || []).map((s) => (
            <button key={s} className={`size-chip ${selectedSizes.includes(s) ? 'on' : ''}`} onClick={() => toggleSize(s)}>{s}</button>
          ))}
        </div>
      </div>
      <div className="filter-group">
        <h4>Price</h4>
        {PRICES.map(([lo, hi, label]) => (
          <label key={label} className="radio">
            <input type="radio" name="price" checked={min === lo && max === hi} onChange={() => setParam({ min: lo, max: hi })} />
            <span>{label}</span>
          </label>
        ))}
      </div>
      {activeFilters > 0 && <button className="link-btn" onClick={() => setParam({ sizes: '', min: '', max: '' })}>Clear all filters</button>}
    </div>
  );

  return (
    <div className="page wide">
      <div className="crumbs"><Link to="/">Home</Link> / <span>{title}</span></div>
      <div className="collection-head">
        <h1 className="page-title">{title}</h1>
        {data && <span className="muted">{data.total} products</span>}
      </div>

      <div className="toolbar">
        <button className="toolbar-btn" onClick={() => setFilterOpen(true)}>
          <FilterIcon width={18} /> Filter{activeFilters > 0 && ` (${activeFilters})`}
        </button>
        <label className="sort">
          <span>Sort by:</span>
          <select value={sort} onChange={(e) => setParam({ sort: e.target.value === 'featured' ? '' : e.target.value })}>
            {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      </div>

      <div className="collection-body">
        <aside className="filters-side only-desktop">{filters}</aside>
        <div className="collection-main">
          {!data ? <CardSkeletons /> : items.length === 0 ? (
            <div className="empty">
              <p>No products found.</p>
              <Link to="/collections/all" className="btn btn-black">BROWSE ALL PRODUCTS</Link>
            </div>
          ) : (
            <>
              <ProductGrid products={items} />
              {items.length < data.total && (
                <div className="center">
                  <p className="muted small">Showing {items.length} of {data.total}</p>
                  <button className="btn btn-outline" onClick={loadMore} disabled={loadingMore}>{loadingMore ? 'LOADING…' : 'LOAD MORE'}</button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <div className={`overlay ${filterOpen ? 'show' : ''}`} onClick={() => setFilterOpen(false)} />
      <aside className={`drawer drawer-left ${filterOpen ? 'open' : ''}`}>
        <div className="drawer-head">
          <h3 className="drawer-title">Filters</h3>
          <button className="icon-btn" onClick={() => setFilterOpen(false)} aria-label="Close"><CloseIcon /></button>
        </div>
        <div className="drawer-body">{filters}</div>
        <div className="drawer-foot">
          <button className="btn btn-black btn-block" onClick={() => setFilterOpen(false)}>
            Show {data?.total ?? ''} results
          </button>
        </div>
      </aside>
    </div>
  );
}
