import { useState, useEffect, useCallback } from 'react';
import { fetchBadges } from './api';
import { validateBadgesResponse } from './apiClient';
import { readCache, writeCache, DEFAULT_FRESH_TTL_MS } from './storeCache';

const BADGES_CACHE_KEY = 'badges';
let memoryBadges = null;
let memoryBadgesFetchedAt = 0;
let sharedBadgePromise = null;

function loadSharedBadges() {
  if (!sharedBadgePromise) {
    sharedBadgePromise = fetchBadges()
      .then((data) => {
        const now = Date.now();
        memoryBadges = data;
        memoryBadgesFetchedAt = now;
        writeCache(BADGES_CACHE_KEY, data, { now });
        return data;
      })
      .finally(() => {
        sharedBadgePromise = null;
      });
  }
  return sharedBadgePromise;
}

const useBadges = () => {
  const [badges, setBadges] = useState(() => {
    if (memoryBadges) return memoryBadges;
    const cached = readCache(BADGES_CACHE_KEY, {
      validator: validateBadgesResponse,
    });
    if (cached) {
      memoryBadges = cached.data;
      return cached.data;
    }
    return [];
  });
  const [loading, setLoading] = useState(() => memoryBadges === null);

  useEffect(() => {
    let isMounted = true;
    const isMemoryFresh =
      memoryBadges !== null &&
      memoryBadgesFetchedAt > 0 &&
      Date.now() - memoryBadgesFetchedAt < DEFAULT_FRESH_TTL_MS;

    if (isMemoryFresh) {
      return undefined;
    }

    loadSharedBadges()
      .then((data) => {
        if (!isMounted) return;
        setBadges(data);
      })
      .catch(() => {
        // Silent fallback: cards still render product badges using fallback labels
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const getBadgeColor = useCallback(
    (badgeName) => {
      if (!badgeName || !badges || badges.length === 0) return null;
      const found = badges.find(
        (b) => b.name_ar === badgeName || b.name_en === badgeName || b.name === badgeName,
      );
      return found ? found.color : null;
    },
    [badges],
  );

  const getLocalizedBadgeName = useCallback(
    (badgeName, language) => {
      if (!badgeName || !badges || badges.length === 0) return badgeName;
      const found = badges.find(
        (b) => b.name_ar === badgeName || b.name_en === badgeName || b.name === badgeName,
      );
      if (!found) return badgeName;
      return language === 'ar' ? found.name_ar : found.name_en;
    },
    [badges],
  );

  return { badges, loading, getBadgeColor, getLocalizedBadgeName };
};

export default useBadges;
