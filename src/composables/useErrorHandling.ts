import { ref, computed } from 'vue';
import { ApiError } from '@/utils/api';
import { reportError, ErrorSeverity, ErrorCategory } from '@/utils/error-monitoring';

/**
 * Error types
 */
export type ErrorType = 'api' | 'network' | 'validation' | 'permission' | 'unknown';

/**
 * Error context
 */
export interface ErrorContext {
  component: string;
  operation: string;
  userId?: string;
  roomId?: string;
  roundId?: string;
  timestamp: number;
}

/**
 * Error state
 */
export interface ErrorState {
  hasError: boolean;
  errorType: ErrorType | null;
  errorMessage: string | null;
  errorDetails: any;
  errorContext: ErrorContext | null;
  retryable: boolean;
  retryAfter?: number;
}

/**
 * Error handling options
 */
export interface ErrorHandlingOptions {
  showToast?: boolean;
  logToConsole?: boolean;
  reportToMonitoring?: boolean;
  autoRetry?: boolean;
  maxRetries?: number;
  retryDelay?: number;
}

/**
 * Composable for unified error handling
 */
export function useErrorHandling(component: string, options: ErrorHandlingOptions = {}) {
  const {
    showToast = true,
    logToConsole = true,
    reportToMonitoring = true,
    autoRetry = false,
    maxRetries = 3,
    retryDelay = 1000,
  } = options;

  const errorState = ref<ErrorState>({
    hasError: false,
    errorType: null,
    errorMessage: null,
    errorDetails: null,
    errorContext: null,
    retryable: false,
    retryAfter: undefined,
  });

  const retryCount = ref(0);
  const isRetrying = ref(false);

  // Computed properties
  const hasError = computed(() => errorState.value.hasError);
  const errorMessage = computed(() => errorState.value.errorMessage);
  const errorType = computed(() => errorState.value.errorType);
  const isRetryable = computed(() => errorState.value.retryable && retryCount.value < maxRetries);
  const canRetry = computed(() => isRetryable.value && !isRetrying.value);

  /**
   * Classify error type
   */
  function classifyError(error: unknown): ErrorType {
    if (error instanceof ApiError) {
      if (error.status === 0) return 'network';
      if (error.status >= 400 && error.status < 500) return 'validation';
      if (error.status === 403 || error.status === 401) return 'permission';
      return 'api';
    }
    
    if (error instanceof Error) {
      if (error.name === 'NetworkError' || error.name === 'TypeError') return 'network';
      if (error.message.includes('validation') || error.message.includes('invalid')) return 'validation';
      if (error.message.includes('permission') || error.message.includes('unauthorized')) return 'permission';
    }
    
    return 'unknown';
  }

  /**
   * Extract user-friendly error message
   */
  function extractErrorMessage(error: unknown): string {
    if (error instanceof ApiError) {
      if (error.body && typeof error.body === 'object' && 'error' in error.body) {
        return String(error.body.error);
      }
      return error.message;
    }
    
    if (error instanceof Error) {
      return error.message;
    }
    
    return 'Произошла неизвестная ошибка';
  }

  /**
   * Create error context
   */
  function createErrorContext(operation: string, additionalContext: Partial<ErrorContext> = {}): ErrorContext {
    return {
      component,
      operation,
      timestamp: Date.now(),
      ...additionalContext,
    };
  }

  /**
   * Handle error
   */
  function handleError(
    error: unknown,
    operation: string,
    additionalContext: Partial<ErrorContext> = {}
  ) {
    const errorType = classifyError(error);
    const errorMessage = extractErrorMessage(error);
    const errorContext = createErrorContext(operation, additionalContext);
    
    const isRetryable = error instanceof ApiError ? error.isRetryable : false;
    const retryAfter = error instanceof ApiError ? error.retryAfter : undefined;

    // Update error state
    errorState.value = {
      hasError: true,
      errorType,
      errorMessage,
      errorDetails: error,
      errorContext,
      retryable: isRetryable,
      retryAfter,
    };

    // Log to console
    if (logToConsole) {
      console.error(`Error in ${component} during ${operation}:`, {
        error,
        context: errorContext,
        retryable: isRetryable,
      });
    }

    // Report to monitoring
    if (reportToMonitoring) {
      reportError(
        error instanceof Error ? error : new Error(String(error)),
        {
          component,
          operation,
          userId: errorContext.userId,
          roomId: errorContext.roomId,
          roundId: errorContext.roundId,
          timestamp: errorContext.timestamp,
          retryCount: retryCount.value,
        },
        getErrorSeverity(errorType),
        getErrorCategory(errorType)
      );
    }

    // Show toast notification
    if (showToast) {
      showErrorToast(errorMessage, errorType);
    }

    // Auto retry if enabled
    if (autoRetry && isRetryable && retryCount.value < maxRetries) {
      scheduleRetry(operation, additionalContext);
    }
  }

  /**
   * Get error severity based on type
   */
  function getErrorSeverity(errorType: ErrorType): ErrorSeverity {
    switch (errorType) {
      case 'network':
        return 'medium';
      case 'api':
        return 'high';
      case 'validation':
        return 'low';
      case 'permission':
        return 'high';
      case 'unknown':
        return 'medium';
      default:
        return 'medium';
    }
  }

  /**
   * Get error category based on type
   */
  function getErrorCategory(errorType: ErrorType): ErrorCategory {
    switch (errorType) {
      case 'network':
        return 'network';
      case 'api':
        return 'api';
      case 'validation':
        return 'validation';
      case 'permission':
        return 'security';
      case 'unknown':
        return 'unknown';
      default:
        return 'unknown';
    }
  }

  /**
   * Show error toast (placeholder - implement with your toast system)
   */
  function showErrorToast(message: string, type: ErrorType) {
    // This would integrate with your toast notification system
    console.warn(`Toast: ${message} (${type})`);
  }

  /**
   * Schedule retry
   */
  function scheduleRetry(operation: string, additionalContext: Partial<ErrorContext> = {}) {
    if (isRetrying.value) return;

    isRetrying.value = true;
    retryCount.value++;

    const delay = errorState.value.retryAfter || retryDelay;
    
    setTimeout(() => {
      isRetrying.value = false;
      // The actual retry logic would be implemented by the caller
      // This composable just provides the scheduling mechanism
    }, delay);
  }

  /**
   * Clear error state
   */
  function clearError() {
    errorState.value = {
      hasError: false,
      errorType: null,
      errorMessage: null,
      errorDetails: null,
      errorContext: null,
      retryable: false,
      retryAfter: undefined,
    };
    retryCount.value = 0;
    isRetrying.value = false;
  }

  /**
   * Reset retry count
   */
  function resetRetryCount() {
    retryCount.value = 0;
    isRetrying.value = false;
  }

  /**
   * Execute operation with error handling
   */
  async function executeWithErrorHandling<T>(
    operation: () => Promise<T>,
    operationName: string,
    additionalContext: Partial<ErrorContext> = {}
  ): Promise<T | null> {
    try {
      clearError();
      const result = await operation();
      return result;
    } catch (error) {
      handleError(error, operationName, additionalContext);
      return null;
    }
  }

  /**
   * Execute operation with retry
   */
  async function executeWithRetry<T>(
    operation: () => Promise<T>,
    operationName: string,
    additionalContext: Partial<ErrorContext> = {}
  ): Promise<T | null> {
    const maxAttempts = maxRetries + 1;
    let lastError: unknown = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        clearError();
        const result = await operation();
        resetRetryCount();
        return result;
      } catch (error) {
        lastError = error;
        
        if (attempt < maxAttempts) {
          const errorType = classifyError(error);
          const isRetryable = error instanceof ApiError ? error.isRetryable : false;
          
          if (isRetryable) {
            retryCount.value = attempt;
            const delay = error instanceof ApiError && error.retryAfter 
              ? error.retryAfter 
              : retryDelay * Math.pow(2, attempt - 1);
            
            await new Promise(resolve => setTimeout(resolve, delay));
            continue;
          }
        }
        
        handleError(error, operationName, additionalContext);
        break;
      }
    }

    return null;
  }

  return {
    // State
    errorState: errorState.value,
    hasError,
    errorMessage,
    errorType,
    isRetryable,
    canRetry,
    isRetrying,
    retryCount,

    // Actions
    handleError,
    clearError,
    resetRetryCount,
    executeWithErrorHandling,
    executeWithRetry,
  };
}

/**
 * Global error handler for unhandled errors
 */
export function useGlobalErrorHandling() {
  const { handleError } = useErrorHandling('global');

  function setupGlobalErrorHandling() {
    // Handle unhandled promise rejections
    window.addEventListener('unhandledrejection', (event) => {
      handleError(event.reason, 'unhandled-promise-rejection');
    });

    // Handle uncaught errors
    window.addEventListener('error', (event) => {
      handleError(event.error, 'uncaught-error');
    });
  }

  return {
    setupGlobalErrorHandling,
  };
}
