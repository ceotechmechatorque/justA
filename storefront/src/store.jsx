import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

const ShopContext = createContext(null);

function usePersisted(key, initial) {
  const [value, setValue] = useState(() => {
    try { return JSON.parse(localStorage.getItem(key)) ?? initial; } catch { return initial; }
  });
  useEffect(() => {
    if (value === null || value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);
  return [value, setValue];
}

export function ShopProvider({ children }) {
  const [cart, setCart] = usePersisted('cart', []);
  const [wishlist, setWishlist] = usePersisted('wishlist', []);
  const [token, setToken] = usePersisted('token', null);
  const [customer, setCustomer] = useState(null);
  const [authReady, setAuthReady] = useState(!token);
  const [banners, setBanners] = useState([]);
  const [categories, setCategories] = useState([]);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    api.banners().then(setBanners).catch(() => {});
    api.categories().then(setCategories).catch(() => {});
  }, []);

  const refreshMe = useCallback(() => {
    if (!token) { setCustomer(null); setAuthReady(true); return Promise.resolve(null); }
    return api.me()
      .then((c) => { setCustomer(c); return c; })
      .catch((e) => { if (e.status === 401) setToken(null); return null; })
      .finally(() => setAuthReady(true));
  }, [token, setToken]);
  useEffect(() => { refreshMe(); }, [refreshMe]);

  const login = (t) => { localStorage.setItem('token', JSON.stringify(t)); setToken(t); };
  const logout = () => { setToken(null); setCustomer(null); };

  const notify = useCallback((msg, action) => setToast({ msg, action, id: Date.now() }), []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  /** product: card/detail object; variant: {id,size,stock} */
  const addToCart = useCallback((product, variant, qty = 1) => {
    setCart((items) => {
      const existing = items.find((i) => i.variant_id === variant.id);
      if (existing) {
        return items.map((i) => i.variant_id === variant.id
          ? { ...i, quantity: Math.min(i.quantity + qty, variant.stock), max: variant.stock } : i);
      }
      return [...items, {
        variant_id: variant.id, product_id: product.id, slug: product.slug, title: product.title,
        size: variant.size, price: product.price, mrp: product.mrp, image: product.images?.[0],
        quantity: Math.min(qty, variant.stock), max: variant.stock,
      }];
    });
  }, [setCart]);

  const updateQty = (variantId, quantity) =>
    setCart((items) => items.map((i) => i.variant_id === variantId ? { ...i, quantity: Math.max(1, Math.min(quantity, i.max)) } : i));
  const removeFromCart = (variantId) => setCart((items) => items.filter((i) => i.variant_id !== variantId));
  const clearCart = () => setCart([]);

  const inWishlist = (id) => wishlist.some((p) => p.id === id);
  const toggleWishlist = (product) => {
    if (inWishlist(product.id)) {
      setWishlist((w) => w.filter((p) => p.id !== product.id));
      notify('Removed from wishlist');
    } else {
      const { related, description, ...snapshot } = product;
      setWishlist((w) => [snapshot, ...w]);
      notify('Added to wishlist', { label: 'View wishlist', to: '/wishlist' });
    }
  };

  const totals = useMemo(() => {
    const count = cart.reduce((s, i) => s + i.quantity, 0);
    const subtotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);
    const mrpTotal = cart.reduce((s, i) => s + (i.mrp || i.price) * i.quantity, 0);
    return { count, subtotal, mrpTotal, savings: mrpTotal - subtotal };
  }, [cart]);

  const value = {
    cart, totals, addToCart, updateQty, removeFromCart, clearCart,
    wishlist, inWishlist, toggleWishlist,
    token, customer, authReady, login, logout, refreshMe,
    banners, categories, toast, notify,
  };
  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export const useShop = () => useContext(ShopContext);
export const useBanners = (placement) => useShop().banners.filter((b) => b.placement === placement);
