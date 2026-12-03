'use client';

// Production (ECS): requests go through the Next.js rewrite at /api/backend,
// which proxies server-side to the backend container (no CORS).
// Vercel / local dev: set NEXT_PUBLIC_API_URL, e.g. http://localhost:3001/api
export const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api/backend';

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export const getToken = () => {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem('token');
  } catch {
    return null;
  }
};

// Fired when the server rejects our token (expired / invalid). AuthContext
// listens for it and signs the user out instead of leaving a broken session.
const notifySessionExpired = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('auth:expired'));
  }
};

async function request(endpoint, { method = 'GET', body, auth = true, isForm = false, signal } = {}) {
  const token = auth ? getToken() : null;
  const headers = {};
  if (!isForm && body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0);
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401 && token) notifySessionExpired();
    const message =
      data?.error ||
      (response.status >= 500 ? 'The server had a problem. Please try again in a moment.' : `Request failed (${response.status})`);
    throw new ApiError(message, response.status, data?.details);
  }

  return data;
}

const toQuery = (params) => {
  const entries = Object.entries(params || {}).filter(([, v]) => v !== undefined && v !== null && v !== '');
  return entries.length ? `?${new URLSearchParams(entries)}` : '';
};

// Turns a validation error's field list into one readable sentence.
export const describeError = (error, fallback = 'Something went wrong. Please try again.') => {
  if (!error) return fallback;
  if (Array.isArray(error.details) && error.details[0]?.message) {
    return error.details.map((d) => d.message).join('. ');
  }
  return error.message || fallback;
};

export const api = {
  // Auth
  signup: (name, email, password) => request('/auth/signup', { method: 'POST', body: { name, email, password }, auth: false }),
  login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password }, auth: false }),

  // Menu
  getMenuItems: ({ all = false } = {}) => request(`/menu/items${toQuery({ all: all ? 'true' : undefined })}`),
  getMenuItem: (id) => request(`/menu/items/${id}`),
  createMenuItem: (data) => request('/menu/items', { method: 'POST', body: data }),
  updateMenuItem: (id, data) => request(`/menu/items/${id}`, { method: 'PATCH', body: data }),
  deleteMenuItem: (id) => request(`/menu/items/${id}`, { method: 'DELETE' }),
  uploadImage: (file) => {
    const form = new FormData();
    form.append('image', file);
    return request('/upload/image', { method: 'POST', body: form, isForm: true });
  },

  // Orders
  checkout: (items, totalAmount) => request('/orders/checkout', { method: 'POST', body: { items, totalAmount } }),
  confirmOrder: (payload) => request('/orders/confirm', { method: 'POST', body: payload }),
  getOrders: (params) => request(`/orders${toQuery(params)}`),
  getOrder: (id) => request(`/orders/${id}`),
  updateOrderStatus: (id, status) => request(`/orders/${id}`, { method: 'PUT', body: { status } }),
  cancelOrder: (id) => request(`/orders/${id}/cancel`, { method: 'POST' }),

  // Store
  getStoreStatus: () => request('/store/status', { auth: false }),
  setStoreStatus: (isOpen) => request('/store/status', { method: 'POST', body: { isOpen } }),

  // Profile
  getProfile: () => request('/users/profile'),
  updateProfile: (name) => request('/users/profile', { method: 'PUT', body: { name } }),
};

// Allowed next statuses, mirroring the backend's rules.
export const ORDER_TRANSITIONS = {
  PENDING: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['READY', 'CANCELLED'],
  READY: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

export const formatPrice = (value) =>
  `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
