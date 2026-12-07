import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ApiError,
  isRetryableError,
  fetchJsonWithRetry,
  dedupeInFlight,
  validateProductsResponse,
  validateSectionsResponse,
  validateBadgesResponse,
} from '../src/utils/apiClient.js';
import {
  CACHE_VERSION,
  CACHE_PREFIX,
  readCache,
  writeCache,
  clearCache,
} from '../src/utils/storeCache.js';
import {
  PLACEHOLDER_IMAGE,
  getImageUrl,
  getProductName,
  formatPrice,
} from '../src/utils/productHelpers.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    _map: map,
  };
}

function makeJsonResponse(data, { ok = true, status = 200 } = {}) {
  return {
    ok,
    status,
    json: async () => data,
  };
}

function makeNonJsonResponse({ ok = false, status = 502 } = {}) {
  return {
    ok,
    status,
    json: async () => {
      throw new SyntaxError('Unexpected token < in JSON');
    },
  };
}

test('1. Initial load succeeds with valid products and sections arrays', async () => {
  const products = [{ id: 1, name_ar: 'خاتم فضة', type: 'silver', price: 500 }];
  const sections = [{ id: 10, title_ar: 'خواتم', title_en: 'Rings', order: 1 }];

  const fetchedProducts = await fetchJsonWithRetry('https://example.com/api/products/', {
    fetchImpl: async () => makeJsonResponse(products),
    validate: validateProductsResponse,
  });

  const fetchedSections = await fetchJsonWithRetry('https://example.com/api/sections/', {
    fetchImpl: async () => makeJsonResponse(sections),
    validate: validateSectionsResponse,
  });

  assert.deepEqual(fetchedProducts, products);
  assert.deepEqual(fetchedSections, sections);
});

test('2. Slow network (>4s) succeeds when within per-attempt timeout (no premature 4s timeout)', async () => {
  const products = [{ id: 2, name_en: 'Silver Ring', type: 'silver', price: 750 }];
  let attempts = 0;

  const result = await fetchJsonWithRetry('https://example.com/api/products/', {
    timeoutMs: 250,
    maxRetries: 1,
    fetchImpl: async (_url, { signal }) => {
      attempts += 1;
      await new Promise((resolve, reject) => {
        const t = setTimeout(resolve, 120);
        signal.addEventListener('abort', () => {
          clearTimeout(t);
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });
      return makeJsonResponse(products);
    },
    validate: validateProductsResponse,
  });

  assert.equal(attempts, 1);
  assert.deepEqual(result, products);
});

test('3. True timeout aborts underlying request via AbortSignal and retries with exponential backoff', async () => {
  const products = [{ id: 3, name_en: 'Gold Ring', type: 'gold', price: 2500 }];
  let attempts = 0;
  const abortedSignals = [];
  const delays = [];

  const result = await fetchJsonWithRetry('https://example.com/api/products/', {
    timeoutMs: 30,
    maxRetries: 2,
    baseDelayMs: 50,
    maxDelayMs: 400,
    sleepImpl: async (ms) => {
      delays.push(ms);
    },
    fetchImpl: async (_url, { signal }) => {
      attempts += 1;
      if (attempts <= 2) {
        return await new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => {
            abortedSignals.push(true);
            reject(new DOMException('Aborted', 'AbortError'));
          });
        });
      }
      return makeJsonResponse(products);
    },
    validate: validateProductsResponse,
  });

  assert.equal(attempts, 3);
  assert.equal(abortedSignals.length, 2);
  assert.equal(delays.length, 2);
  assert.ok(delays[1] > delays[0], `Expected backoff delay to grow: ${delays}`);
  assert.deepEqual(result, products);
});

test('4. Temporary network failure (TypeError) retries automatically and succeeds on recovery', async () => {
  const products = [{ id: 4, name_ar: 'سوار', type: 'silver', price: 900 }];
  let attempts = 0;
  const retryEvents = [];

  const result = await fetchJsonWithRetry('https://example.com/api/products/', {
    maxRetries: 3,
    baseDelayMs: 20,
    sleepImpl: async () => {},
    onRetry: (info) => retryEvents.push(info),
    fetchImpl: async () => {
      attempts += 1;
      if (attempts < 3) {
        throw new TypeError('Failed to fetch');
      }
      return makeJsonResponse(products);
    },
    validate: validateProductsResponse,
  });

  assert.equal(attempts, 3);
  assert.equal(retryEvents.length, 2);
  assert.equal(retryEvents[0].error.code, 'NETWORK');
  assert.equal(isRetryableError(retryEvents[0].error), true);
  assert.deepEqual(result, products);
});

