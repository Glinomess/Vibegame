import { apiFetch, apiGet, apiPost, apiPut, apiDelete, apiUpload, ApiError, ApiRequestConfig } from './api';
import { retryWithBackoff } from './error-handling';

/**
 * Common API operation types
 */
export type ApiOperation = 
  | 'fetch-packs'
  | 'create-room'
  | 'join-room'
  | 'submit-answer'
  | 'upload-media'
  | 'fetch-room'
  | 'fetch-questions'
  | 'update-score'
  | 'start-round'
  | 'finish-round';

/**
 * Standard API context
 */
export interface ApiContext {
  operation: ApiOperation;
  component: string;
  userId?: string;
  roomId?: string;
  roundId?: string;
}

/**
 * Standard retry configuration for different operation types
 */
export const RETRY_CONFIGS: Record<ApiOperation, ApiRequestConfig['retryConfig']> = {
  'fetch-packs': { maxAttempts: 3, baseDelay: 1000, maxDelay: 5000 },
  'create-room': { maxAttempts: 2, baseDelay: 1000, maxDelay: 3000 },
  'join-room': { maxAttempts: 3, baseDelay: 1000, maxDelay: 5000 },
  'submit-answer': { maxAttempts: 3, baseDelay: 500, maxDelay: 2000 },
  'upload-media': { maxAttempts: 2, baseDelay: 2000, maxDelay: 10000 },
  'fetch-room': { maxAttempts: 3, baseDelay: 1000, maxDelay: 5000 },
  'fetch-questions': { maxAttempts: 3, baseDelay: 1000, maxDelay: 5000 },
  'update-score': { maxAttempts: 2, baseDelay: 500, maxDelay: 2000 },
  'start-round': { maxAttempts: 2, baseDelay: 1000, maxDelay: 3000 },
  'finish-round': { maxAttempts: 2, baseDelay: 1000, maxDelay: 3000 },
};

/**
 * Get standard retry config for operation
 */
export function getRetryConfig(operation: ApiOperation): ApiRequestConfig['retryConfig'] {
  return RETRY_CONFIGS[operation] || { maxAttempts: 3, baseDelay: 1000, maxDelay: 5000 };
}

/**
 * Create standard API context
 */
export function createApiContext(
  operation: ApiOperation,
  component: string,
  additionalContext: Partial<ApiContext> = {}
): ApiContext {
  return {
    operation,
    component,
    ...additionalContext,
  };
}

/**
 * Enhanced API fetch with standard context and retry
 */
export async function apiFetchWithContext<T = unknown>(
  path: string,
  context: ApiContext,
  config: Omit<ApiRequestConfig, 'context' | 'retryConfig'> = {}
): Promise<T> {
  const retryConfig = getRetryConfig(context.operation);
  
  return apiFetch<T>(path, {
    ...config,
    context,
    retryConfig,
  });
}

/**
 * Enhanced GET with standard context
 */
export async function apiGetWithContext<T = unknown>(
  path: string,
  context: ApiContext,
  config: Omit<ApiRequestConfig, 'method' | 'body' | 'context' | 'retryConfig'> = {}
): Promise<T> {
  return apiFetchWithContext<T>(path, context, { ...config, method: 'GET' });
}

/**
 * Enhanced POST with standard context
 */
export async function apiPostWithContext<T = unknown>(
  path: string,
  data: unknown,
  context: ApiContext,
  config: Omit<ApiRequestConfig, 'method' | 'context' | 'retryConfig'> = {}
): Promise<T> {
  return apiFetchWithContext<T>(path, context, {
    ...config,
    method: 'POST',
    body: data ? JSON.stringify(data) : undefined,
  });
}

/**
 * Enhanced PUT with standard context
 */
export async function apiPutWithContext<T = unknown>(
  path: string,
  data: unknown,
  context: ApiContext,
  config: Omit<ApiRequestConfig, 'method' | 'context' | 'retryConfig'> = {}
): Promise<T> {
  return apiFetchWithContext<T>(path, context, {
    ...config,
    method: 'PUT',
    body: data ? JSON.stringify(data) : undefined,
  });
}

