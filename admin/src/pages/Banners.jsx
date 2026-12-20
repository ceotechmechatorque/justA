import { useEffect, useState } from 'react';
import { api, img } from '../api.js';
import { ImageUploader } from '../components.jsx';

export const PLACEMENTS = {
  hero: { label: 'Home hero slider', help: 'Big rotating slides at the top of the home page. Wide image, about 1600×680. Heading and sub-heading are written over the left side in black — leave them empty if your image already has text.', ratio: '1600/680' },
  menu: { label: 'Menu tiles', help: 'Row of 4 image tiles at the top of the ☰ menu. About 800×320, text baked into the image.', ratio: '5/2' },
  promo: { label: 'Promo cards', help: 'Small cards in the menu and on the home page (gift card, stores, offers…). About 800×300.', ratio: '8/3' },
  search: { label: 'Top searches', help: 'Tiles shown when shoppers open search. Heading = label under the tile. Link = where it goes, e.g. /search?q=linen', ratio: '3/4' },
  login: { label: 'Login page image', help: 'Left half of the login screen (portrait, about 900×1000). The heading is shown over it; its last word is highlighted in orange.', ratio: '9/10' },
};

const empty = (placement, position) => ({ title: '', subtitle: '', image_url: '', link: placement === 'search' ? '/search?q=' : '/collections/all', position, is_active: true, placement });

export default function Banners() {
  const [items, setItems] = useState([]);
  const [tab, setTab] = useState('hero');
  const [edit, setEdit] = useState(null);
  const [error, setError] = useState('');

  const load = () => api.banners().then(setItems).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const list = items.filter((b) => b.placement === tab);
  const meta = PLACEMENTS[tab];

  const save = async (e) => {
    e.preventDefault();
    setError('');
    try { await api.saveBanner(edit); setEdit(null); load(); } catch (err) { setError(err.message); }
  };
  const remove = async (b) => {
    if (!confirm('Delete this image?')) return;
    await api.deleteBanner(b.id); load();
  };

  return (
    <>
      <div className="page-head"><h1>Banners &amp; Images</h1><button className="btn btn-black" onClick={() => setEdit(empty(tab, list.length))}>+ Add to {meta.label}</button></div>
      <div className="tabs">
        {Object.entries(PLACEMENTS).map(([k, v]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); setEdit(null); }}>
            {v.label} ({items.filter((b) => b.placement === k).length})
          </button>
        ))}
      </div>
      <p className="muted mb">{meta.help}</p>
      {error && <div className="alert">{error}</div>}

      {edit && (
        <form className="panel" onSubmit={save}>
          <h3>{edit.id ? 'Edit' : 'New'} · {PLACEMENTS[edit.placement].label}</h3>
          <ImageUploader multiple={false} value={edit.image_url ? [edit.image_url] : []} onChange={(u) => setEdit({ ...edit, image_url: u[0] || '' })} />
          <div className="row3">
            <label>{edit.placement === 'search' ? 'Label' : 'Heading'}<input value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></label>
            {edit.placement === 'hero' && (
              <label>Sub-heading (Enter = new line)<textarea rows={2} value={edit.subtitle} onChange={(e) => setEdit({ ...edit, subtitle: e.target.value })} /></label>
            )}
            <label>Link<input value={edit.link} onChange={(e) => setEdit({ ...edit, link: e.target.value })} placeholder="/collections/shirts" /></label>
          </div>
          <div className="row">
            <label>Show in section
              <select value={edit.placement} onChange={(e) => setEdit({ ...edit, placement: e.target.value })}>
                {Object.entries(PLACEMENTS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </label>
            <label>Order<input type="number" value={edit.position} onChange={(e) => setEdit({ ...edit, position: e.target.value })} /></label>
            <label className="check"><input type="checkbox" checked={edit.is_active} onChange={(e) => setEdit({ ...edit, is_active: e.target.checked })} /> Visible</label>
          </div>
          <div className="row"><button className="btn btn-black">Save</button><button type="button" className="btn btn-outline" onClick={() => setEdit(null)}>Cancel</button></div>
        </form>
      )}

      {list.length === 0 && !edit && <div className="panel empty">Nothing here yet.</div>}
      <div className={`banner-list ${tab === 'search' ? 'banner-grid' : ''}`}>
        {list.map((b) => (
          <div key={b.id} className={`panel banner-item ${b.is_active ? '' : 'inactive'}`}>
            <img src={img(b.image_url)} alt="" style={{ aspectRatio: meta.ratio }} />
            <div className="grow">
              <div className="strong">{b.title || <span className="muted">(no heading)</span>}</div>
              {b.subtitle && <div className="muted small" style={{ whiteSpace: 'pre-line' }}>{b.subtitle}</div>}
              <div className="muted small">→ {b.link} · Order {b.position} · {b.is_active ? 'Visible' : 'Hidden'}</div>
            </div>
            <div className="actions">
              <button className="link" onClick={() => setEdit(b)}>Edit</button>
              <button className="link red" onClick={() => remove(b)}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
