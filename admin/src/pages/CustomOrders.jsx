// Custom T-Shirt Orders: production queue, design inspection and DTF print-file downloads.
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  api, img, rupees, dateTime, adminBlob, downloadAdminFile, PRODUCTION_STATUSES, PRODUCTION_LABELS, SURFACE_LABELS,
} from '../api.js';
import { StatusPill } from '../components.jsx';

export function ProductionPill({ status }) {
  return <span className={`pill prod-${status.toLowerCase()}`}>{PRODUCTION_LABELS[status] || status}</span>;
}

export function CustomOrders() {
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { setData(null); api.customOrders(status).then(setData).catch((e) => setError(e.message)); }, [status]);

  return (
    <>
      <div className="page-head"><h1>Custom T-Shirt Orders</h1><Link to="/print-settings" className="btn btn-outline">Print settings</Link></div>
      <div className="tabs">
        <button className={status === '' ? 'on' : ''} onClick={() => setStatus('')}>All</button>
        {PRODUCTION_STATUSES.map((s) => (
          <button key={s} className={status === s ? 'on' : ''} onClick={() => setStatus(s)}>
            {PRODUCTION_LABELS[s]}{data?.counts?.[s] ? <span className="tab-count">{data.counts[s]}</span> : null}
          </button>
        ))}
      </div>
      {error && <div className="alert">{error}</div>}
      {!data ? <p className="muted">Loading…</p> : data.items.length === 0 ? <div className="panel empty">No customized orders here yet.</div> : (
        <div className="panel no-pad">
          <table className="table">
            <thead><tr><th>Design</th><th>Order</th><th>Date</th><th>Customer</th><th>Tees</th><th>Total</th><th>Production</th><th>Order status</th></tr></thead>
            <tbody>
              {data.items.map((o) => (
                <tr key={o.id}>
                  <td>
                    <div className="design-thumbs">
                      {(o.designs || []).slice(0, 3).map((d, i) => <div key={i} className="mini-sq">{d.preview && <img src={img(d.preview)} alt="" />}</div>)}
                    </div>
                  </td>
                  <td><Link to={`/custom-orders/${o.id}`} className="link strong">{o.order_number}</Link></td>
                  <td className="muted">{dateTime(o.created_at)}</td>
                  <td>{o.customer_name}<div className="muted small">{o.city}</div></td>
                  <td>{o.custom_units}<div className="muted small">{(o.designs || []).map((d) => `${d.size}/${d.color}`).join(', ')}</div></td>
                  <td>{rupees(o.total)}</td>
                  <td><ProductionPill status={o.production_status} /></td>
                  <td><StatusPill status={o.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/** <img> for admin-only images (sent with the login token). */
function AuthImage({ path, alt = '', className }) {
  const [src, setSrc] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let url; let alive = true;
    setSrc(null); setFailed(false);
    adminBlob(path).then(({ blob }) => { if (!alive) return; url = URL.createObjectURL(blob); setSrc(url); }).catch(() => alive && setFailed(true));
    return () => { alive = false; if (url) URL.revokeObjectURL(url); };
  }, [path]);
  if (failed) return <div className={`${className} muted small`}>Preview unavailable</div>;
  return src ? <img src={src} alt={alt} className={className} /> : <div className={`${className} loading-box`}>Rendering…</div>;
}

export function CustomOrderDetail() {
  const { id } = useParams();
  const [o, setO] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const [sheet, setSheet] = useState(null); // item id
  const load = () => api.customOrder(id).then(setO).catch((e) => setError(e.message));
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const download = async (key, path, name) => {
    setBusy(key); setError('');
    try { await downloadAdminFile(path, name); } catch (e) { setError(e.message); }
    setBusy('');
  };
  const setProduction = async (status) => {
    setBusy('status'); setError('');
    try { await api.setProduction(id, status, note); setNote(''); await load(); } catch (e) { setError(e.message); }
    setBusy('');
  };

  if (!o) return error ? <div className="alert">{error}</div> : <p className="muted">Loading…</p>;
  const ps = o.print_settings;
  const current = PRODUCTION_STATUSES.indexOf(o.production_status);
  const next = PRODUCTION_STATUSES[current + 1];
  const cancelled = o.status === 'CANCELLED';

  return (
    <>
      <div className="page-head">
        <h1><Link to="/custom-orders" className="muted">Custom orders</Link> / {o.order_number} <ProductionPill status={o.production_status} /> <StatusPill status={o.status} /></h1>
        <button className="btn btn-black" disabled={busy === 'zip'} onClick={() => download('zip', `/custom-orders/${o.id}/print.zip`, 'print-files.zip')}>
          {busy === 'zip' ? 'Preparing ZIP…' : '⬇ Download all print files (ZIP)'}
        </button>
      </div>
      {error && <div className="alert">{error}</div>}

      <div className="form-grid">
        <div className="col">
          {o.items.filter((i) => i.custom).map((item) => (
            <div key={item.id} className="panel custom-item">
              <div className="panel-head">
                <h3>Item {item.line}: “{item.design_name}”</h3>
                <div className="row">
                  <button className="btn btn-outline" onClick={() => setSheet(item.id)}>Production preview</button>
                  <button className="btn btn-outline" disabled={busy === `zip-${item.id}`}
                    onClick={() => download(`zip-${item.id}`, `/custom-orders/${o.id}/print.zip?item=${item.id}`, 'item.zip')}>
                    {busy === `zip-${item.id}` ? 'Preparing…' : '⬇ Item ZIP'}
                  </button>
                </div>
              </div>
              <div className="ci-top">
                <div className="ci-mockups">
                  {item.preview_url && <figure><img src={img(item.preview_url)} alt="Front" /><figcaption>Front (customer approved)</figcaption></figure>}
                  {item.back_preview_url && <figure><img src={img(item.back_preview_url)} alt="Back" /><figcaption>Back</figcaption></figure>}
                  {!item.preview_url && !item.back_preview_url && <div className="no-mockup muted small">No 3D preview was saved with this design — see the print artwork below.</div>}
                </div>
                <dl className="ci-facts">
                  <dt>Garment</dt><dd>{item.product_title}</dd>
                  <dt>Colour</dt><dd><span className="swatch" style={{ background: item.color_hex }} /> {item.color_name} <span className="muted">{item.color_hex}</span></dd>
                  <dt>Size</dt><dd><b>{item.size}</b></dd>
                  <dt>Quantity</dt><dd><b>{item.quantity}</b></dd>
                  <dt>Price</dt><dd>{rupees(item.price)} each <span className="muted">(incl. {rupees(item.customization_price)} printing)</span></dd>
                  <dt>Print surfaces</dt><dd>{item.surfaces.map((s) => s.label).join(', ')}</dd>
                  <dt>Design ref.</dt><dd className="muted small">snapshot #{item.snapshot_id} · {item.snapshot_uuid.slice(0, 8)}</dd>
                </dl>
              </div>

              {item.surfaces.map((s) => (
                <div key={s.surface} className="surface-block">
                  <div className="surface-head">
                    <h4>{s.label.toUpperCase()}</h4>
                    <div className="row small-gap">
                      {['png', 'tiff', 'pdf', 'svg'].map((f) => (
                        <button key={f} className={`btn ${ps.formats.includes(f) ? 'btn-black' : 'btn-outline'} btn-xs`} disabled={busy === `${item.id}-${s.surface}-${f}`}
                          onClick={() => download(`${item.id}-${s.surface}-${f}`, `/print/${item.snapshot_id}/${s.surface}?format=${f}&line=${item.line}`, `${s.surface}.${f}`)}>
                          {busy === `${item.id}-${s.surface}-${f}` ? '…' : `⬇ ${f.toUpperCase()}`}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="surface-body">
                    <div className={`art-box${isDarkHex(item.color_hex) ? ' dark' : ''}`} title="Checkerboard = transparent (no ink)"><AuthImage path={`/print/${item.snapshot_id}/${s.surface}/preview`} alt={`${s.label} artwork`} className="art-img" /></div>
                    <div className="surface-info">
                      <div><span className="muted">Print file</span><b>{s.file_mm.w.toFixed(1)} × {s.file_mm.h.toFixed(1)} mm</b></div>
                      <div><span className="muted">Pixels</span><b>{s.file_px.w} × {s.file_px.h} px @ {ps.dpi} DPI</b></div>
                      <div><span className="muted">Artwork size</span><b>{s.artwork_mm.w.toFixed(1)} × {s.artwork_mm.h.toFixed(1)} mm</b></div>
                      <div><span className="muted">Placement</span><b>{s.free_placement
                        ? <>{s.artwork_mm.x.toFixed(1)} mm across, {s.artwork_mm.y.toFixed(1)} mm down — measured {s.placement_ref}</>
                        : <>{s.artwork_mm.x.toFixed(1)} mm from left, {s.artwork_mm.y.toFixed(1)} mm from top {s.placement_ref}</>}</b></div>
                      {s.too_wide_for_film && <div className="alert small">This file is wider than your {ps.film_width_mm} mm film.</div>}
                    </div>
                  </div>
                  <table className="table compact el-table">
                    <thead><tr><th>#</th><th>Element</th><th>Details</th><th>Centre (x, y)</th><th>Size (w × h)</th><th>Rotation</th></tr></thead>
                    <tbody>
                      {s.elements.map((e, k) => (
                        <tr key={e.id}>
                          <td>{k + 1}</td>
                          <td>{e.type === 'text' ? 'Text' : e.source === 'sticker' ? 'Sticker' : 'Uploaded artwork'}</td>
                          <td>
                            {e.type === 'text' ? (
                              <>
                                <b className="pre">{e.text}</b>
                                <div className="muted small">{e.font}{e.bold ? ' Bold' : ''}{e.italic ? ' Italic' : ''} · {Number(e.font_size_mm).toFixed(1)} mm · <span className="swatch" style={{ background: e.color }} /> {e.color} · align {e.align}{e.outline ? ` · outline ${e.outline}` : ''}</div>
                              </>
                            ) : (
                              <div className="row">
                                <div className={`mini-sq checker${isDarkHex(item.color_hex) ? ' dark' : ''}`}><img src={img(e.src)} alt="" /></div>
                                <span className="muted small">{e.sticker ? `Sticker “${e.sticker}” (vector)` : e.effective_dpi ? <>Prints at <b className={e.effective_dpi < 150 ? 'red' : ''}>{e.effective_dpi} DPI</b></> : 'Vector (SVG)'}{e.flip ? ' · flipped' : ''}{e.opacity < 1 ? ` · ${Math.round(e.opacity * 100)}% opacity` : ''}</span>
                              </div>
                            )}
                          </td>
                          <td>{e.x_mm.toFixed(1)}, {e.y_mm.toFixed(1)} mm</td>
                          <td>{e.width_mm.toFixed(1)} × {e.height_mm.toFixed(1)} mm</td>
                          <td>{Number(e.rotation).toFixed(1)}°</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          ))}

          {o.items.some((i) => !i.custom) && (
            <div className="panel no-pad">
              <div className="pad"><h3>Other items in this order</h3></div>
              <table className="table">
                <tbody>
                  {o.items.filter((i) => !i.custom).map((i) => (
                    <tr key={i.id}><td><div className="mini-img">{i.image_url && <img src={img(i.image_url)} alt="" />}</div></td><td>{i.title}</td><td>Size {i.size}</td><td>× {i.quantity}</td><td>{rupees(i.price * i.quantity)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="col">
          <div className="panel">
            <h3>Production status</h3>
            {cancelled ? <p className="red">This order was cancelled.</p> : (
              <>
                <select value={o.production_status} disabled={busy === 'status'} onChange={(e) => setProduction(e.target.value)}>
                  {PRODUCTION_STATUSES.map((s) => <option key={s} value={s}>{PRODUCTION_LABELS[s]}</option>)}
                </select>
                <label>Note (optional)<input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. printed on roll 12" /></label>
                {next && <button className="btn btn-black" disabled={busy === 'status'} onClick={() => setProduction(next)}>Mark as {PRODUCTION_LABELS[next]} →</button>}
                <p className="muted small">Customers see this in their order history. Dispatched also marks the order Shipped; Completed marks it Delivered.</p>
              </>
            )}
            <ol className="timeline">
              {o.events.map((e, i) => (
                <li key={i}><b>{PRODUCTION_LABELS[e.status]}</b><span className="muted small">{dateTime(e.created_at)}{e.note ? ` · ${e.note}` : ''}</span></li>
              ))}
            </ol>
          </div>
          <div className="panel">
            <h3>Customer</h3>
            <p className="strong">{o.customer_name}</p>
            <p><a className="link" href={`mailto:${o.email}`}>{o.email}</a></p>
            <p><a className="link" href={`tel:${o.phone}`}>{o.phone}</a></p>
            <h3 style={{ marginTop: 18 }}>Ship to</h3>
            <p>{o.address_line}<br />{o.city}, {o.state} – {o.pincode}</p>
            <p className="muted small" style={{ marginTop: 12 }}>Placed {dateTime(o.created_at)} · {o.payment_method} · Total {rupees(o.total)}</p>
            <Link to={`/orders/${o.id}`} className="link small">Open in Orders →</Link>
          </div>
          <div className="panel">
            <div className="panel-head"><h3>Print settings in use</h3><Link to="/print-settings" className="link small">Change</Link></div>
            <ul className="facts">
              <li>Formats: <b>{ps.formats.join(', ').toUpperCase()}</b></li>
              <li>Resolution: <b>{ps.dpi} DPI</b></li>
              <li>Colour: <b>{ps.color_profile.toUpperCase()}</b></li>
              <li>Canvas: <b>{ps.canvas === 'trim' ? 'Trimmed to artwork' : 'Full panel'}</b>{ps.margin_mm ? ` + ${ps.margin_mm} mm margin` : ''}</li>
              <li>Mirror: <b>{ps.mirror ? 'Yes' : 'No'}</b> · Film width {ps.film_width_mm} mm</li>
            </ul>
          </div>
        </div>
      </div>

      {sheet && (
        <div className="modal-back" onClick={() => setSheet(null)}>
          <div className="modal wide" onClick={(e) => e.stopPropagation()}>
            <div className="panel-head">
              <h3>Production preview</h3>
              <div className="row">
                <button className="btn btn-outline" onClick={() => download('sheet', `/custom-orders/${o.id}/items/${sheet}/sheet?download=1`, 'production-preview.png')}>⬇ Download</button>
                <button className="btn btn-outline" onClick={() => setSheet(null)}>Close</button>
              </div>
            </div>
            <AuthImage path={`/custom-orders/${o.id}/items/${sheet}/sheet`} className="sheet-img" alt="Production preview" />
          </div>
        </div>
      )}
    </>
  );
}

/** True for dark garment colours: their (often light) artwork is shown on a dark checkerboard so it stays visible. */
function isDarkHex(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!m) return false;
  const n = parseInt(m[1], 16);
  return 0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255) < 110;
}
