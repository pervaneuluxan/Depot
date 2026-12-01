// Thin client for the store REST API (see server/README.md). Every function
// returns the axios response, so callers read the payload from `res.data`.
import axios from 'axios';

export const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 15000,
});

// Site content (menus, pages, categories, product lists) changes rarely, and
// several parts of a page ask for the same thing (the home page and the footer
// both list the rooms). GET responses are shared while in flight and reused
// for a minute, so each one is fetched once per page view. Cart lookups are
// never cached because stock must be current.
const CACHE_MS = 60_000;
const cache = new Map();

function cachedGet(url, params) {
  const key = `${url}?${new URLSearchParams(Object.entries(params ?? {}).filter(([, v]) => v !== undefined))}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.promise;

  const promise = http.get(url, params ? { params } : undefined);
  cache.set(key, { at: Date.now(), promise });
  promise.catch(() => cache.delete(key));
  return promise;
}

/** Forgets cached content, e.g. after the language changes or in tests. */
export const clearApiCache = () => cache.clear();

/** Lists posts of one type: product, blog, slide, partner, gallery, ... → { data, total } */
export const getPostsByType = (type, { limit, page, sort, category } = {}) =>
  cachedGet('/posts', { type, limit, page, sort, category });

/** A single product or blog post by its slug. */
export const getPostBySlug = (slug) => cachedGet(`/posts/${encodeURIComponent(slug)}`);

/** A static page (about, cart, checkout, contact, ...) by its slug. */
export const getPage = (slug) => cachedGet(`/pages/${encodeURIComponent(slug)}`);

/** A navigation menu: "main" or "footer". Items carry nested `subs`. */
export const getMenu = (location) => cachedGet(`/menus/${encodeURIComponent(location)}`);

/** Categories for "product" or "blog". */
export const getCategories = (type) => cachedGet('/categories', { type });

/** UI strings for a language ("en" or "az") as { key: text }. */
export const getTranslate = (lang) => cachedGet('/translations', { lang });

/** Products by id (cart and wishlist) → { data, total } */
export const getBasket = (ids) => http.get('/products', { params: { ids } });

export const sendContactMessage = ({ name, email, phone, message }) =>
  http.post('/contact', { name, email, phone, message });

/** items: [{ productId, qty }]. The server prices the order and checks stock. */
export const placeOrder = (customer, items) => http.post('/orders', { customer, items });

/** The server's error message for a failed request, or a generic fallback. */
export const apiErrorMessage = (error) =>
  error?.response?.data?.error || 'Something went wrong. Please try again.';