test('5. Temporary API 502/503 HTML error response retries automatically and succeeds', async () => {
  const products = [{ id: 5, name_en: 'Bracelet', type: 'accessories', price: 400 }];
  let attempts = 0;

  const result = await fetchJsonWithRetry('https://example.com/api/products/', {
    maxRetries: 3,
    baseDelayMs: 10,
    sleepImpl: async () => {},
    fetchImpl: async () => {
      attempts += 1;
      if (attempts === 1) return makeNonJsonResponse({ ok: false, status: 502 });
      if (attempts === 2) return makeNonJsonResponse({ ok: false, status: 503 });
      return makeJsonResponse(products);
    },
    validate: validateProductsResponse,
  });

  assert.equal(attempts, 3);
  assert.deepEqual(result, products);
});

test('6. Permanent 404/400 HTTP error does NOT retry unnecessarily', async () => {
  for (const status of [400, 404]) {
    let attempts = 0;
    await assert.rejects(
      () =>
        fetchJsonWithRetry('https://example.com/api/products/', {
          maxRetries: 3,
          sleepImpl: async () => {},
          fetchImpl: async () => {
            attempts += 1;
            return makeJsonResponse({ detail: 'Not found' }, { ok: false, status });
          },
        }),
      (err) => {
        assert.ok(err instanceof ApiError);
        assert.equal(err.code, 'HTTP');
        assert.equal(err.status, status);
        assert.equal(err.retryable, false);
        return true;
      },
    );
    assert.equal(attempts, 1, `HTTP ${status} must not be retried`);
  }
});

test('7. Genuine empty product response [] succeeds cleanly', async () => {
  const result = await fetchJsonWithRetry('https://example.com/api/products/', {
    fetchImpl: async () => makeJsonResponse([]),
    validate: validateProductsResponse,
  });

  assert.deepEqual(result, []);
});

test('8. Invalid API responses throw INVALID_RESPONSE without retries and protect cache', async () => {
  const storage = createMemoryStorage();
  const validProducts = [{ id: 10, name_ar: 'خاتم', type: 'silver', price: 1000 }];
  writeCache('products', validProducts, { storage, now: 1000 });

  for (const badPayload of [null, {}, 'html', [{ name: 'missing id' }]]) {
    let attempts = 0;
    await assert.rejects(
      () =>
        fetchJsonWithRetry('https://example.com/api/products/', {
          maxRetries: 2,
          sleepImpl: async () => {},
          fetchImpl: async () => {
            attempts += 1;
            return makeJsonResponse(badPayload);
          },
          validate: validateProductsResponse,
        }),
      (err) => {
        assert.ok(err instanceof ApiError);
        assert.equal(err.code, 'INVALID_RESPONSE');
        assert.equal(err.retryable, false);
        return true;
      },
    );
    assert.equal(attempts, 1);
  }

  // 200 OK with non-JSON body also throws INVALID_RESPONSE
  await assert.rejects(
    () =>
      fetchJsonWithRetry('https://example.com/api/products/', {
        maxRetries: 2,
        sleepImpl: async () => {},
        fetchImpl: async () => makeNonJsonResponse({ ok: true, status: 200 }),
        validate: validateProductsResponse,
      }),
    (err) => err instanceof ApiError && err.code === 'INVALID_RESPONSE',
  );

  // Cached products remain intact
  const cached = readCache('products', {
    storage,
    now: 2000,
    validator: validateProductsResponse,
  });
  assert.deepEqual(cached.data, validProducts);
  assert.deepEqual(validateBadgesResponse([{ id: 1, name_ar: 'جديد' }]), [{ id: 1, name_ar: 'جديد' }]);
});

