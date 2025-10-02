import { fetchWithRetry, createRetryableError, isRetryableError, isNonRetryableError } from './error-handling';

const API_BASE = import.meta.env.VITE_API_BASE ?? '';

export class ApiError extends Error {
  status: number;
  body: unknown;
  isRetryable: boolean;
  retryAfter?: number;

  constructor(message: string, status: number, body: unknown, isRetryable: boolean = false, retryAfter?: number) {
    super(message);
    this.status = status;
    this.body = body;
    this.isRetryable = isRetryable;
    this.retryAfter = retryAfter;
  }
}

export interface ApiRequestConfig extends RequestInit {
  retryConfig?: {
    maxAttempts?: number;
    baseDelay?: number;
    maxDelay?: number;
    backoffMultiplier?: number;
    jitter?: boolean;
  };
  timeout?: number;
  context?: {
    operation?: string;
    component?: string;
    userId?: string;
    roomId?: string;
  };
}

/**
 * Enhanced API fetch with retry logic and better error handling
 */
export async function apiFetch<T = unknown>(
  path: string, 
  config: ApiRequestConfig = {}
): Promise<T> {
  const {
    retryConfig,
    timeout = 30000,
    context = {},
    ...init
  } = config;

  const url = `${API_BASE}${path}`;
  const requestConfig: RequestInit = {
    headers: {
      'Content-Type': 'application/json',
      ...init.headers,
    },
    credentials: 'include',
    ...init,
  };

  // Add timeout to request
  if (timeout > 0) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);
    requestConfig.signal = controller.signal;
    
    // Clear timeout if request completes
    const originalSignal = requestConfig.signal;
    if (originalSignal) {
      originalSignal.addEventListener('abort', () => clearTimeout(timeoutId));
    }
  }

  try {
    const response = await fetchWithRetry(
      url,
      requestConfig,
      {
        operation: context.operation || 'api-fetch',
        component: context.component,
        userId: context.userId,
        roomId: context.roomId,
        timestamp: Date.now(),
        retryCount: 0,
      },
      retryConfig
    );

    let data: unknown = null;
    const text = await response.text();
    if (text) {
      try {
        data = JSON.parse(text);
      } catch (error) {
        data = text;
      }
    }

    if (!response.ok) {
      const error = new ApiError(
        'API request failed', 
        response.status, 
        data,
        isRetryableError(new Error(`HTTP ${response.status}`)),
        response.status === 429 ? parseInt(response.headers.get('Retry-After') || '0') * 1000 : undefined
      );
      throw error;
    }

    return data as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    
    // Handle network errors, timeouts, etc.
    const apiError = new ApiError(
      error instanceof Error ? error.message : 'Unknown error',
      error instanceof Error && error.name === 'AbortError' ? 408 : 0,
      null,
      isRetryableError(error as Error)
    );
    
    throw apiError;
  }
}

/**
 * GET request with retry logic
 */
export async function apiGet<T = unknown>(
  path: string,
  config: Omit<ApiRequestConfig, 'method' | 'body'> = {}
): Promise<T> {
  return apiFetch<T>(path, { ...config, method: 'GET' });
}

/**
 * POST request with retry logic
 */
export async function apiPost<T = unknown>(
  path: string,
  data?: unknown,
  config: Omit<ApiRequestConfig, 'method'> = {}
): Promise<T> {
  return apiFetch<T>(path, {
    ...config,
    method: 'POST',
    body: data ? JSON.stringify(data) : undefined,
  });
}

/**
 * PUT request with retry logic
 */
export async function apiPut<T = unknown>(
  path: string,
  data?: unknown,
  config: Omit<ApiRequestConfig, 'method'> = {}
): Promise<T> {
  return apiFetch<T>(path, {
    ...config,
    method: 'PUT',
    body: data ? JSON.stringify(data) : undefined,
  });
}

/**
 * DELETE request with retry logic
 */
export async function apiDelete<T = unknown>(
  path: string,
  config: Omit<ApiRequestConfig, 'method' | 'body'> = {}
): Promise<T> {
  return apiFetch<T>(path, { ...config, method: 'DELETE' });
}

/**
 * Upload file with retry logic
 */
export async function apiUpload<T = unknown>(
  path: string,
  file: File,
  config: Omit<ApiRequestConfig, 'method' | 'body' | 'headers'> = {}
): Promise<T> {
  const formData = new FormData();
  formData.append('file', file);

  return apiFetch<T>(path, {
    ...config,
    method: 'POST',
    body: formData,
    headers: {
      // Don't set Content-Type for FormData, let browser set it with boundary
      ...config.headers,
    },
  });
}

/**
 * Check if an API error is retryable
 */
export function isApiErrorRetryable(error: ApiError): boolean {
  return error.isRetryable;
}

/**
 * Get retry delay for API error
 */
export function getApiErrorRetryDelay(error: ApiError): number | undefined {
  return error.retryAfter;
}

/**
 * Create a retryable API error
 */
export function createRetryableApiError(
  message: string,
  status: number,
  body: unknown,
  retryAfter?: number
): ApiError {
  return new ApiError(message, status, body, true, retryAfter);
}

/**
 * Create a non-retryable API error
 */
export function createNonRetryableApiError(
  message: string,
  status: number,
  body: unknown
): ApiError {
  return new ApiError(message, status, body, false);
}

export function toRoomCode(code: string): string {
  return code.trim().toUpperCase();
}