/**
 * Enhanced DELETE with standard context
 */
export async function apiDeleteWithContext<T = unknown>(
  path: string,
  context: ApiContext,
  config: Omit<ApiRequestConfig, 'method' | 'body' | 'context' | 'retryConfig'> = {}
): Promise<T> {
  return apiFetchWithContext<T>(path, context, { ...config, method: 'DELETE' });
}

/**
 * Enhanced upload with standard context
 */
export async function apiUploadWithContext<T = unknown>(
  path: string,
  file: File,
  context: ApiContext,
  config: Omit<ApiRequestConfig, 'method' | 'body' | 'headers' | 'context' | 'retryConfig'> = {}
): Promise<T> {
  const formData = new FormData();
  formData.append('file', file);

  return apiFetchWithContext<T>(path, context, {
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
 * Wrapper for API calls with automatic error handling and retry
 */
export async function withApiRetry<T>(
  apiCall: () => Promise<T>,
  context: ApiContext,
  customRetryConfig?: ApiRequestConfig['retryConfig']
): Promise<T> {
  const retryConfig = customRetryConfig || getRetryConfig(context.operation);
  
  return retryWithBackoff(
    apiCall,
    {
      operation: context.operation,
      component: context.component,
      userId: context.userId,
      roomId: context.roomId,
      timestamp: Date.now(),
      retryCount: 0,
    },
    retryConfig
  );
}

/**
 * Common error handling for API operations
 */
export function handleApiError(error: unknown, context: ApiContext): never {
  if (error instanceof ApiError) {
    // Log error with context
    console.error(`API Error in ${context.operation}:`, {
      status: error.status,
      message: error.message,
      body: error.body,
      context,
    });
    throw error;
  }
  
  // Handle non-API errors
  const message = error instanceof Error ? error.message : 'Unknown error';
  console.error(`Non-API Error in ${context.operation}:`, { message, context });
  
  throw new ApiError(
    message,
    0,
    null,
    false
  );
}

/**
 * Safe API call wrapper that handles errors gracefully
 */
export async function safeApiCall<T>(
  apiCall: () => Promise<T>,
  context: ApiContext,
  fallback?: T
): Promise<T | undefined> {
  try {
    return await apiCall();
  } catch (error) {
    console.error(`Safe API call failed for ${context.operation}:`, error);
    return fallback;
  }
}

/**
 * Batch API calls with individual error handling
 */
export async function batchApiCalls<T>(
  calls: Array<() => Promise<T>>,
  context: ApiContext
): Promise<Array<T | Error>> {
  const results = await Promise.allSettled(calls);
  
  return results.map((result, index) => {
    if (result.status === 'fulfilled') {
      return result.value;
    } else {
      console.error(`Batch API call ${index} failed for ${context.operation}:`, result.reason);
      return result.reason instanceof Error ? result.reason : new Error(String(result.reason));
    }
  });
}

/**
 * Paginated API call helper
 */
export async function fetchPaginated<T>(
  path: string,
  context: ApiContext,
  page: number = 1,
  limit: number = 20,
  additionalParams: Record<string, string> = {}
): Promise<{ data: T[]; total: number; pages: number; currentPage: number }> {
  const params = new URLSearchParams({
    page: page.toString(),
    limit: limit.toString(),
    ...additionalParams,
  });
  
  const fullPath = `${path}?${params.toString()}`;
  return apiGetWithContext<{ data: T[]; total: number; pages: number; currentPage: number }>(
    fullPath,
    context
  );
}

/**
 * Search API call helper
 */
export async function searchApi<T>(
  path: string,
  query: string,
  context: ApiContext,
  filters: Record<string, string> = {}
): Promise<{ results: T[]; total: number }> {
  const params = new URLSearchParams({
    q: query,
    ...filters,
  });
  
  const fullPath = `${path}?${params.toString()}`;
  return apiGetWithContext<{ results: T[]; total: number }>(fullPath, context);
}
