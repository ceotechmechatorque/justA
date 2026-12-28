import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, STORE_URL } from '../api.js';
import { ImageUploader } from '../components.jsx';

const SIZE_PRESETS = {
  'Tops (S–XXL)': ['S', 'M', 'L', 'XL', 'XXL'],
  'Tops (XS–3XL)': ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'],
  'Bottoms (28–36)': ['28', '30', '32', '34', '36'],
  'Free Size': ['FREE'],
};

const EMPTY = {
  title: '', slug: '', description: '', category_id: '', price: '', mrp: '', color: '', fabric: '', fit: '',
  is_active: true, is_new: true, is_bestseller: false, images: [], variants: [],
  is_customizable: false, custom_config: { colors: [], fit: 'regular' },
};

// Colours offered in the 3D studio when a product is customizable (the admin can edit the list).
const DEFAULT_TEE_COLORS = [
  { name: 'White', hex: '#f5f5f2' }, { name: 'Black', hex: '#1b1b1d' }, { name: 'Heather Grey', hex: '#b9babd' }, { name: 'Navy', hex: '#1f2a44' },
  { name: 'Olive', hex: '#5b5f3f' }, { name: 'Maroon', hex: '#5e1f2a' }, { name: 'Sand', hex: '#d8c7a6' }, { name: 'Sky Blue', hex: '#9cc3e0' },
];

