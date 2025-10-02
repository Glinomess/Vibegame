// Enhanced Error Handling System with Exponential Retry
export interface RetryConfig {
  maxAttempts: number;
  baseDelay: number;
  maxDelay: number;
  backoffMultiplier: number;
  jitter: boolean;
}

export interface ErrorContext {
  operation: string;
  component?: string;
  userId?: string;
  roomId?: string;
  roundId?: string;
  timestamp: number;
  retryCount: number;
  lastError?: Error;
}

export interface RetryableError extends Error {
  isRetryable: boolean;
  retryAfter?: number;
  context?: ErrorContext;
  originalError?: Error;
}

// Default retry configuration
const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxAttempts: 5,
  baseDelay: 1000, // 1 second
  maxDelay: 30000, // 30 seconds
  backoffMultiplier: 2,
  jitter: true,
};

// Error types that should be retried
const RETRYABLE_ERROR_TYPES = [
  'NetworkError',
  'TimeoutError',
  'ConnectionError',
  'ServerError',
  'RateLimitError',
];

// Error types that should not be retried
const NON_RETRYABLE_ERROR_TYPES = [
  'ValidationError',
  'AuthenticationError',
  'AuthorizationError',
  'NotFoundError',
  'BadRequestError',
];

/**
 * Check if an error is retryable
 */
export function isRetryableError(error: Error): boolean {
  if (error instanceof TypeError && error.message.includes('fetch')) {
    return true; // Network errors
  }
  
  if (error.message.includes('timeout')) {
    return true; // Timeout errors
  }
  
  if (error.message.includes('connection')) {
    return true; // Connection errors
  }
  
  if (error.message.includes('rate limit') || error.message.includes('429')) {
    return true; // Rate limit errors
  }
  
  if (error.message.includes('500') || error.message.includes('502') || error.message.includes('503')) {
    return true; // Server errors
  }
  
  // Check against known retryable types
  return RETRYABLE_ERROR_TYPES.some(type => 
    error.constructor.name.includes(type) || error.message.includes(type)
  );
}

/**
 * Check if an error should not be retried
 */
export function isNonRetryableError(error: Error): boolean {
  if (error.message.includes('400') || error.message.includes('401') || error.message.includes('403') || error.message.includes('404')) {
    return true; // Client errors
  }
  
  return NON_RETRYABLE_ERROR_TYPES.some(type => 
    error.constructor.name.includes(type) || error.message.includes(type)
  );
}

/**
 * Calculate delay for exponential backoff with jitter
 */
export function calculateRetryDelay(attempt: number, config: RetryConfig): number {
  const exponentialDelay = config.baseDelay * Math.pow(config.backoffMultiplier, attempt - 1);
  const cappedDelay = Math.min(exponentialDelay, config.maxDelay);
  
  if (config.jitter) {
    // Add jitter to prevent thundering herd
    const jitterAmount = cappedDelay * 0.1; // 10% jitter
    const jitter = (Math.random() - 0.5) * 2 * jitterAmount;
    return Math.max(0, cappedDelay + jitter);
  }
  
  return cappedDelay;
}

/**
 * Retry a function with exponential backoff
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  context: ErrorContext,
  config: Partial<RetryConfig> = {}
): Promise<T> {
  const retryConfig = { ...DEFAULT_RETRY_CONFIG, ...config };
  let lastError: Error | null = null;
  
  for (let attempt = 1; attempt <= retryConfig.maxAttempts; attempt++) {
    try {
      const result = await fn();
      
      // Success - reset retry count in context
      context.retryCount = 0;
      context.lastError = undefined;
      
      return result;
    } catch (error) {
      lastError = error as Error;
      context.retryCount = attempt;
      context.lastError = lastError;
      
      // Check if error should not be retried
      if (isNonRetryableError(lastError)) {
        throw lastError;
      }
      
      // Check if error is retryable
      if (!isRetryableError(lastError)) {
        throw lastError;
      }
      
      // If this was the last attempt, throw the error
      if (attempt === retryConfig.maxAttempts) {
        throw lastError;
      }
      
      // Calculate delay and wait
      const delay = calculateRetryDelay(attempt, retryConfig);
      
      // Emit retry event for UI feedback
      window.dispatchEvent(new CustomEvent('retryAttempt', {
        detail: {
          context,
          attempt,
          maxAttempts: retryConfig.maxAttempts,
          delay,
          error: lastError.message,
        }
      }));
      
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  throw lastError || new Error('Retry failed');
}

/**
 * Create a retryable error
 */
