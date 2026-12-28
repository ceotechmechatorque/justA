// "Customize Your T-Shirt": pick a blank tee to open in the 3D studio.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, img, rupees } from '../api.js';
import { useShop } from '../store.jsx';
import { PageHead } from '../components/Layout.jsx';
import { TEMPLATES, TEMPLATE_CATEGORIES, templateColors } from './templates.js';
import TemplateThumb from './TemplateThumb.jsx';

export default function Customize() {
  const { customer } = useShop();
  const [tees, setTees] = useState(null);
  const [studio, setStudio] = useState(null);
  const [designs, setDesigns] = useState([]);
  const [teeId, setTeeId] = useState(null); // which tee the ready-made designs are shown on
  const [cat, setCat] = useState('All');
  const [showAll, setShowAll] = useState(false);
  useEffect(() => {
    api.customProducts().then(setTees).catch(() => setTees([]));
    api.studioConfig().then(setStudio).catch(() => {});
  }, []);
  useEffect(() => { if (customer) api.designs().then((d) => setDesigns(d.slice(0, 4))).catch(() => {}); }, [customer]);
  const fromPrint = studio ? Math.min(...Object.values(studio.pricing)) : null;
  const tee = tees?.find((t) => t.id === teeId) || tees?.[0];
  const list = TEMPLATES.filter((t) => cat === 'All' || t.category === cat);

  return (
    <div className="customize-page">
      <section className="cz-hero">
        <div className="cz-hero-text">
          <span className="cz-kicker">NEW · 3D DESIGN STUDIO</span>
          <h1>CUSTOMIZE<br />YOUR T-SHIRT</h1>
          <p>Add your own text, stickers and artwork, spin it around in 3D, and we&apos;ll print it for you with vivid, long-lasting DTF printing.</p>
          <div className="cz-hero-ctas"><a href="#choose" className="btn btn-white">START DESIGNING</a><a href="#designs" className="btn btn-ghost-white">BROWSE READY-MADE DESIGNS</a></div>
        </div>
        <ol className="cz-steps">
          <li><b>01</b><span>Choose your tee, colour and size</span></li>
          <li><b>02</b><span>Add text, stickers or your own artwork — front, back and sleeves</span></li>
          <li><b>03</b><span>Rotate it in 3D, save it to My Designs and order</span></li>
        </ol>
      </section>

      <div className="page">
        <PageHead title="CHOOSE YOUR T-SHIRT" />
        <div className="cz-grid" id="choose">
          {!tees ? [0, 1].map((i) => <div key={i} className="cz-card skeleton" style={{ height: 420 }} />) : tees.length === 0 ? (
            <p className="muted">Customizable T-shirts are coming soon.</p>
          ) : tees.map((t) => (
            <Link key={t.id} to={`/customize/${t.slug}`} className="cz-card">
              <div className="cz-card-img">
                <img src={img(t.images[0])} alt={t.title} />
                <div className="cz-colors">{t.custom_config.colors.slice(0, 8).map((c) => <i key={c.hex} style={{ background: c.hex }} title={c.name} />)}</div>
              </div>
              <div className="cz-card-body">
                <h3>{t.title.replace(/^Custom /, '')}</h3>
                <div className="muted small">{t.fabric} · {t.fit}</div>
                <div className="cz-price"><b>{rupees(t.price)}</b>{t.mrp > t.price && <s>{rupees(t.mrp)}</s>}{fromPrint !== null && <span className="muted small"> + print from {rupees(fromPrint)}</span>}</div>
                <span className="btn btn-black btn-block">DESIGN THIS TEE</span>
              </div>
            </Link>
          ))}
        </div>

        {tee && studio && (
          <section id="designs">
            <div className="cz-tpl-head">
              <div>
                <h2 className="cz-sub">READY-MADE DESIGNS</h2>
                <p>Anime, comic and character designs made for our tees, shown on the colours they suit best. Open one in the studio and make it yours: add your name, move things around or change the colours.</p>
              </div>
              {tees.length > 1 && (
                <div className="cz-fit" role="tablist">
                  {tees.map((t) => (
                    <button key={t.id} role="tab" aria-selected={t.id === tee.id} className={t.id === tee.id ? 'on' : ''} onClick={() => setTeeId(t.id)}>
                      {t.title.replace(/^Custom /, '').replace(/ T-?Shirt| Tee/i, '').toUpperCase()}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="tpl-cats">
              {TEMPLATE_CATEGORIES.map((c) => <button key={c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>{c.toUpperCase()}</button>)}
            </div>
            <div className="cz-tpl-grid">
              {(showAll || cat !== 'All' ? list : list.slice(0, 8)).map((t) => {
                const cols = templateColors(t, tee.custom_config.colors);
                return (
                  <Link key={t.id} to={`/customize/${tee.slug}?template=${t.id}`} className="tpl-card">
                    <div className="tpl-apply"><TemplateThumb tpl={t} fit={tee.custom_config.fit} color={cols[0]} stickers={studio.stickers} width={300} /></div>
                    <div className="tpl-meta">
                      <span><b>{t.name}</b><small>{t.category} · from {rupees(tee.price)}</small></span>
                      <span className="tpl-colors">{cols.slice(0, 4).map((h) => <i key={h} style={{ background: h }} />)}</span>
                    </div>
                  </Link>
                );
              })}
            </div>
            {cat === 'All' && !showAll && list.length > 8 && (
              <div className="center mt"><button className="btn btn-outline" onClick={() => setShowAll(true)}>VIEW ALL {list.length} DESIGNS</button></div>
            )}
          </section>
        )}

        {designs.length > 0 && (
          <>
            <div className="row-between mt"><h2 className="cz-sub">YOUR RECENT DESIGNS</h2><Link to="/account/designs" className="underline">VIEW ALL</Link></div>
            <div className="design-grid compact">
              {designs.map((d) => (
                <Link key={d.id} to={`/customize/${d.product_slug}?design=${d.id}`} className="design-card">
                  <div className="design-img">{d.preview_url ? <img src={img(d.preview_url)} alt={d.name} /> : <span className="muted">No preview</span>}</div>
                  <div className="design-body"><b>{d.name}</b><div className="muted small">{d.color_name}</div></div>
                </Link>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
