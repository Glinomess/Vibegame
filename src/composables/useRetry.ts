/**
 * Composable for retry logic with UI feedback
 * Provides reactive state for retry operations and user feedback
 */

import { ref, reactive, onUnmounted } from 'vue';
import { retryWithBackoff, RetryConfig, ErrorContext } from '@/utils/error-handling';

export interface RetryState {
  isRetrying: boolean;
  attempt: number;
  maxAttempts: number;
  lastError: string | null;
  nextRetryIn: number | null;
  canRetry: boolean;
}

export interface RetryOptions {
  retryConfig?: Partial<RetryConfig>;
  onRetry?: (attempt: number, error: Error) => void;
  onSuccess?: () => void;
  onFailure?: (error: Error) => void;
  showUI?: boolean;
}

export function useRetry(options: RetryOptions = {}) {
  const {
    retryConfig = {},
    onRetry,
    onSuccess,
    onFailure,
    showUI = true,
  } = options;

  const state = reactive<RetryState>({
    isRetrying: false,
    attempt: 0,
    maxAttempts: retryConfig.maxAttempts || 3,
    lastError: null,
    nextRetryIn: null,
    canRetry: true,
  });

  let retryTimeout: number | null = null;
  let countdownInterval: number | null = null;

  /**
   * Execute a function with retry logic
   */
  async function executeWithRetry<T>(
    fn: () => Promise<T>,
    context: Partial<ErrorContext> = {}
  ): Promise<T> {
    const fullContext: ErrorContext = {
      operation: 'retry-operation',
      timestamp: Date.now(),
      retryCount: 0,
      ...context,
    };

    state.isRetrying = true;
    state.attempt = 0;
    state.lastError = null;
    state.canRetry = true;

    try {
      const result = await retryWithBackoff(
        fn,
        fullContext,
        retryConfig
      );

      // Success
      state.isRetrying = false;
      state.attempt = 0;
      state.lastError = null;
      state.nextRetryIn = null;
      state.canRetry = true;

      onSuccess?.();
      return result;
    } catch (error) {
      // Failure
      state.isRetrying = false;
      state.lastError = error instanceof Error ? error.message : 'Unknown error';
      state.canRetry = false;

      onFailure?.(error as Error);
      throw error;
    }
  }

  /**
   * Start retry with countdown
   */
  function startRetryWithCountdown(
    fn: () => Promise<any>,
    context: Partial<ErrorContext> = {},
    delay: number = 1000
  ) {
    if (retryTimeout) {
      clearTimeout(retryTimeout);
    }
    if (countdownInterval) {
      clearInterval(countdownInterval);
    }

    state.nextRetryIn = delay;
    state.canRetry = true;

    // Start countdown
    countdownInterval = setInterval(() => {
      if (state.nextRetryIn && state.nextRetryIn > 0) {
        state.nextRetryIn -= 100;
      } else {
        if (countdownInterval) {
          clearInterval(countdownInterval);
          countdownInterval = null;
        }
        state.nextRetryIn = null;
      }
    }, 100);

    // Execute after delay
    retryTimeout = setTimeout(async () => {
      try {
        await executeWithRetry(fn, context);
      } catch (error) {
        // Error handling is done in executeWithRetry
      }
    }, delay);
  }

  /**
   * Cancel retry operation
   */
  function cancelRetry() {
    if (retryTimeout) {
      clearTimeout(retryTimeout);
      retryTimeout = null;
    }
    if (countdownInterval) {
      clearInterval(countdownInterval);
      countdownInterval = null;
    }

    state.isRetrying = false;
    state.nextRetryIn = null;
    state.canRetry = false;
  }

  /**
   * Reset retry state
   */
  function resetRetry() {
    cancelRetry();
    state.attempt = 0;
    state.lastError = null;
    state.canRetry = true;
  }

  /**
   * Manual retry
   */
  function retry(fn: () => Promise<any>, context: Partial<ErrorContext> = {}) {
    if (!state.canRetry) return;
    
    resetRetry();
    executeWithRetry(fn, context);
  }

  // Listen for retry events
  const handleRetryEvent = (event: CustomEvent) => {
    const { attempt, maxAttempts, delay, error } = event.detail;
    
    state.attempt = attempt;
    state.maxAttempts = maxAttempts;
    state.lastError = error;
    state.nextRetryIn = delay;
    
    onRetry?.(attempt, new Error(error));
  };

  const handleRetrySuccess = () => {
    state.isRetrying = false;
    state.attempt = 0;
    state.lastError = null;
    state.nextRetryIn = null;
    state.canRetry = true;
    
    onSuccess?.();
  };

  const handleRetryFailure = (event: CustomEvent) => {
    state.isRetrying = false;
    state.lastError = event.detail.finalError?.message || 'Retry failed';
    state.canRetry = false;
    
    onFailure?.(event.detail.finalError || new Error('Retry failed'));
  };

  // Set up event listeners
  if (showUI) {
    window.addEventListener('retryAttempt', handleRetryEvent as EventListener);
    window.addEventListener('wsReconnected', handleRetrySuccess as EventListener);
    window.addEventListener('wsReconnectFailed', handleRetryFailure as EventListener);
  }

  // Cleanup on unmount
  onUnmounted(() => {
    cancelRetry();
    
    if (showUI) {
      window.removeEventListener('retryAttempt', handleRetryEvent as EventListener);
      window.removeEventListener('wsReconnected', handleRetrySuccess as EventListener);
      window.removeEventListener('wsReconnectFailed', handleRetryFailure as EventListener);
    }
  });

  return {
    state,
    executeWithRetry,
    startRetryWithCountdown,
    cancelRetry,
    resetRetry,
    retry,
  };
}

/**
 * Composable for WebSocket retry operations
 */
export function useWSRetry(options: RetryOptions = {}) {
  const retry = useRetry({
    ...options,
    retryConfig: {
      maxAttempts: 5,
      baseDelay: 1000,
      maxDelay: 30000,
      backoffMultiplier: 2,
      jitter: true,
      ...options.retryConfig,
    },
  });

  return retry;
}

/**
 * Composable for API retry operations
 */
export function useAPIRetry(options: RetryOptions = {}) {
  const retry = useRetry({
    ...options,
    retryConfig: {
      maxAttempts: 3,
      baseDelay: 1000,
      maxDelay: 10000,
      backoffMultiplier: 2,
      jitter: true,
      ...options.retryConfig,
    },
  });

  return retry;
}

/**
 * Composable for media retry operations
 */
export function useMediaRetry(options: RetryOptions = {}) {
  const retry = useRetry({
    ...options,
    retryConfig: {
      maxAttempts: 2,
      baseDelay: 500,
      maxDelay: 5000,
      backoffMultiplier: 2,
      jitter: true,
      ...options.retryConfig,
    },
  });

  return retry;
}
