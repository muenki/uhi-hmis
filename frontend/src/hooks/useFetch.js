import { useState, useEffect, useCallback, useRef } from 'react';

// Generic data fetch hook
export function useFetch(fetchFn, deps = [], options = {}) {
  const { immediate = true, initialData = null } = options;
  const [data,    setData]    = useState(initialData);
  const [loading, setLoading] = useState(immediate);
  const [error,   setError]   = useState(null);
  const mountedRef = useRef(true);

  const execute = useCallback(async (...args) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchFn(...args);
      if (mountedRef.current) {
        setData(res.data?.data ?? res.data);
      }
      return res.data;
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Something went wrong';
      if (mountedRef.current) setError(msg);
      throw err;
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, deps); // eslint-disable-line

  useEffect(() => {
    mountedRef.current = true;
    if (immediate) execute();
    return () => { mountedRef.current = false; };
  }, [execute, immediate]); // eslint-disable-line

  return { data, loading, error, refetch: execute };
}

// Paginated list hook
export function usePaginatedFetch(fetchFn, params = {}) {
  const [items,   setItems]   = useState([]);
  const [total,   setTotal]   = useState(0);
  const [page,    setPage]    = useState(1);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);
  const limit = params.limit || 20;

  const load = useCallback(async (pg = 1, extra = {}) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchFn({ ...params, ...extra, page: pg, limit });
      setItems(res.data?.data || []);
      setTotal(res.data?.pagination?.total || 0);
      setPage(pg);
    } catch (err) {
      setError(err.response?.data?.message || err.message);
    } finally {
      setLoading(false);
    }
  }, [JSON.stringify(params)]); // eslint-disable-line

  useEffect(() => { load(1); }, [load]);

  return { items, total, page, loading, error, load, pages: Math.ceil(total / limit) };
}

// Async action hook (for mutations)
export function useAction() {
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);

  const execute = useCallback(async (actionFn, onSuccess, onError) => {
    setLoading(true);
    setError(null);
    try {
      const result = await actionFn();
      if (onSuccess) onSuccess(result?.data);
      return result?.data;
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Action failed';
      setError(msg);
      if (onError) onError(msg);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { loading, error, execute };
}
