export const CACHE_VERSION = 1;
export const CACHE_PREFIX = 'saudi_silver_cache_v1_';
export const DEFAULT_FRESH_TTL_MS = 2 * 60 * 1000; // 2 minutes
export const DEFAULT_STALE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

function getStorage(customStorage) {
  if (customStorage) return customStorage;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Safely read and validate a versioned cache entry from localStorage.
 * Returns null if missing, corrupt, wrong version, invalid shape, or expired beyond staleTtlMs.
 */
export function readCache(key, options = {}) {
  const {
    freshTtlMs = DEFAULT_FRESH_TTL_MS,
    staleTtlMs = DEFAULT_STALE_TTL_MS,
    validator,
    now = Date.now(),
    storage: customStorage,
  } = options;

  const storage = getStorage(customStorage);
  if (!storage) return null;

  const storageKey = `${CACHE_PREFIX}${key}`;
  try {
    const raw = storage.getItem(storageKey);
    if (!raw) return null;

    const entry = JSON.parse(raw);
    if (
      !entry ||
      typeof entry !== 'object' ||
      entry.version !== CACHE_VERSION ||
      typeof entry.timestamp !== 'number' ||
      !Number.isFinite(entry.timestamp)
    ) {
      storage.removeItem(storageKey);
      return null;
    }

    const age = now - entry.timestamp;
    if (age < 0 || age > staleTtlMs) {
      storage.removeItem(storageKey);
      return null;
    }

    let data = entry.data;
    if (typeof validator === 'function') {
      try {
        data = validator(data);
      } catch {
        storage.removeItem(storageKey);
        return null;
      }
    }

    return {
      data,
      timestamp: entry.timestamp,
      isFresh: age <= freshTtlMs,
      isUsable: true,
    };
  } catch {
    try {
      storage.removeItem(storageKey);
    } catch {
      // Ignore storage errors in restricted environments
    }
    return null;
  }
}

/**
 * Safely persist a versioned cache entry to localStorage.
 */
export function writeCache(key, data, options = {}) {
  const { now = Date.now(), storage: customStorage } = options;
  const storage = getStorage(customStorage);
  if (!storage) return false;

  const storageKey = `${CACHE_PREFIX}${key}`;
  try {
    const payload = JSON.stringify({
      version: CACHE_VERSION,
      timestamp: now,
      data,
    });
    storage.setItem(storageKey, payload);
    return true;
  } catch {
    return false;
  }
}

/**
 * Remove a cached entry from localStorage.
 */
export function clearCache(key, options = {}) {
  const storage = getStorage(options.storage);
  if (!storage) return;
  try {
    storage.removeItem(`${CACHE_PREFIX}${key}`);
  } catch {
    // Ignore storage errors
  }
}