export function createRetryableError(
  message: string,
  originalError?: Error,
  retryAfter?: number
): RetryableError {
  const error = new Error(message) as RetryableError;
  error.isRetryable = true;
  error.retryAfter = retryAfter;
  if (originalError) {
    error.originalError = originalError;
  }
  return error;
}

/**
 * Enhanced fetch with retry logic
 */
export async function fetchWithRetry(
  url: string,
  options: RequestInit = {},
  context: Partial<ErrorContext> = {},
  retryConfig: Partial<RetryConfig> = {}
): Promise<Response> {
  const fullContext: ErrorContext = {
    operation: 'fetch',
    timestamp: Date.now(),
    retryCount: 0,
    ...context,
  };
  
  return retryWithBackoff(async () => {
    const response = await fetch(url, options);
    
    if (!response.ok) {
      const error = new Error(`HTTP ${response.status}: ${response.statusText}`);
      
      // Handle rate limiting
      if (response.status === 429) {
        const retryAfter = response.headers.get('Retry-After');
        throw createRetryableError(
          'Rate limited',
          error,
          retryAfter ? parseInt(retryAfter) * 1000 : undefined
        );
      }
      
      // Handle server errors
      if (response.status >= 500) {
        throw createRetryableError('Server error', error);
      }
      
      // Handle client errors (don't retry)
      if (response.status >= 400) {
        throw error;
      }
    }
    
    return response;
  }, fullContext, retryConfig);
}

/**
 * WebSocket reconnection with exponential backoff
 */
export function createWSReconnectionHandler(
  connectFn: () => void,
  context: Partial<ErrorContext> = {}
) {
  const fullContext: ErrorContext = {
    operation: 'websocket-reconnect',
    timestamp: Date.now(),
    retryCount: 0,
    ...context,
  };
  
  let reconnectTimeout: number | null = null;
  let isReconnecting = false;
  
  const attemptReconnect = async (attempt: number = 1) => {
    if (isReconnecting) return;
    
    isReconnecting = true;
    fullContext.retryCount = attempt;
    
    try {
      connectFn();
      
      // Success - reset state
      fullContext.retryCount = 0;
      fullContext.lastError = undefined;
      isReconnecting = false;
      
      // Emit success event
      window.dispatchEvent(new CustomEvent('wsReconnected', {
        detail: { context: fullContext, attempt }
      }));
      
    } catch (error) {
      fullContext.lastError = error as Error;
      
      // Emit retry event
      window.dispatchEvent(new CustomEvent('wsRetryAttempt', {
        detail: {
          context: fullContext,
          attempt,
          error: (error as Error).message,
        }
      }));
      
      if (attempt < DEFAULT_RETRY_CONFIG.maxAttempts) {
        const delay = calculateRetryDelay(attempt, DEFAULT_RETRY_CONFIG);
        
        reconnectTimeout = setTimeout(() => {
          isReconnecting = false;
          attemptReconnect(attempt + 1);
        }, delay);
      } else {
        // Max attempts reached
        isReconnecting = false;
        window.dispatchEvent(new CustomEvent('wsReconnectFailed', {
          detail: { context: fullContext, finalError: error }
        }));
      }
    }
  };
  
  return {
    start: () => attemptReconnect(),
    stop: () => {
      if (reconnectTimeout) {
        clearTimeout(reconnectTimeout);
        reconnectTimeout = null;
      }
      isReconnecting = false;
    },
    isReconnecting: () => isReconnecting,
  };
}
