// The list requests the Shop and Journal pages make, in one place so the early
// loader (utils/prefetch.js) asks for exactly the same thing and the page can
// reuse its response instead of fetching again.

export const SHOP_PER_PAGE = 9;
export const SHOP_SORTS = ['default', 'newest', 'popular', 'price_asc', 'price_desc'];
export const JOURNAL_PER_PAGE = 6;

const pageNumber = (value) => Math.max(parseInt(value, 10) || 1, 1);

/** Options for getPostsByType('product', …) from the shop's URL parts. */
export function shopQuery(pageParam, searchParams) {
  const sort = searchParams.get('sort');
  const category = searchParams.get('category') || '';
  return {
    limit: SHOP_PER_PAGE,
    page: pageNumber(pageParam),
    sort: SHOP_SORTS.includes(sort) ? sort : 'default',
    category: category || undefined,
  };
}

/** Options for getPostsByType('blog', …) for a journal page. */
export const journalQuery = (pageParam) => ({ limit: JOURNAL_PER_PAGE, page: pageNumber(pageParam), sort: 'newest' });
