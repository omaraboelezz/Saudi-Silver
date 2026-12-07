/**
 * API Utility Functions
 * Handles all API calls to the backend with resilient retry, deduplication,
 * response validation, and JWT Authentication for admin actions.
 */

import {
  API_BASE_URL,
  ApiError,
  isRetryableError,
  fetchJsonWithRetry,
  dedupeInFlight,
  validateProductsResponse,
  validateSectionsResponse,
  validateBadgesResponse,
} from './apiClient';

export { API_BASE_URL, ApiError, isRetryableError };

export interface PublicFetchOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  maxRetries?: number;
  onRetry?: (info: {
    attempt: number;
    maxRetries: number;
    delayMs: number;
    error: ApiError;
  }) => void;
}

const parseErrorMessage = async (response: Response | undefined, fallback: string) => {
  if (!response) return fallback;
  try {
    const errorData = await response.json();
    return errorData?.error || errorData?.message || fallback;
  } catch {
    return fallback;
  }
};

/**
 * Helper function to make authenticated API calls (for admin only)
 */
export const fetchWithAuth = async (url: string, options: RequestInit = {}) => {
  const token =
    localStorage.getItem('accessToken') ||
    localStorage.getItem('adminToken') ||
    localStorage.getItem('token');

  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, { ...options, headers });

  if (response.status === 401) {
    const refreshToken = localStorage.getItem('refreshToken');

    if (refreshToken) {
      try {
        const refreshResponse = await fetch(`${API_BASE_URL}/accounts/refresh/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh: refreshToken }),
        });
        if (refreshResponse.ok) {
          const data = await refreshResponse.json();
          localStorage.setItem('accessToken', data.access);

          headers['Authorization'] = `Bearer ${data.access}`;
          return await fetch(url, { ...options, headers });
        } else {
          localStorage.removeItem('accessToken');
          localStorage.removeItem('refreshToken');
        }
      } catch (error) {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        throw error;
      }
    } else {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
    }
  }

  return response;
};

/**
 * Fetch all products from the backend (public - no auth needed).
 * Deduplicates concurrent callers, validates shape, and retries transient failures.
 * Throws ApiError on failure so callers can distinguish empty [] from errors.
 */
export const fetchProducts = async (options: PublicFetchOptions = {}) => {
  return dedupeInFlight(
    'GET:/products/',
    (sharedSignal, emitRetry) =>
      fetchJsonWithRetry(`${API_BASE_URL}/products/`, {
        timeoutMs: options.timeoutMs ?? 10000,
        maxRetries: options.maxRetries ?? 3,
        signal: sharedSignal,
        onRetry: emitRetry,
        validate: validateProductsResponse,
      }),
    { signal: options.signal, onRetry: options.onRetry },
  );
};

/**
 * Fetch all sections from the backend (public - no auth needed).
 * Deduplicates concurrent callers, validates shape, and retries transient failures.
 */
export const fetchSections = async (options: PublicFetchOptions = {}) => {
  return dedupeInFlight(
    'GET:/sections/',
    (sharedSignal, emitRetry) =>
      fetchJsonWithRetry(`${API_BASE_URL}/sections/`, {
        timeoutMs: options.timeoutMs ?? 10000,
        maxRetries: options.maxRetries ?? 3,
        signal: sharedSignal,
        onRetry: emitRetry,
        validate: validateSectionsResponse,
      }),
    { signal: options.signal, onRetry: options.onRetry },
  );
};

/**
 * Fetch all badges from the backend (public - no auth needed).
 */
export const fetchBadges = async (options: PublicFetchOptions = {}) => {
  return dedupeInFlight(
    'GET:/badges/',
    (sharedSignal, emitRetry) =>
      fetchJsonWithRetry(`${API_BASE_URL}/badges/`, {
        timeoutMs: options.timeoutMs ?? 10000,
        maxRetries: options.maxRetries ?? 2,
        signal: sharedSignal,
        onRetry: emitRetry,
        validate: validateBadgesResponse,
      }),
    { signal: options.signal, onRetry: options.onRetry },
  );
};

/**
 * Add a new product to the backend (admin only)
 */
export const addProduct = async (productData: any) => {
  const response = await fetchWithAuth(`${API_BASE_URL}/products/`, {
    method: 'POST',
    body: productData instanceof FormData ? productData : JSON.stringify(productData),
  });

  if (!response || !response.ok) {
    throw new Error(await parseErrorMessage(response, 'Failed to add product'));
  }

  return await response.json();
};

/**
 * Update an existing product (admin only)
 */
export const updateProduct = async (id: number, productData: any) => {
  const response = await fetchWithAuth(`${API_BASE_URL}/products/${id}/`, {
    method: 'PATCH',
    body: productData instanceof FormData ? productData : JSON.stringify(productData),
  });

  if (!response || !response.ok) {
    throw new Error(await parseErrorMessage(response, 'Failed to update product'));
  }

  return await response.json();
};

/**
 * Delete a product (admin only)
 */
export const deleteProduct = async (id: number) => {
  const response = await fetchWithAuth(`${API_BASE_URL}/products/${id}/`, {
    method: 'DELETE',
  });

  if (!response || !response.ok) {
    throw new Error('Failed to delete product');
  }
};

/**
 * Add a new section (admin only)
 */
export const addSection = async (sectionData: any) => {
  const response = await fetchWithAuth(`${API_BASE_URL}/sections/`, {
    method: 'POST',
    body: JSON.stringify(sectionData),
  });

  if (!response || !response.ok) {
    throw new Error(await parseErrorMessage(response, 'Failed to add section'));
  }

  return await response.json();
};

/**
 * Update an existing section (admin only)
 */
export const updateSection = async (id: number, sectionData: any) => {
  const response = await fetchWithAuth(`${API_BASE_URL}/sections/${id}/`, {
    method: 'PATCH',
    body: JSON.stringify(sectionData),
  });

  if (!response || !response.ok) {
    throw new Error(await parseErrorMessage(response, 'Failed to update section'));
  }

  return await response.json();
};

/**
 * Delete a section (admin only)
 */
export const deleteSection = async (id: number) => {
  const response = await fetchWithAuth(`${API_BASE_URL}/sections/${id}/`, {
    method: 'DELETE',
  });

  if (!response || !response.ok) {
    throw new Error('Failed to delete section');
  }
};

/**
 * Fetch metal prices (public)
 */
export const fetchMetalPrices = async (options: PublicFetchOptions = {}) => {
  try {
    return await fetchJsonWithRetry(`${API_BASE_URL}/metal-prices/`, {
      timeoutMs: options.timeoutMs ?? 10000,
      maxRetries: options.maxRetries ?? 1,
      signal: options.signal,
    });
  } catch {
    return null;
  }
};

/**
 * Update metal prices (admin only)
 */
export const updateMetalPrices = async (pricesData: {
  gold_price_per_gram?: number;
  silver_price_per_gram?: number;
}) => {
  const response = await fetchWithAuth(`${API_BASE_URL}/metal-prices/`, {
    method: 'PUT',
    body: JSON.stringify(pricesData),
  });

  if (!response || !response.ok) {
    throw new Error(await parseErrorMessage(response, 'Failed to update metal prices'));
  }

  return await response.json();
};
