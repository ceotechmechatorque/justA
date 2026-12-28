import { StrictMode, Suspense, lazy, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ShopProvider } from './store.jsx';
import { BRAND } from './config.js';
import Layout from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import Collection from './pages/Collection.jsx';
import Product from './pages/Product.jsx';
import Bag from './pages/Bag.jsx';
import Wishlist from './pages/Wishlist.jsx';
import Login from './pages/Login.jsx';
import Checkout from './pages/Checkout.jsx';
import Account, { RequireLogin, Profile, Addresses, Orders, ComingSoon } from './pages/Account.jsx';
import { OrderSuccess, Stores, Help, NotFound } from './pages/Misc.jsx';
import Customize from './studio/Customize.jsx';

// The 3D studio (three.js, fonts) only loads when someone opens it.
const StudioPage = lazy(() => import('./studio/Studio.jsx'));
const MyDesignsPage = lazy(() => import('./studio/MyDesigns.jsx'));
const Loading = () => <div className="studio-loading"><div className="spinner" /></div>;
const Studio = () => <Suspense fallback={<Loading />}><StudioPage /></Suspense>;
const MyDesigns = () => <Suspense fallback={<Loading />}><MyDesignsPage /></Suspense>;
import './styles.css';

function App() {
  useEffect(() => { document.title = `${BRAND.name} | ${BRAND.tagline}`; }, []);
  return (
    <BrowserRouter>
      <ShopProvider>
        <Routes>
          <Route path="login" element={<Login />} />
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="collections/:slug" element={<Collection />} />
            <Route path="search" element={<Collection search />} />
            <Route path="products/:slug" element={<Product />} />
            <Route path="bag" element={<Bag />} />
            <Route path="wishlist" element={<Wishlist />} />
            <Route path="checkout" element={<Checkout />} />
            <Route path="order/:num" element={<OrderSuccess />} />
            <Route path="stores" element={<Stores />} />
            <Route path="help" element={<Help />} />
            <Route path="customize" element={<Customize />} />
            <Route path="customize/:slug" element={<Studio />} />
            <Route path="account" element={<RequireLogin />}>
              <Route index element={<Account />} />
              <Route path="profile" element={<Profile />} />
              <Route path="addresses" element={<Addresses />} />
              <Route path="orders" element={<Orders />} />
              <Route path="designs" element={<MyDesigns />} />
              <Route path="refunds" element={<ComingSoon title="REFUNDS" text="You have no refunds yet. Refunds for returned items will appear here." />} />
              <Route path="gifting" element={<ComingSoon title="GIFTING" text="Gift cards are coming soon." />} />
              <Route path="rate-and-review" element={<ComingSoon title="RATE & REVIEW" text="Rate products you have bought. Coming soon." />} />
              <Route path="create-and-earn" element={<ComingSoon title="CREATE AND EARN" text="Turn your content into rewards. Our creator programme is launching soon." />} />
              <Route path="membership" element={<ComingSoon title="MEMBERSHIP" text="Members get early access to drops, extra discounts and priority support." />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </ShopProvider>
    </BrowserRouter>
  );
}

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
