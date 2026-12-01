// Client for /api/admin. The session token lives in sessionStorage, so closing
// the tab signs the admin out.
import axios from 'axios';

const KEY = 'depot_admin_session';

export const adminHttp = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL || '/api'}/admin`,
});

// Module-level so the header is in place before any page's first request.
let token = null;
let onUnauthorized = () => {};

adminHttp.interceptors.request.use((config) => {
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
adminHttp.interceptors.response.use(undefined, (error) => {
  if (error?.response?.status === 401 && !error.config?.url?.endsWith('/login')) onUnauthorized();
  return Promise.reject(error);
});

export function setSessionHandlers(session, unauthorized) {
  token = session?.token ?? null;
  onUnauthorized = unauthorized;
}

export function readSession() {
  try {
    const session = JSON.parse(window.sessionStorage.getItem(KEY));
    return session?.token && session.expiresAt > Date.now() ? session : null;
  } catch {
    return null;
  }
}

export function writeSession(session) {
  try {
    if (session) window.sessionStorage.setItem(KEY, JSON.stringify(session));
    else window.sessionStorage.removeItem(KEY);
  } catch {
    // Storage blocked: the session still works until the page reloads.
  }
}

export const login = (password) => adminHttp.post('/login', { password });

export const getSummary = () => adminHttp.get('/summary');

export const getProducts = () => adminHttp.get('/products');
export const getProduct = (id) => adminHttp.get(`/products/${id}`);
export const createProduct = (values) => adminHttp.post('/products', values);
export const updateProduct = (id, values) => adminHttp.put(`/products/${id}`, values);
export const deleteProduct = (id) => adminHttp.delete(`/products/${id}`);

export const getOrders = () => adminHttp.get('/orders');
export const setOrderStatus = (id, status) => adminHttp.patch(`/orders/${id}`, { status });

export const getMessages = (status) => adminHttp.get('/messages', { params: { status } });
export const setMessageStatus = (id, status) => adminHttp.patch(`/messages/${id}`, { status });
export const deleteMessage = (id) => adminHttp.delete(`/messages/${id}`);

export const getPages = () => adminHttp.get('/pages');
export const updatePage = (slug, values) => adminHttp.put(`/pages/${encodeURIComponent(slug)}`, values);

/** Sends the file as the raw request body → { url } */
export const uploadImage = (file) =>
  adminHttp.post('/uploads', file, { headers: { 'Content-Type': file.type } });

export const errorMessage = (error) =>
  error?.response?.data?.error || 'The store server didn’t respond. Check that it’s running and try again.';

/** Field errors from a 422/409 response as { field: 'message' }. */
export const fieldErrors = (error) => error?.response?.data?.details ?? {};
