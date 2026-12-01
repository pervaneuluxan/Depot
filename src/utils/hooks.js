import { useEffect, useState } from 'react';

/**
 * Runs `load` (a function returning an axios promise) whenever `deps` change and
 * tracks its state. Responses that arrive after the deps changed are ignored.
 * `notFound` is true when the API answered 404.
 */
export function useApi(load, deps) {
  const [state, setState] = useState({ data: null, loading: true, error: null, notFound: false });

  useEffect(() => {
    let current = true;
    setState((s) => ({ ...s, loading: true, error: null, notFound: false }));

    load()
      .then((res) => current && setState({ data: res.data, loading: false, error: null, notFound: false }))
      .catch((error) => {
        if (!current) return;
        setState({
          data: null,
          loading: false,
          error,
          notFound: error?.response?.status === 404,
        });
      });

    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return state;
}

const metaTag = (selector) => (typeof document === 'undefined' ? null : document.head.querySelector(selector));
const DEFAULT_DESCRIPTION = metaTag('meta[name="description"]')?.content ?? '';

function setMeta(selector, value) {
  const tag = metaTag(selector);
  if (tag) tag.setAttribute('content', value);
}

/**
 * Sets the tab title and, for pages that have one, the description used by
 * search results and link previews. Pages without a description fall back to
 * the site's own.
 */
export function useTitle(title, description) {
  useEffect(() => {
    const full = title ? `${title} — Depot` : 'Depot — furniture, lighting and objects';
    const text = description?.trim() || DEFAULT_DESCRIPTION;
    document.title = full;
    setMeta('meta[name="description"]', text);
    setMeta('meta[property="og:title"]', full);
    setMeta('meta[property="og:description"]', text);
  }, [title, description]);
}
