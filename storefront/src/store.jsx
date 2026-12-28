import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

const ShopContext = createContext(null);
export const lineKey = (i) => i.key ?? i.variant_id;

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
      const existing = items.find((i) => i.variant_id === variant.id && !i.snapshot);
      if (existing) {
        return items.map((i) => i === existing
          ? { ...i, quantity: Math.min(i.quantity + qty, variant.stock), max: variant.stock } : i);
      }
      return [...items, {
        variant_id: variant.id, product_id: product.id, slug: product.slug, title: product.title,
        size: variant.size, price: product.price, mrp: product.mrp, image: product.images?.[0],
        quantity: Math.min(qty, variant.stock), max: variant.stock,
      }];
    });
  }, [setCart]);

  /** A customized T-shirt: its own bag line, tied to a frozen design snapshot (see api.snapshotDesign). */
  const addCustomToCart = useCallback((line, qty = 1) => {
    setCart((items) => [...items, {
      key: `c:${line.snapshot}`, snapshot: line.snapshot, variant_id: line.variant_id, product_id: line.product_id,
      slug: line.slug, title: `Custom ${line.title.replace(/^Custom /i, "")}`, size: line.size, price: line.price, mrp: null,
      image: line.image, quantity: Math.min(qty, line.stock), max: line.stock,
      custom: {
        design_id: line.design_id, design_name: line.design_name, color_name: line.color_name, color_hex: line.color_hex,
        surfaces: line.surfaces, base_price: line.base_price, customization_price: line.customization_price, back_image: line.back_image,
      },
    }]);
  }, [setCart]);

  // Bag lines are identified by `key` (customized items) or by variant id (normal items).
  const updateQty = (key, quantity) =>
    setCart((items) => items.map((i) => lineKey(i) === key ? { ...i, quantity: Math.max(1, Math.min(quantity, i.max)) } : i));
  const removeFromCart = (key) => setCart((items) => items.filter((i) => lineKey(i) !== key));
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
    cart, totals, addToCart, addCustomToCart, updateQty, removeFromCart, clearCart,
    wishlist, inWishlist, toggleWishlist,
    token, customer, authReady, login, logout, refreshMe,
    banners, categories, toast, notify,
  };
  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export const useShop = () => useContext(ShopContext);
export const useBanners = (placement) => useShop().banners.filter((b) => b.placement === placement);