test('9. Cached data fallback: fresh, stale-usable, expired, wrong-version, and corrupt entries', () => {
  const storage = createMemoryStorage();
  const products = [{ id: 7, name_en: 'Necklace', type: 'gold', price: 5000 }];

  writeCache('products', products, { storage, now: 10_000 });

  const fresh = readCache('products', {
    storage,
    now: 20_000,
    freshTtlMs: 120_000,
    staleTtlMs: 86_400_000,
    validator: validateProductsResponse,
  });
  assert.equal(fresh.isFresh, true);
  assert.equal(fresh.isUsable, true);
  assert.deepEqual(fresh.data, products);

  const stale = readCache('products', {
    storage,
    now: 200_000,
    freshTtlMs: 120_000,
    staleTtlMs: 86_400_000,
    validator: validateProductsResponse,
  });
  assert.equal(stale.isFresh, false);
  assert.equal(stale.isUsable, true);
  assert.deepEqual(stale.data, products);

  const expired = readCache('products', {
    storage,
    now: 100_000_000,
    freshTtlMs: 120_000,
    staleTtlMs: 86_400_000,
    validator: validateProductsResponse,
  });
  assert.equal(expired, null);

  // Wrong version gets purged
  storage.setItem(
    `${CACHE_PREFIX}products`,
    JSON.stringify({ version: CACHE_VERSION + 1, timestamp: 1000, data: products }),
  );
  assert.equal(readCache('products', { storage, now: 2000 }), null);
  assert.equal(storage.getItem(`${CACHE_PREFIX}products`), null);

  // Corrupt JSON gets purged
  storage.setItem(`${CACHE_PREFIX}products`, '{not valid json');
  assert.equal(readCache('products', { storage, now: 2000 }), null);
  assert.equal(storage.getItem(`${CACHE_PREFIX}products`), null);

  writeCache('products', products, { storage, now: 1000 });
  clearCache('products', { storage });
  assert.equal(readCache('products', { storage, now: 1500 }), null);
});

test('10. Duplicate request prevention shares 1 fetch across callers and handles partial vs full abort', async () => {
  let networkCalls = 0;
  let sharedSignalAborted = false;
  let resolveNetwork;

  const makeFactory = () => (signal) => {
    networkCalls += 1;
    signal.addEventListener('abort', () => {
      sharedSignalAborted = true;
    });
    return new Promise((resolve, reject) => {
      resolveNetwork = () => resolve([{ id: 99 }]);
      signal.addEventListener('abort', () =>
        reject(new ApiError('Aborted', { code: 'ABORTED', retryable: false })),
      );
    });
  };

  const c1 = new AbortController();
  const c2 = new AbortController();
  const c3 = new AbortController();
  const c4 = new AbortController();

  const p1 = dedupeInFlight('test:products', makeFactory(), c1.signal);
  const p2 = dedupeInFlight('test:products', makeFactory(), c2.signal);
  const p3 = dedupeInFlight('test:products', makeFactory(), c3.signal);
  const p4 = dedupeInFlight('test:products', makeFactory(), c4.signal);

  assert.equal(networkCalls, 1);

  // Aborting 1 caller rejects only that caller; shared request keeps running
  c1.abort();
  await assert.rejects(p1, (err) => err.code === 'ABORTED');
  assert.equal(sharedSignalAborted, false);

  resolveNetwork();
  const [r2, r3, r4] = await Promise.all([p2, p3, p4]);
  assert.deepEqual(r2, [{ id: 99 }]);
  assert.deepEqual(r3, [{ id: 99 }]);
  assert.deepEqual(r4, [{ id: 99 }]);

  // Aborting ALL callers aborts the shared underlying request
  let secondNetworkCalls = 0;
  let secondSharedAborted = false;
  const cA = new AbortController();
  const cB = new AbortController();

  const factory2 = (signal) => {
    secondNetworkCalls += 1;
    signal.addEventListener('abort', () => {
      secondSharedAborted = true;
    });
    return new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () =>
        reject(new ApiError('Aborted', { code: 'ABORTED', retryable: false })),
      );
    });
  };

  const qA = dedupeInFlight('test:abort-all', factory2, cA.signal);
  const qB = dedupeInFlight('test:abort-all', factory2, cB.signal);
  assert.equal(secondNetworkCalls, 1);

  cA.abort();
  await assert.rejects(qA, (err) => err.code === 'ABORTED');
  assert.equal(secondSharedAborted, false);

  cB.abort();
  await assert.rejects(qB, (err) => err.code === 'ABORTED');
  assert.equal(secondSharedAborted, true);
});

