const API_URL = import.meta.env.VITE_API_URL || '';
export const STORE_URL = import.meta.env.VITE_STORE_URL || 'http://localhost:5173';

export const auth = {
  get token() { return localStorage.getItem('admin_token'); },
  get email() { return localStorage.getItem('admin_email'); },
  set(token, email) { localStorage.setItem('admin_token', token); localStorage.setItem('admin_email', email); },
  clear() { localStorage.removeItem('admin_token'); localStorage.removeItem('admin_email'); },
};

async function request(path, { method = 'GET', body, form } = {}) {
  const headers = {};
  if (auth.token) headers.Authorization = `Bearer ${auth.token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${API_URL}/api/admin${path}`, {
    method, headers, body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (res.status === 401 && path !== '/login') {
    auth.clear();
    window.location.href = '/login';
  }
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  login: (email, password) => request('/login', { method: 'POST', body: { email, password } }),
  stats: () => request('/stats'),
  upload: (files) => {
    const form = new FormData();
    [...files].forEach((f) => form.append('files', f));
    return request('/upload', { method: 'POST', form });
  },
  categories: () => request('/categories'),
  saveCategory: (c) => request(c.id ? `/categories/${c.id}` : '/categories', { method: c.id ? 'PUT' : 'POST', body: c }),
  deleteCategory: (id) => request(`/categories/${id}`, { method: 'DELETE' }),
  banners: () => request('/banners'),
  saveBanner: (b) => request(b.id ? `/banners/${b.id}` : '/banners', { method: b.id ? 'PUT' : 'POST', body: b }),
  deleteBanner: (id) => request(`/banners/${id}`, { method: 'DELETE' }),
  products: (q) => request(`/products${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  product: (id) => request(`/products/${id}`),
  saveProduct: (p) => request(p.id ? `/products/${p.id}` : '/products', { method: p.id ? 'PUT' : 'POST', body: p }),
  setActive: (id, is_active) => request(`/products/${id}/active`, { method: 'PATCH', body: { is_active } }),
  deleteProduct: (id) => request(`/products/${id}`, { method: 'DELETE' }),
  customers: () => request('/customers'),
  orders: (status) => request(`/orders${status ? `?status=${status}` : ''}`),
  order: (id) => request(`/orders/${id}`),
  setOrderStatus: (id, status) => request(`/orders/${id}`, { method: 'PATCH', body: { status } }),

  // Custom T-shirt orders & DTF production
  customOrders: (status) => request(`/custom-orders${status ? `?status=${status}` : ''}`),
  customOrder: (id) => request(`/custom-orders/${id}`),
  setProduction: (id, status, note) => request(`/custom-orders/${id}/production`, { method: 'PATCH', body: { status, note } }),
  printSettings: () => request('/settings/print'),
  savePrintSettings: (s) => request('/settings/print', { method: 'PUT', body: s }),
  customizerSettings: () => request('/settings/customizer'),
  saveCustomizerSettings: (s) => request('/settings/customizer', { method: 'PUT', body: s }),
};

/** Fetches an admin-only file (print files, ZIP, previews) with the login token. */
export async function adminBlob(path) {
  const res = await fetch(`${API_URL}/api/admin${path}`, { headers: { Authorization: `Bearer ${auth.token}` } });
  if (res.status === 401) { auth.clear(); window.location.href = '/login'; }
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error || `Download failed (${res.status})`);
  }
  const name = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') || '')?.[1];
  return { blob: await res.blob(), name };
}

export async function downloadAdminFile(path, fallbackName = 'download') {
  const { blob, name } = await adminBlob(path);
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name || fallbackName });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export const PRODUCTION_STATUSES = ['ORDER_RECEIVED', 'DESIGN_PROCESSING', 'READY_FOR_PRINTING', 'PRINTING', 'DISPATCHED', 'COMPLETED'];
export const PRODUCTION_LABELS = {
  ORDER_RECEIVED: 'Order Received', DESIGN_PROCESSING: 'Design Processing', READY_FOR_PRINTING: 'Ready for Printing',
  PRINTING: 'Printing', DISPATCHED: 'Dispatched', COMPLETED: 'Completed',
};
export const SURFACE_LABELS = { front: 'Front', back: 'Back', left_sleeve: 'Left sleeve', right_sleeve: 'Right sleeve' };

export const img = (url) => (!url ? '' : /^https?:/.test(url) ? url : `${API_URL}${url}`);
export const rupees = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
export const dateTime = (d) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export const STATUSES = ['PLACED', 'CONFIRMED', 'SHIPPED', 'DELIVERED', 'CANCELLED'];
