// Starts the current page's code and data downloads as soon as the app's
// entry file runs, instead of one after the other (app → page code → data →
// images). The requests go through the shared API cache, so when the page asks
// for the same thing a moment later it gets this response, not a second fetch.
// That lets each page's main image start downloading sooner.
import { getCategories, getPage, getPostBySlug, getPostsByType } from './Models';
import { journalQuery, shopQuery } from './listQueries';

const ROUTES = [
  [/^\/$/, () => [getPostsByType('slide')]],
  [
    /^\/shop(?:\/(\d+))?\/?$/,
    (m, search) => [
      import('../pages/Shop'),
      getPage('shop'),
      getCategories('product'),
      getPostsByType('product', shopQuery(m[1], search)),
    ],
  ],
  [/^\/shop_item\/([^/]+)\/?$/, (m) => [import('../pages/Product'), getPostBySlug(decodeURIComponent(m[1]))]],
  [
    /^\/blog(?:\/(\d+))?\/?$/,
    (m) => [import('../pages/Journal'), getPage('blog'), getPostsByType('blog', journalQuery(m[1]))],
  ],
  [/^\/read_blog\/([^/]+)\/?$/, (m) => [import('../pages/JournalPost'), getPostBySlug(decodeURIComponent(m[1]))]],
  [/^\/about\/?$/, () => [import('../pages/About'), getPage('about')]],
  [/^\/gallery\/?$/, () => [import('../pages/Gallery'), getPage('gallery'), getPostsByType('gallery')]],
  [/^\/contact\/?$/, () => [import('../pages/Contact'), getPage('contact'), getPostsByType('address')]],
];

export function prefetchRoute(pathname = window.location.pathname, search = window.location.search) {
  for (const [pattern, load] of ROUTES) {
    const match = pattern.exec(pathname);
    if (!match) continue;
    // Failures are ignored here; the page makes (and reports) the request itself.
    for (const request of load(match, new URLSearchParams(search))) request.catch(() => {});
    return;
  }
}
