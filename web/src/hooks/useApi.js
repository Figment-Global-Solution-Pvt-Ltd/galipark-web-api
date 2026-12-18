import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Loads data for a page and keeps it fresh.
 *   const { data, error, loading, reload } = useApi(() => api.hostDashboard(), [], { every: 10000 });
 */
export function useApi(load, deps = [], { every } = {}) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const loadRef = useRef(load);
  loadRef.current = load;

  const reload = useCallback(async () => {
    try {
      const data = await loadRef.current();
      setState({ data, error: null, loading: false });
      return data;
    } catch (error) {
      setState((s) => ({ ...s, error, loading: false }));
      return null;
    }
  }, []);

  useEffect(() => {
    setState((s) => ({ ...s, loading: true }));
    reload();
    if (!every) return undefined;
    const id = setInterval(() => document.visibilityState === 'visible' && reload(), every);
    return () => clearInterval(id);
  }, [...deps, every]); // eslint-disable-line react-hooks/exhaustive-deps

  return { ...state, reload };
}
