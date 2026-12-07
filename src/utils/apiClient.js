export const API_BASE_URL =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) ||
  'https://omarawad9.pythonanywhere.com/api';

const RETRYABLE_HTTP_STATUSES = new Set([408, 429, 500, 502, 503, 504]);

/**
 * Structured API error classifying transient vs permanent failures.
 */
export class ApiError extends Error {
  constructor(message, { code = 'NETWORK', status = null, retryable = false, attempt = 1, cause } = {}) {
    super(message, cause ? { cause } : undefined);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.retryable = retryable;
    this.attempt = attempt;
  }
}

export function isRetryableStatus(status) {
  return RETRYABLE_HTTP_STATUSES.has(status);
}

export function isRetryableError(err) {
  if (!err) return false;
  if (err instanceof ApiError) return err.retryable;
  if (typeof err.retryable === 'boolean') return err.retryable;
  return false;
}

function createAbortError(attempt = 0) {
  return new ApiError('Request aborted', {
    code: 'ABORTED',
    status: null,
    retryable: false,
    attempt,
  });
}

function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sleepWithAbort(ms, signal, sleepImpl) {
  if (signal?.aborted) {
    return Promise.reject(createAbortError());
  }

  const useCustomSleep = typeof sleepImpl === 'function' && sleepImpl !== defaultSleep;

  return new Promise((resolve, reject) => {
    let settled = false;
    let timerId = null;

    const onAbort = () => {
      if (settled) return;
      settled = true;
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
      reject(createAbortError());
    };

    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }

    if (!useCustomSleep) {
      timerId = setTimeout(() => {
        if (settled) return;
        settled = true;
        timerId = null;
        signal?.removeEventListener('abort', onAbort);
        if (signal?.aborted) {
          reject(createAbortError());
        } else {
          resolve();
        }
      }, ms);
      return;
    }

    Promise.resolve(sleepImpl(ms))
      .then(() => {
        if (settled) return;
        settled = true;
        signal?.removeEventListener('abort', onAbort);
        if (signal?.aborted) {
          reject(createAbortError());
        } else {
          resolve();
        }
      })
      .catch((err) => {
        if (settled) return;
        settled = true;
        signal?.removeEventListener('abort', onAbort);
        reject(err);
      });
  });
}

/**
 * Execute a JSON fetch with per-attempt AbortController timeout,
 * exponential backoff retries for transient errors, and optional response validation.
 */
export async function fetchJsonWithRetry(url, options = {}) {
  const {
    timeoutMs = 10000,
    maxRetries = 3,
    baseDelayMs = 800,
    maxDelayMs = 8000,
    signal,
    validate,
    fetchImpl = fetch,
    sleepImpl = defaultSleep,
    onRetry,
    fetchOptions = {},
  } = options;

  if (signal?.aborted) {
    throw createAbortError(0);
  }

  for (let attempt = 1; attempt <= maxRetries + 1; attempt += 1) {
    const attemptController = new AbortController();
    let timedOut = false;
    let externalAborted = false;

    const onExternalAbort = () => {
      externalAborted = true;
      attemptController.abort();
    };

    if (signal) {
      signal.addEventListener('abort', onExternalAbort, { once: true });
    }

    const timeoutId = setTimeout(() => {
      timedOut = true;
      attemptController.abort();
    }, timeoutMs);

    try {
      const response = await fetchImpl(url, {
        ...fetchOptions,
        signal: attemptController.signal,
      });

      if (!response.ok) {
        clearTimeout(timeoutId);
        throw new ApiError(`HTTP error! status: ${response.status}`, {
          code: 'HTTP',
          status: response.status,
          retryable: isRetryableStatus(response.status),
          attempt,
        });
      }

      let data;
      try {
        data = await response.json();
      } catch (parseErr) {
        clearTimeout(timeoutId);
        throw new ApiError('Invalid JSON response from server', {
          code: 'INVALID_RESPONSE',
          status: response.status,
          retryable: false,
          attempt,
          cause: parseErr,
        });
      }

      clearTimeout(timeoutId);

      if (typeof validate === 'function') {
        try {
          return validate(data);
        } catch (validationErr) {
          if (validationErr instanceof ApiError) {
            validationErr.attempt = attempt;
            throw validationErr;
          }
          throw new ApiError(validationErr?.message || 'Response validation failed', {
            code: 'INVALID_RESPONSE',
            status: response.status,
            retryable: false,
            attempt,
            cause: validationErr,
          });
        }
      }

      return data;
    } catch (err) {
      let apiErr;

      if (externalAborted || signal?.aborted || err?.code === 'ABORTED') {
        throw createAbortError(attempt);
      } else if (timedOut) {
        apiErr = new ApiError(`Request timed out after ${timeoutMs}ms`, {
          code: 'TIMEOUT',
          status: null,
          retryable: true,
          attempt,
          cause: err,
        });
      } else if (err instanceof ApiError) {
        apiErr = err;
      } else {
        apiErr = new ApiError(err?.message || 'Network request failed', {
          code: 'NETWORK',
          status: null,
          retryable: true,
          attempt,
          cause: err,
        });
      }

      if (!isRetryableError(apiErr) || attempt > maxRetries) {
        throw apiErr;
      }

      const expDelay = Math.min(maxDelayMs, baseDelayMs * 2 ** (attempt - 1));
      const jitterFactor = 0.8 + Math.random() * 0.4;
      const delayMs = Math.round(expDelay * jitterFactor);

      onRetry?.({
        attempt,
        maxRetries,
        delayMs,
        error: apiErr,
      });

      clearTimeout(timeoutId);
      await sleepWithAbort(delayMs, signal, sleepImpl);
    } finally {
      clearTimeout(timeoutId);
      if (signal) {
        signal.removeEventListener('abort', onExternalAbort);
      }
    }
  }

  throw new ApiError('Exhausted retries', { code: 'NETWORK', retryable: false });
}

