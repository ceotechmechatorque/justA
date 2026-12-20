import { API_URL } from './config.js';

export function getToken() {
  try { return JSON.parse(localStorage.getItem('token')); } catch { return null; }
}

async function request(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_URL}/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  categories: () => request('/categories'),
  banners: () => request('/banners'),
  products: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== null));
    return request(`/products?${qs}`);
  },
  product: (slug) => request(`/products/${encodeURIComponent(slug)}`),
  order: (num) => request(`/orders/${encodeURIComponent(num.replace(/^#/, ''))}`),

  sendOtp: (email, phone) => request('/auth/send-otp', { method: 'POST', body: { email, phone } }),
  verifyOtp: (email, otp) => request('/auth/verify-otp', { method: 'POST', body: { email, otp } }),
  me: () => request('/me'),
  updateMe: (body) => request('/me', { method: 'PUT', body }),
  addresses: () => request('/me/addresses'),
  saveAddress: (a) => request(a.id ? `/me/addresses/${a.id}` : '/me/addresses', { method: a.id ? 'PUT' : 'POST', body: a }),
  deleteAddress: (id) => request(`/me/addresses/${id}`, { method: 'DELETE' }),
  myOrders: () => request('/me/orders'),
  placeOrder: (body) => request('/orders', { method: 'POST', body }),
};

export const img = (url) => (!url ? '' : /^https?:/.test(url) ? url : `${API_URL}${url}`);
export const rupees = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
export const discountPct = (price, mrp) => (mrp && mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0);

export const INDIAN_STATES = ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Delhi', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Madhya Pradesh', 'Maharashtra', 'Manipur',
  'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];
