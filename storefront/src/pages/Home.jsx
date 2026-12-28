import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, img } from '../api.js';
import { useBanners } from '../store.jsx';
import { PromoCards } from '../components/Layout.jsx';
import { ProductGrid, Trending } from '../components/ProductCard.jsx';
import { ChevronLeft, ChevronRight } from '../icons.jsx';

export default function Home() {
  const hero = useBanners('hero');
  const promos = useBanners('promo');
  const [newIn, setNewIn] = useState([]);

  useEffect(() => {
    api.products({ collection: 'new-arrivals', sort: 'new', limit: 10 }).then((r) => setNewIn(r.items)).catch(() => {});
  }, []);

  return (
    <>
      <Hero slides={hero} />
      <Trending />
      <section className="cz-band">
        <div>
          <span className="cz-kicker">NEW · 3D DESIGN STUDIO</span>
          <h2>CUSTOMIZE YOUR T-SHIRT</h2>
          <p>Your text, your art, your tee. Design it in 3D — front, back and sleeves.</p>
        </div>
        <Link to="/customize" className="btn btn-white">START DESIGNING</Link>
      </section>
      <PromoCards items={promos} />
      {newIn.length > 0 && (
        <section className="trending">
          <div className="block-head">
            <h2 className="block-title">NEW IN</h2>
            <Link to="/collections/new-arrivals" className="underline">VIEW ALL</Link>
          </div>
          <ProductGrid products={newIn} cols={5} />
        </section>
      )}
    </>
  );
}

function Hero({ slides }) {
  const [i, setI] = useState(0);
  const n = slides.length;
  const touch = useRef(null);
  useEffect(() => {
    if (n < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % n), 6000);
    return () => clearInterval(t);
  }, [n, i]);

  if (!n) return <div className="hero"><div className="hero-slide skeleton" /></div>;
  const go = (d) => setI((x) => (x + d + n) % n);
  return (
    <div className="hero"
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - touch.current; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); }}>
      <div className="hero-track" style={{ transform: `translateX(-${i * 100}%)` }}>
        {slides.map((b) => (
          <Link key={b.id} to={b.link} className="hero-slide">
            <img src={img(b.image_url)} alt={b.title} />
            {(b.title || b.subtitle) && (
              <div className="hero-copy">
                {b.title && <h2>{b.title}</h2>}
                {b.subtitle && <p>{b.subtitle}</p>}
              </div>
            )}
          </Link>
        ))}
      </div>
      {n > 1 && (
        <>
          <button className="hero-arrow left" onClick={() => go(-1)} aria-label="Previous"><ChevronLeft width={22} height={22} /></button>
          <button className="hero-arrow right" onClick={() => go(1)} aria-label="Next"><ChevronRight width={22} height={22} /></button>
        </>
      )}
    </div>
  );
}