const inFlightRequests = new Map();

/**
 * Deduplicate concurrent requests sharing the same key.
 * Uses reference counting so aborting one caller does not cancel active sibling callers,
 * while aborting all callers cancels the shared underlying request.
 * Also fans out retry notifications to all active callers via onRetry.
 */
export function dedupeInFlight(key, factory, optionsOrSignal) {
  const isSignalOnly =
    optionsOrSignal &&
    typeof optionsOrSignal === 'object' &&
    'aborted' in optionsOrSignal &&
    !('signal' in optionsOrSignal) &&
    !('onRetry' in optionsOrSignal);

  const signal = isSignalOnly ? optionsOrSignal : optionsOrSignal?.signal;
  const onRetry = isSignalOnly ? undefined : optionsOrSignal?.onRetry;

  if (signal?.aborted) {
    return Promise.reject(createAbortError(0));
  }

  let entry = inFlightRequests.get(key);
  if (!entry) {
    const controller = new AbortController();
    const retryListeners = new Set();
    entry = {
      controller,
      activeListeners: 0,
      retryListeners,
      settled: false,
      promise: null,
    };

    const emitRetry = (info) => {
      for (const listener of retryListeners) {
        try {
          listener(info);
        } catch {
          // Ignore listener errors
        }
      }
    };

    let rawPromise;
    try {
      rawPromise = Promise.resolve(factory(controller.signal, emitRetry));
    } catch (syncErr) {
      rawPromise = Promise.reject(syncErr);
    }

    entry.promise = rawPromise.finally(() => {
      entry.settled = true;
      entry.retryListeners.clear();
      if (inFlightRequests.get(key) === entry) {
        inFlightRequests.delete(key);
      }
    });

    inFlightRequests.set(key, entry);
  }

  entry.activeListeners += 1;
  if (typeof onRetry === 'function') {
    entry.retryListeners.add(onRetry);
  }

  if (!signal) {
    return entry.promise.finally(() => {
      entry.activeListeners = Math.max(0, entry.activeListeners - 1);
      if (typeof onRetry === 'function') {
        entry.retryListeners.delete(onRetry);
      }
    });
  }

  return new Promise((resolve, reject) => {
    let done = false;

    const cleanup = () => {
      signal.removeEventListener('abort', onAbort);
      if (typeof onRetry === 'function') {
        entry.retryListeners.delete(onRetry);
      }
    };

    const onAbort = () => {
      if (done) return;
      done = true;
      cleanup();
      entry.activeListeners = Math.max(0, entry.activeListeners - 1);
      if (entry.activeListeners === 0 && !entry.settled) {
        if (inFlightRequests.get(key) === entry) {
          inFlightRequests.delete(key);
        }
        entry.controller.abort();
      }
      reject(createAbortError(0));
    };

    signal.addEventListener('abort', onAbort, { once: true });

    entry.promise.then(
      (value) => {
        if (done) return;
        done = true;
        cleanup();
        entry.activeListeners = Math.max(0, entry.activeListeners - 1);
        resolve(value);
      },
      (err) => {
        if (done) return;
        done = true;
        cleanup();
        entry.activeListeners = Math.max(0, entry.activeListeners - 1);
        reject(err);
      },
    );
  });
}

/**
 * Validate products API payload. Preserves genuine empty array [] as valid.
 */
export function validateProductsResponse(data) {
  const list = Array.isArray(data)
    ? data
    : data && typeof data === 'object' && Array.isArray(data.products)
      ? data.products
      : null;

  if (!list) {
    throw new ApiError('Invalid products payload: expected an array', {
      code: 'INVALID_RESPONSE',
      retryable: false,
    });
  }

  for (let i = 0; i < list.length; i += 1) {
    const item = list[i];
    if (!item || typeof item !== 'object' || item.id === undefined || item.id === null) {
      throw new ApiError(`Invalid product item at index ${i}`, {
        code: 'INVALID_RESPONSE',
        retryable: false,
      });
    }
  }

  return list;
}

/**
 * Validate sections API payload.
 */
export function validateSectionsResponse(data) {
  if (!Array.isArray(data)) {
    throw new ApiError('Invalid sections payload: expected an array', {
      code: 'INVALID_RESPONSE',
      retryable: false,
    });
  }

  for (let i = 0; i < data.length; i += 1) {
    const item = data[i];
    if (!item || typeof item !== 'object' || item.id === undefined || item.id === null) {
      throw new ApiError(`Invalid section item at index ${i}`, {
        code: 'INVALID_RESPONSE',
        retryable: false,
      });
    }
  }

  return data;
}

/**
 * Validate badges API payload.
 */
export function validateBadgesResponse(data) {
  if (!Array.isArray(data)) {
    throw new ApiError('Invalid badges payload: expected an array', {
      code: 'INVALID_RESPONSE',
      retryable: false,
    });
  }

  for (let i = 0; i < data.length; i += 1) {
    const item = data[i];
    if (!item || typeof item !== 'object') {
      throw new ApiError(`Invalid badge item at index ${i}`, {
        code: 'INVALID_RESPONSE',
        retryable: false,
      });
    }
  }

  return data;
}