export default function ProductForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [p, setP] = useState(id ? null : EMPTY);
  const [categories, setCategories] = useState([]);
  const [newSize, setNewSize] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api.categories().then(setCategories).catch(() => {});
    if (id) api.product(id).then((d) => setP({ ...d, mrp: d.mrp ?? '', category_id: d.category_id ?? '', custom_config: { fit: 'regular', ...(d.custom_config || {}), colors: d.custom_config?.colors?.length ? d.custom_config.colors : (d.is_customizable ? DEFAULT_TEE_COLORS : []) } })).catch((e) => setError(e.message));
  }, [id]);

  if (!p) return error ? <div className="alert">{error}</div> : <p className="muted">Loading…</p>;

  const set = (k) => (e) => setP({ ...p, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const setVariant = (i, k, v) => setP({ ...p, variants: p.variants.map((x, j) => (j === i ? { ...x, [k]: v } : x)) });
  const addSizes = (sizes) => {
    const have = new Set(p.variants.map((v) => v.size.toUpperCase()));
    const add = sizes.map((s) => s.trim().toUpperCase()).filter((s) => s && !have.has(s)).map((size) => ({ size, stock: 10, sku: '' }));
    setP({ ...p, variants: [...p.variants, ...add] });
  };
  const off = p.mrp && p.price && Number(p.mrp) > Number(p.price) ? Math.round((1 - p.price / p.mrp) * 100) : 0;
  const total = p.variants.reduce((s, v) => s + (parseInt(v.stock) || 0), 0);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true); setError(''); setSaved(false);
    try {
      const res = await api.saveProduct({ ...p, id: id ? Number(id) : undefined });
      if (!id) navigate(`/products/${res.id}`, { replace: true });
      else { setP({ ...p, slug: res.slug }); setSaved(true); }
    } catch (err) { setError(err.message); }
    setSaving(false);
  };

  return (
    <form onSubmit={save}>
      <div className="page-head">
        <h1><Link to="/products" className="muted">Products</Link> / {id ? 'Edit product' : 'New product'}</h1>
        <div className="row">
          {saved && <span className="green">✓ Saved</span>}
          <button className="btn btn-black" disabled={saving}>{saving ? 'Saving…' : 'Save Product'}</button>
        </div>
      </div>
      {error && <div className="alert">{error}</div>}

      <div className="form-grid">
        <div className="col">
          <div className="panel">
            <h3>Basic details</h3>
            <label>Title *<input value={p.title} onChange={set('title')} placeholder="e.g. Oversized Cotton Tee - Black" required /></label>
            <label>Description<textarea rows={5} value={p.description} onChange={set('description')} placeholder="Describe the product, fabric feel, styling tips…" /></label>
            <div className="row3">
              <label>Color<input value={p.color} onChange={set('color')} placeholder="Black" /></label>
              <label>Fabric<input value={p.fabric} onChange={set('fabric')} placeholder="100% Cotton" /></label>
              <label>Fit<input value={p.fit} onChange={set('fit')} placeholder="Oversized Fit" /></label>
            </div>
          </div>

          <div className="panel">
            <h3>Photos</h3>
            <p className="muted small">The first photo is the main image; the second one shows when a shopper hovers over the product. Portrait 3:4 photos (e.g. 1200×1600) look best.</p>
            <ImageUploader value={p.images} onChange={(images) => setP({ ...p, images })} />
          </div>

          <div className="panel">
            <div className="panel-head"><h3>Sizes &amp; stock</h3><span className="muted">Total: <b>{total}</b> units</span></div>
            <div className="presets">
              {Object.entries(SIZE_PRESETS).map(([name, sizes]) => (
                <button type="button" key={name} className="chip" onClick={() => addSizes(sizes)}>+ {name}</button>
              ))}
            </div>
            {p.variants.length > 0 && (
              <table className="table compact">
                <thead><tr><th>Size</th><th>Quantity in stock</th><th>SKU (optional)</th><th></th></tr></thead>
                <tbody>
                  {p.variants.map((v, i) => (
                    <tr key={i}>
                      <td><input className="size-input" value={v.size} onChange={(e) => setVariant(i, 'size', e.target.value.toUpperCase())} /></td>
                      <td><input type="number" min="0" value={v.stock} onChange={(e) => setVariant(i, 'stock', e.target.value)} /></td>
                      <td><input value={v.sku || ''} onChange={(e) => setVariant(i, 'sku', e.target.value)} /></td>
                      <td><button type="button" className="link red" onClick={() => setP({ ...p, variants: p.variants.filter((_, j) => j !== i) })}>Remove</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <div className="row">
              <input placeholder="Custom size (e.g. 38)" value={newSize} onChange={(e) => setNewSize(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSizes([newSize]); setNewSize(''); } }} />
              <button type="button" className="btn btn-outline" onClick={() => { addSizes([newSize]); setNewSize(''); }}>Add size</button>
            </div>
          </div>
        </div>

        <div className="col">
          <div className="panel">
            <h3>Status</h3>
            <label className="check"><input type="checkbox" checked={p.is_active} onChange={set('is_active')} /> Live on store</label>
            <label className="check"><input type="checkbox" checked={p.is_new} onChange={set('is_new')} /> Show in “New Arrivals”</label>
            <label className="check"><input type="checkbox" checked={p.is_bestseller} onChange={set('is_bestseller')} /> Show in “Bestsellers”</label>
          </div>
          <div className="panel">
            <h3>3D T-shirt studio</h3>
            <label className="check"><input type="checkbox" checked={!!p.is_customizable} onChange={(e) => setP({
              ...p, is_customizable: e.target.checked,
              custom_config: { ...p.custom_config, colors: p.custom_config?.colors?.length ? p.custom_config.colors : DEFAULT_TEE_COLORS },
            })} /> Customers can customize this T-shirt</label>
            {p.is_customizable && (
              <>
                <p className="muted small">It appears under “Customize Your T-Shirt”. Stock is taken from the sizes below (blank tees), whatever colour is chosen.</p>
                <label>3D shape
                  <select value={p.custom_config.fit} onChange={(e) => setP({ ...p, custom_config: { ...p.custom_config, fit: e.target.value } })}>
                    <option value="regular">Regular fit</option>
                    <option value="oversized">Oversized fit</option>
                  </select>
                </label>
                <div className="label-text">Colours offered</div>
                <div className="color-list">
                  {p.custom_config.colors.map((c, i) => (
                    <div key={i} className="color-row">
                      <input type="color" value={c.hex} onChange={(e) => setP({ ...p, custom_config: { ...p.custom_config, colors: p.custom_config.colors.map((x, j) => (j === i ? { ...x, hex: e.target.value } : x)) } })} />
                      <input value={c.name} onChange={(e) => setP({ ...p, custom_config: { ...p.custom_config, colors: p.custom_config.colors.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) } })} />
                      <button type="button" className="link red" onClick={() => setP({ ...p, custom_config: { ...p.custom_config, colors: p.custom_config.colors.filter((_, j) => j !== i) } })}>✕</button>
                    </div>
                  ))}
                </div>
                <div className="row">
                  <button type="button" className="btn btn-outline" onClick={() => setP({ ...p, custom_config: { ...p.custom_config, colors: [...p.custom_config.colors, { name: 'New colour', hex: '#888888' }] } })}>+ Add colour</button>
                  {id && <a className="link small" href={`${STORE_URL}/customize/${p.slug}`} target="_blank" rel="noreferrer">Open in the studio ↗</a>}
                </div>
              </>
            )}
          </div>
          <div className="panel">
            <h3>Pricing</h3>
            <label>Selling price (₹) *<input type="number" min="0" step="1" value={p.price} onChange={set('price')} required /></label>
            <label>MRP (₹)<input type="number" min="0" step="1" value={p.mrp} onChange={set('mrp')} placeholder="Shown with a strike-through" /></label>
            {off > 0 && <div className="green small">Shoppers will see {off}% OFF</div>}
          </div>
          <div className="panel">
            <h3>Organization</h3>
            <label>Category
              <select value={p.category_id} onChange={set('category_id')}>
                <option value="">— None —</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <label>URL slug<input value={p.slug} onChange={set('slug')} placeholder="auto-generated from title" /></label>
          </div>
        </div>
      </div>
    </form>
  );
}
