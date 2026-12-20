import { Link } from 'react-router-dom';
import { useShop } from '../store.jsx';
import { PageHead } from '../components/Layout.jsx';
import { ProductGrid } from '../components/ProductCard.jsx';
import { EmptyWishlistArt } from '../icons.jsx';

export default function Wishlist() {
  const { wishlist } = useShop();
  return (
    <div className="page">
      <PageHead title={wishlist.length ? `WISHLIST (${wishlist.length})` : 'WISHLIST'} />
      {wishlist.length === 0 ? (
        <div className="empty-state">
          <EmptyWishlistArt />
          <h2>YOUR WISHLIST IS EMPTY</h2>
          <p>Looks like your style radar is primed and ready, but the wishlist is whispering for some fashionable company.</p>
          <div className="empty-actions single">
            <Link to="/collections/all" className="btn btn-black">START WISHLISTING</Link>
          </div>
        </div>
      ) : <div className="pad-top"><ProductGrid products={wishlist} cols={4} /></div>}
    </div>
  );
}
