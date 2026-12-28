// Account → My Designs: saved T-shirt designs. Open/edit, duplicate, delete, add to bag or order now.
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, img, rupees } from '../api.js';
import { useShop } from '../store.jsx';
import { SubPage } from '../pages/Account.jsx';
import { SURFACE_LABELS } from '../../../shared/design.js';
import { CloseIcon } from '../icons.jsx';

const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export default function MyDesigns() {
  const [designs, setDesigns] = useState(null);
  const [products, setProducts] = useState([]);
  const [buying, setBuying] = useState(null); // { design, buyNow }
  const [error, setError] = useState('');
  const { notify } = useShop();
  const load = () => api.designs().then(setDesigns).catch((e) => setError(e.message));
  useEffect(() => { load(); api.customProducts().then(setProducts).catch(() => {}); }, []);
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const duplicate = async (d) => {
    try { await api.duplicateDesign(d.id); notify('Design duplicated'); load(); } catch (e) { setError(e.message); }
  };
  const remove = async (d) => {
    const ordered = d.order_count > 0 ? '\n\nYour existing orders are not affected.' : '';
    if (!confirm(`Delete “${d.name}”? This cannot be undone.${ordered}`)) return;
    try { await api.deleteDesign(d.id); setDesigns((list) => list.filter((x) => x.id !== d.id)); notify('Design deleted'); } catch (e) { setError(e.message); }
  };

  return (
    <SubPage title="MY DESIGNS">
      <div className="row-between mb">
        <p className="muted">Your saved T-shirt designs. Edit them any time; orders you have placed never change.</p>
        <Link to="/customize" className="btn btn-black">+ NEW DESIGN</Link>
      </div>
      {error && <div className="error-box">{error}</div>}
      {!designs ? <div className="design-grid">{[0, 1, 2].map((i) => <div key={i} className="design-card skeleton" style={{ height: 380 }} />)}</div>
        : designs.length === 0 ? (
          <div className="empty-state small">
            <h2>NO DESIGNS YET</h2>
            <p>Create your own T-shirt in our 3D studio. Saved designs will show up here.</p>
            <div className="empty-actions single"><Link to="/customize" className="btn btn-black">START DESIGNING</Link></div>
          </div>
        ) : (
          <div className="design-grid">
            {designs.map((d) => {
              const product = byId.get(d.product_id);
              const editUrl = `/customize/${d.product_slug || product?.slug || ''}?design=${d.id}`;
              const available = !!product;
              return (
                <div key={d.id} className="design-card">
                  <Link to={editUrl} className="design-img">
                    {d.preview_url ? <img src={img(d.preview_url)} alt={d.name} /> : <span className="muted">No preview</span>}
                    {d.back_preview_url && <img className="design-back" src={img(d.back_preview_url)} alt="" />}
                    <span className={`design-status s-${d.status.split(' ')[0].toLowerCase()}`}>{d.status}{d.order_count > 1 ? ` ×${d.order_count}` : ''}</span>
                  </Link>
                  <div className="design-body">
                    <div className="row-between"><b className="design-name">{d.name}</b><b>{rupees((d.base_price || 0) + d.customization_price)}</b></div>
                    <div className="muted small"><span className="swatch-dot" style={{ background: d.color_hex }} /> {d.color_name} · {(d.product_title || 'T-shirt').replace(/^Custom /, '')}</div>
                    <div className="muted small">{d.surfaces.length ? `Print: ${d.surfaces.map((s) => SURFACE_LABELS[s]).join(', ')}` : 'No print yet'}</div>
                    <div className="muted small">Updated {fmtDate(d.updated_at)} · Created {fmtDate(d.created_at)}</div>
                    <div className="design-actions">
                      <button className="btn btn-black" disabled={!available || !d.surfaces.length} onClick={() => setBuying({ design: d, buyNow: false })}>ADD TO BAG</button>
                      <button className="btn btn-outline" disabled={!available || !d.surfaces.length} onClick={() => setBuying({ design: d, buyNow: true })}>ORDER NOW</button>
                    </div>
                    <div className="design-links">
                      <Link to={editUrl} className="underline">{available ? 'EDIT' : 'VIEW'}</Link>
                      <button className="underline" onClick={() => duplicate(d)}>DUPLICATE</button>
                      <button className="underline red" onClick={() => remove(d)}>DELETE</button>
                    </div>
                    {!available && <div className="small orange">This T-shirt is no longer available.</div>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      {buying && <SizeDialog {...buying} product={byId.get(buying.design.product_id)} onClose={() => setBuying(null)} />}
    </SubPage>
  );
}

/** Pick a size, then add the saved design to the bag (or go straight to checkout). */
export function SizeDialog({ design, product, buyNow, onClose }) {
  const { addCustomToCart, notify } = useShop();
  const navigate = useNavigate();
  const [size, setSize] = useState(product?.variants.find((v) => v.size === design.size && v.stock > 0)?.size || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!product) return null;
  const total = product.price + design.customization_price;

  const go = async () => {
    if (!size) { setError('Please select a size'); return; }
    setBusy(true); setError('');
    try {
      const line = await api.snapshotDesign(design.id, size);
      addCustomToCart(line);
      onClose();
      if (buyNow) navigate('/checkout');
      else notify('Added to bag', { label: 'VIEW BAG', to: '/bag' });
    } catch (e) { setError(e.message); setBusy(false); }
  };

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="row-between"><h3>SELECT SIZE</h3><button className="icon-btn sm" onClick={onClose} aria-label="Close"><CloseIcon width={20} height={20} /></button></div>
        <div className="modal-design">
          {design.preview_url && <img src={img(design.preview_url)} alt="" />}
          <div>
            <b>{design.name}</b>
            <div className="muted small">{design.color_name} · {product.title.replace(/^Custom /, '')}</div>
            <div className="small">Tee {rupees(product.price)} + print {rupees(design.customization_price)}</div>
            <div className="modal-total">{rupees(total)}</div>
          </div>
        </div>
        <div className="sizes">
          {product.variants.map((v) => (
            <button key={v.id} className={`size ${size === v.size ? 'on' : ''} ${v.stock < 1 ? 'oos' : ''}`} disabled={v.stock < 1} onClick={() => setSize(v.size)}>{v.size}</button>
          ))}
        </div>
        {error && <div className="error-box">{error}</div>}
        <button className="btn btn-black btn-block" disabled={busy} onClick={go}>{busy ? 'PLEASE WAIT…' : buyNow ? `ORDER NOW · ${rupees(total)}` : `ADD TO BAG · ${rupees(total)}`}</button>
      </div>
    </div>
  );
}
