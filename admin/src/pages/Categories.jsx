import { useEffect, useState } from 'react';
import { api, img } from '../api.js';
import { ImageUploader } from '../components.jsx';

const EMPTY = { name: '', slug: '', image_url: '', sort_order: 0, badge: '' };

export default function Categories() {
  const [items, setItems] = useState([]);
  const [edit, setEdit] = useState(null);
  const [error, setError] = useState('');

  const load = () => api.categories().then(setItems).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    setError('');
    try { await api.saveCategory(edit); setEdit(null); load(); } catch (err) { setError(err.message); }
  };
  const remove = async (c) => {
    if (!confirm(`Delete category "${c.name}"? Its ${c.product_count} products will become uncategorised.`)) return;
    await api.deleteCategory(c.id); load();
  };

  return (
    <>
      <div className="page-head"><h1>Categories</h1><button className="btn btn-black" onClick={() => setEdit({ ...EMPTY, sort_order: items.length })}>+ Add Category</button></div>
      {error && <div className="alert">{error}</div>}
      {edit && (
        <form className="panel" onSubmit={save}>
          <h3>{edit.id ? 'Edit category' : 'New category'}</h3>
          <div className="row3">
            <label>Name *<input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} required autoFocus /></label>
            <label>URL slug<input value={edit.slug} onChange={(e) => setEdit({ ...edit, slug: e.target.value })} placeholder="auto" /></label>
            <label>Display order<input type="number" value={edit.sort_order} onChange={(e) => setEdit({ ...edit, sort_order: e.target.value })} /></label>
          </div>
          <label>Menu badge (optional red tag next to the name, e.g. NEW, FLAT 50% OFF, 3XL - 6XL)<input value={edit.badge || ''} onChange={(e) => setEdit({ ...edit, badge: e.target.value.toUpperCase() })} /></label>
          <label>Image (shown in “Shop by Category”)</label>
          <ImageUploader multiple={false} value={edit.image_url ? [edit.image_url] : []} onChange={(u) => setEdit({ ...edit, image_url: u[0] || '' })} />
          <div className="row"><button className="btn btn-black">Save</button><button type="button" className="btn btn-outline" onClick={() => setEdit(null)}>Cancel</button></div>
        </form>
      )}
      <div className="panel no-pad">
        <table className="table">
          <thead><tr><th></th><th>Name</th><th>Badge</th><th>URL</th><th>Products</th><th>Order</th><th></th></tr></thead>
          <tbody>
            {items.map((c) => (
              <tr key={c.id}>
                <td><div className="mini-img">{c.image_url && <img src={img(c.image_url)} alt="" />}</div></td>
                <td className="strong">{c.name}</td>
                <td>{c.badge ? <span className="menu-badge">{c.badge}</span> : <span className="muted">—</span>}</td>
                <td className="muted">/collections/{c.slug}</td>
                <td>{c.product_count}</td>
                <td>{c.sort_order}</td>
                <td className="actions">
                  <button className="link" onClick={() => setEdit({ ...c, image_url: c.image_url || '', badge: c.badge || '' })}>Edit</button>
                  <button className="link red" onClick={() => remove(c)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
