import { useCallback, useEffect, useState } from 'react';

/**
 * Loads data with `load` (returns an axios promise) when `deps` change.
 * `reload()` fetches again; `setData` lets a page apply a change it just saved.
 */
export function useLoad(load, deps) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let current = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    load()
      .then((res) => current && setState({ data: res.data, loading: false, error: null }))
      .catch((error) => current && setState({ data: null, loading: false, error }));
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const setData = useCallback((update) => {
    setState((s) => ({ ...s, data: typeof update === 'function' ? update(s.data) : update }));
  }, []);

  return { ...state, reload, setData };
}
