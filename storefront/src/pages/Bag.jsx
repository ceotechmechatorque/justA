import { Link, useNavigate } from 'react-router-dom';
import { img, rupees } from '../api.js';
import { useShop, lineKey } from '../store.jsx';
import { SURFACE_LABELS } from '../../../shared/design.js';
import { PageHead, Price } from '../components/Layout.jsx';
import { EmptyBagArt, MinusIcon, PlusIcon, CloseIcon } from '../icons.jsx';

export default function Bag() {
  const { cart, totals, updateQty, removeFromCart, customer } = useShop();
  const navigate = useNavigate();

  if (cart.length === 0) {
    return (
      <div className="page">
        <PageHead title="BAG" />
        <div className="empty-state">
          <EmptyBagArt />
          <h2>YOUR BAG IS EMPTY</h2>
          <p>Looks like your style radar is primed and ready, but your bag is waiting for some fashionable company.</p>
          <div className="empty-actions">
            <Link to="/collections/all" className="btn btn-black">START SHOPPING</Link>
            <Link to="/wishlist" className="btn btn-outline">ADD FROM WISHLIST</Link>
          </div>
        </div>
      </div>
    );
  }

  const checkout = () => navigate(customer ? '/checkout' : '/login?next=/checkout');

  return (
    <div className="page">
      <PageHead title={`BAG (${totals.count})`} />
      <div className="bag-layout">
        <div className="bag-items">
          {cart.map((i) => {
            const k = lineKey(i);
            const href = i.custom ? `/customize/${i.slug}?design=${i.custom.design_id}` : `/products/${i.slug}`;
            return (
              <div className="bag-item" key={k}>
                <Link to={href} className={i.custom ? 'bag-custom-img' : ''}><img src={img(i.image)} alt={i.title} /></Link>
                <div className="bag-item-info">
                  <div className="bag-item-top">
                    <Link to={href} className="bag-item-title">{i.title}</Link>
                    <button className="icon-btn sm" onClick={() => removeFromCart(k)} aria-label="Remove"><CloseIcon width={20} height={20} /></button>
                  </div>
                  <Price price={i.price * i.quantity} mrp={i.mrp ? i.mrp * i.quantity : null} size="sm" />
                  {i.custom && (
                    <div className="bag-custom">
                      <span className="custom-tag">CUSTOMIZED</span>
                      <div className="muted small">“{i.custom.design_name}” · <span className="swatch-dot" style={{ background: i.custom.color_hex }} /> {i.custom.color_name}</div>
                      <div className="muted small">Print: {i.custom.surfaces.map((s) => SURFACE_LABELS[s]).join(', ')}</div>
                      <div className="muted small">Tee {rupees(i.custom.base_price)} + customization {rupees(i.custom.customization_price)}</div>
                    </div>
                  )}
                  <div className="bag-item-meta">SIZE: <b>{i.size}</b></div>
                  <div className="qty">
                    <button onClick={() => updateQty(k, i.quantity - 1)} disabled={i.quantity <= 1} aria-label="Decrease"><MinusIcon width={16} /></button>
                    <span>{i.quantity}</span>
                    <button onClick={() => updateQty(k, i.quantity + 1)} disabled={i.quantity >= i.max} aria-label="Increase"><PlusIcon width={16} /></button>
                  </div>
                  {i.quantity >= i.max && <div className="small orange">Max available quantity added</div>}
                </div>
              </div>
            );
          })}
        </div>
        <aside className="bag-summary">
          <h3>PRICE DETAILS</h3>
          <div className="row-between"><span>Bag total</span><span>{rupees(totals.mrpTotal)}</span></div>
          {totals.savings > 0 && <div className="row-between green"><span>Discount on MRP</span><span>−{rupees(totals.savings)}</span></div>}
          <div className="row-between"><span>Delivery fee</span><span className="green">FREE</span></div>
          <div className="row-between total"><span>Total amount</span><span>{rupees(totals.subtotal)}</span></div>
          {totals.savings > 0 && <div className="savings">You are saving {rupees(totals.savings)} on this order</div>}
          <button className="btn btn-black btn-block" onClick={checkout}>PLACE ORDER</button>
        </aside>
      </div>
    </div>
  );
}
