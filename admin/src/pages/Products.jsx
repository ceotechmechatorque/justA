import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, img, rupees, STORE_URL } from '../api.js';

export default function Products() {
  const [items, setItems] = useState(null);
  const [q, setQ] = useState('');
  const [error, setError] = useState('');

  const load = (query = q) => api.products(query).then(setItems).catch((e) => setError(e.message));
  useEffect(() => { const t = setTimeout(() => load(q), 250); return () => clearTimeout(t); }, [q]); // eslint-disable-line

  const toggle = async (p) => {
    await api.setActive(p.id, !p.is_active).catch((e) => alert(e.message));
    load();
  };
  const remove = async (p) => {
    if (!confirm(`Delete "${p.title}"? This cannot be undone.`)) return;
    await api.deleteProduct(p.id).catch((e) => alert(e.message));
    load();
  };

  return (
    <>
      <div className="page-head">
        <h1>Products {items && <span className="muted">({items.length})</span>}</h1>
        <Link to="/products/new" className="btn btn-black">+ Add Product</Link>
      </div>
      <input className="search" placeholder="Search products or categories…" value={q} onChange={(e) => setQ(e.target.value)} />
      {error && <div className="alert">{error}</div>}
      {!items ? <p className="muted">Loading…</p> : items.length === 0 ? (
        <div className="panel empty">No products yet. <Link to="/products/new" className="link">Add your first product</Link></div>
      ) : (
        <div className="panel no-pad">
          <table className="table">
            <thead><tr><th></th><th>Product</th><th>Category</th><th>Price</th><th>Stock by size</th><th>Live</th><th></th></tr></thead>
            <tbody>
              {items.map((p) => (
                <tr key={p.id}>
                  <td><div className="mini-img">{p.image_url && <img src={img(p.image_url)} alt="" />}</div></td>
                  <td>
                    <Link to={`/products/${p.id}`} className="strong">{p.title}</Link>
                    <div className="tags">
                      {p.is_new && <span className="tag">New</span>}
                      {p.is_bestseller && <span className="tag">Bestseller</span>}
                    </div>
                  </td>
                  <td>{p.category_name || <span className="muted">—</span>}</td>
                  <td>{rupees(p.price)}{p.mrp > p.price && <div className="muted small"><s>{rupees(p.mrp)}</s></div>}</td>
                  <td>
                    <b className={p.total_stock === 0 ? 'red' : ''}>{p.total_stock} units</b>
                    <div className="muted small">{p.stock_summary || 'No sizes'}</div>
                  </td>
                  <td><label className="switch"><input type="checkbox" checked={p.is_active} onChange={() => toggle(p)} /><span /></label></td>
                  <td className="actions">
                    <Link to={`/products/${p.id}`} className="link">Edit</Link>
                    <a href={`${STORE_URL}/products/${p.slug}`} target="_blank" rel="noreferrer" className="link">View</a>
                    <button className="link red" onClick={() => remove(p)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