test('11. productHelpers: image URL, Cloudinary optimization, SVG fallback, localized name, price rounding', () => {
  assert.ok(PLACEHOLDER_IMAGE.startsWith('data:image/svg+xml'));
  assert.equal(getImageUrl(null), PLACEHOLDER_IMAGE);

  const cloudUrl = getImageUrl(
    { image_file: 'https://res.cloudinary.com/demo/image/upload/v1/ring.jpg' },
    { width: 400 },
  );
  assert.equal(
    cloudUrl,
    'https://res.cloudinary.com/demo/image/upload/w_400,f_webp,q_auto/v1/ring.jpg',
  );

  assert.equal(
    getProductName({ name_ar: 'خاتم', name_en: 'Ring' }, 'ar'),
    'خاتم',
  );
  assert.equal(
    getProductName({ name_ar: 'خاتم', name_en: 'Ring' }, 'en'),
    'Ring',
  );

  assert.equal(formatPrice(1231, 'en'), 'EGP 1,235');
  assert.equal(formatPrice(1231, 'ar'), '1,235 ج.م');
  assert.equal(formatPrice(null, 'en'), 'N/A');
});

test('12. dedupeInFlight fans out onRetry notifications to all concurrent callers with 1 request', async () => {
  let networkCalls = 0;
  let attempts = 0;
  const caller1Retries = [];
  const caller2Retries = [];

  const factory = (sharedSignal, emitRetry) =>
    fetchJsonWithRetry('https://example.com/api/products/', {
      maxRetries: 2,
      baseDelayMs: 10,
      sleepImpl: async () => {},
      signal: sharedSignal,
      onRetry: emitRetry,
      fetchImpl: async () => {
        if (attempts === 0) networkCalls += 1;
        attempts += 1;
        if (attempts < 3) {
          throw new TypeError('Temporary network drop');
        }
        return makeJsonResponse([{ id: 101 }]);
      },
      validate: validateProductsResponse,
    });

  const c1 = new AbortController();
  const c2 = new AbortController();

  const p1 = dedupeInFlight('test:retry-fanout', factory, {
    signal: c1.signal,
    onRetry: (info) => caller1Retries.push(info.attempt),
  });
  const p2 = dedupeInFlight('test:retry-fanout', factory, {
    signal: c2.signal,
    onRetry: (info) => caller2Retries.push(info.attempt),
  });

  const [r1, r2] = await Promise.all([p1, p2]);
  assert.equal(networkCalls, 1);
  assert.equal(attempts, 3);
  assert.deepEqual(caller1Retries, [1, 2]);
  assert.deepEqual(caller2Retries, [1, 2]);
  assert.deepEqual(r1, [{ id: 101 }]);
  assert.deepEqual(r2, [{ id: 101 }]);
});

test('13. Abort during real backoff sleep rejects immediately without waiting for sleep timer', async () => {
  const controller = new AbortController();
  let attempts = 0;
  const start = Date.now();

  const promise = fetchJsonWithRetry('https://example.com/api/products/', {
    maxRetries: 3,
    baseDelayMs: 60000,
    maxDelayMs: 60000,
    signal: controller.signal,
    onRetry: () => {
      // Abort while inside the 60s default backoff timer
      setTimeout(() => controller.abort(), 15);
    },
    fetchImpl: async () => {
      attempts += 1;
      throw new TypeError('Network unavailable');
    },
  });

  await assert.rejects(promise, (err) => err instanceof ApiError && err.code === 'ABORTED');
  const elapsed = Date.now() - start;
  assert.equal(attempts, 1);
  assert.ok(elapsed < 1000, `Expected immediate abort cancellation, took ${elapsed}ms`);
});

test('14. Retry ceiling bounds traffic to max 4 total attempts (1 initial + 3 retries)', async () => {
  let attempts = 0;

  await assert.rejects(
    () =>
      fetchJsonWithRetry('https://example.com/api/products/', {
        maxRetries: 3,
        baseDelayMs: 5,
        sleepImpl: async () => {},
        fetchImpl: async () => {
          attempts += 1;
          return makeJsonResponse({ error: 'Service Unavailable' }, { ok: false, status: 503 });
        },
      }),
    (err) => err instanceof ApiError && err.code === 'HTTP' && err.status === 503,
  );

  assert.equal(attempts, 4);
});

