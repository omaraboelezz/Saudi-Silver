import { useState, useEffect, useRef, useCallback } from 'react';
import { fetchProducts, fetchSections } from '../utils/api';
import {
  validateProductsResponse,
  validateSectionsResponse,
} from '../utils/apiClient';
import {
  readCache,
  writeCache,
  DEFAULT_FRESH_TTL_MS,
} from '../utils/storeCache';

const PRODUCTS_CACHE_KEY = 'products';
const SECTIONS_CACHE_KEY = 'sections';
const VISIBILITY_REVALIDATE_THROTTLE_MS = 30 * 1000;
const ONLINE_REVALIDATE_COOLDOWN_MS = 5 * 1000;

/**
 * Manages independent loading, cached fallback, retry status, and automatic recovery
 * for storefront products and sections.
 * Always revalidates from the live API on initial mount so cached data is never treated as guaranteed-fresh.
 */
export default function useStoreData() {
  const [initialProductsCache] = useState(() =>
    readCache(PRODUCTS_CACHE_KEY, { validator: validateProductsResponse }),
  );
  const [initialSectionsCache] = useState(() =>
    readCache(SECTIONS_CACHE_KEY, { validator: validateSectionsResponse }),
  );

  const hasInitialCachedProducts = Boolean(
    initialProductsCache && initialProductsCache.data.length > 0,
  );
  const hasInitialCachedSections = Boolean(
    initialSectionsCache && initialSectionsCache.data.length > 0,
  );

  const [products, setProducts] = useState(() =>
    hasInitialCachedProducts ? initialProductsCache.data : [],
  );
  const [sections, setSections] = useState(() =>
    hasInitialCachedSections ? initialSectionsCache.data : [],
  );

  const [productsLoading, setProductsLoading] = useState(() => !hasInitialCachedProducts);
  const [sectionsLoading, setSectionsLoading] = useState(() => !hasInitialCachedSections);
  const [isRetrying, setIsRetrying] = useState(false);
  const [retryAttempt, setRetryAttempt] = useState(0);

  const [productsError, setProductsError] = useState(null);
  const [productsStaleError, setProductsStaleError] = useState(null);
  const [sectionsError, setSectionsError] = useState(null);

  const [productsFromCache, setProductsFromCache] = useState(
    () => hasInitialCachedProducts,
  );
  const [hasConfirmedEmpty, setHasConfirmedEmpty] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);

  const mountedRef = useRef(true);
  const productsRef = useRef(products);
  productsRef.current = products;

  const sectionsRef = useRef(sections);
  sectionsRef.current = sections;

  const productsErrorRef = useRef(productsError);
  productsErrorRef.current = productsError;
  const productsStaleErrorRef = useRef(productsStaleError);
  productsStaleErrorRef.current = productsStaleError;
  const sectionsErrorRef = useRef(sectionsError);
  sectionsErrorRef.current = sectionsError;

  // Tracks only live API successes (never hydrated cache timestamps)
  const lastLiveProductsFetchRef = useRef(0);
  const lastLiveSectionsFetchRef = useRef(0);
  const lastVisibilityCheckRef = useRef(0);
  const lastOnlineCheckRef = useRef(0);

  const productsAbortRef = useRef(null);
  const sectionsAbortRef = useRef(null);
  const productsReqIdRef = useRef(0);
  const sectionsReqIdRef = useRef(0);

  const loadProducts = useCallback(async ({ background = false } = {}) => {
    productsAbortRef.current?.abort();
    const controller = new AbortController();
    productsAbortRef.current = controller;
    const reqId = ++productsReqIdRef.current;

    if (!background && productsRef.current.length === 0) {
      setProductsLoading(true);
    }
    setProductsError(null);
    setIsRetrying(false);
    setRetryAttempt(0);

    try {
      const data = await fetchProducts({
        signal: controller.signal,
        onRetry: ({ attempt }) => {
          if (!mountedRef.current || reqId !== productsReqIdRef.current) return;
          setIsRetrying(true);
          setRetryAttempt(attempt);
        },
      });

      if (!mountedRef.current || reqId !== productsReqIdRef.current) return;

      const now = Date.now();
      lastLiveProductsFetchRef.current = now;
      setProducts(data);
      setProductsFromCache(false);
      setHasConfirmedEmpty(data.length === 0);
      setProductsError(null);
      setProductsStaleError(null);
      setLastUpdated(now);
      writeCache(PRODUCTS_CACHE_KEY, data, { now });
    } catch (err) {
      if (err?.code === 'ABORTED' || controller.signal.aborted) return;
      if (!mountedRef.current || reqId !== productsReqIdRef.current) return;

      // Never overwrite valid products with an empty array on failure
      if (productsRef.current.length > 0) {
        setProductsStaleError(err);
      } else {
        setProductsError(err);
      }
    } finally {
      if (mountedRef.current && reqId === productsReqIdRef.current) {
        setProductsLoading(false);
        setIsRetrying(false);
        setRetryAttempt(0);
      }
    }
  }, []);

  const loadSections = useCallback(async ({ background = false } = {}) => {
    sectionsAbortRef.current?.abort();
    const controller = new AbortController();
    sectionsAbortRef.current = controller;
    const reqId = ++sectionsReqIdRef.current;

    if (!background && sectionsRef.current.length === 0) {
      setSectionsLoading(true);
    }
    setSectionsError(null);

    try {
      const data = await fetchSections({
        signal: controller.signal,
      });

      if (!mountedRef.current || reqId !== sectionsReqIdRef.current) return;

      const now = Date.now();
      lastLiveSectionsFetchRef.current = now;
      const sorted = [...data].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      setSections(sorted);
      setSectionsError(null);
      writeCache(SECTIONS_CACHE_KEY, sorted, { now });
    } catch (err) {
      if (err?.code === 'ABORTED' || controller.signal.aborted) return;
      if (!mountedRef.current || reqId !== sectionsReqIdRef.current) return;

      // Keep any previously loaded or cached sections intact
      setSectionsError(err);
    } finally {
      if (mountedRef.current && reqId === sectionsReqIdRef.current) {
        setSectionsLoading(false);
      }
    }
  }, []);

  const retryAll = useCallback(() => {
    loadProducts({ background: productsRef.current.length > 0 });
    loadSections({ background: sectionsRef.current.length > 0 });
  }, [loadProducts, loadSections]);

  // Initial load: always revalidate live data on mount; show non-empty cache as immediate fallback
  useEffect(() => {
    mountedRef.current = true;

    loadProducts({ background: hasInitialCachedProducts });
    loadSections({ background: hasInitialCachedSections });

    return () => {
      mountedRef.current = false;
      productsAbortRef.current?.abort();
      sectionsAbortRef.current?.abort();
    };
  }, [loadProducts, loadSections, hasInitialCachedProducts, hasInitialCachedSections]);

  // Automatic recovery on network reconnect and browser tab focus
  useEffect(() => {
    const handleOnline = () => {
      const now = Date.now();
      if (now - lastOnlineCheckRef.current < ONLINE_REVALIDATE_COOLDOWN_MS) {
        return;
      }
      lastOnlineCheckRef.current = now;

      const needsProductsRefresh =
        Boolean(productsErrorRef.current) ||
        Boolean(productsStaleErrorRef.current) ||
        lastLiveProductsFetchRef.current === 0 ||
        now - lastLiveProductsFetchRef.current > DEFAULT_FRESH_TTL_MS;

      if (needsProductsRefresh) {
        loadProducts({ background: productsRef.current.length > 0 });
      }

      const needsSectionsRefresh =
        Boolean(sectionsErrorRef.current) ||
        sectionsRef.current.length === 0 ||
        lastLiveSectionsFetchRef.current === 0 ||
        now - lastLiveSectionsFetchRef.current > DEFAULT_FRESH_TTL_MS;

      if (needsSectionsRefresh) {
        loadSections({ background: sectionsRef.current.length > 0 });
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastVisibilityCheckRef.current < VISIBILITY_REVALIDATE_THROTTLE_MS) {
        return;
      }
      lastVisibilityCheckRef.current = now;

      const needsProductsRefresh =
        Boolean(productsErrorRef.current) ||
        Boolean(productsStaleErrorRef.current) ||
        lastLiveProductsFetchRef.current === 0 ||
        now - lastLiveProductsFetchRef.current > DEFAULT_FRESH_TTL_MS;

      if (needsProductsRefresh) {
        loadProducts({ background: productsRef.current.length > 0 });
      }

      const needsSectionsRefresh =
        Boolean(sectionsErrorRef.current) ||
        lastLiveSectionsFetchRef.current === 0 ||
        now - lastLiveSectionsFetchRef.current > DEFAULT_FRESH_TTL_MS;

      if (needsSectionsRefresh) {
        loadSections({ background: sectionsRef.current.length > 0 });
      }
    };

    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [loadProducts, loadSections]);

  return {
    products,
    sections,
    productsLoading,
    sectionsLoading,
    isRetrying,
    retryAttempt,
    productsError,
    productsStaleError,
    sectionsError,
    productsFromCache,
    hasConfirmedEmpty,
    lastUpdated,
    retryProducts: () => loadProducts({ background: productsRef.current.length > 0 }),
    retrySections: () => loadSections({ background: sectionsRef.current.length > 0 }),
    retryAll,
  };
}
