import { ref, computed } from 'vue';
import { defineStore } from 'pinia';
import { ApiError } from '@/utils/api';
import { createApiContext, handleApiError, withApiRetry, safeApiCall } from '@/utils/api-helpers';

/**
 * Base store state interface
 */
export interface BaseStoreState {
  loading: boolean;
  error: string | null;
  lastUpdated: number | null;
}

/**
 * Base store actions interface
 */
export interface BaseStoreActions {
  setLoading(loading: boolean): void;
  setError(error: string | null): void;
  clearError(): void;
  setLastUpdated(timestamp: number): void;
  reset(): void;
}

/**
 * Base store getters interface
 */
export interface BaseStoreGetters {
  isLoading: boolean;
  hasError: boolean;
  errorMessage: string | null;
  isStale: boolean;
}

/**
 * Create base store state
 */
export function createBaseStoreState(): BaseStoreState {
  return {
    loading: false,
    error: null,
    lastUpdated: null,
  };
}

/**
 * Create base store actions
 */
export function createBaseStoreActions<T extends BaseStoreState>() {
  return {
    setLoading(this: T, loading: boolean) {
      this.loading = loading;
    },

    setError(this: T, error: string | null) {
      this.error = error;
    },

    clearError(this: T) {
      this.error = null;
    },

    setLastUpdated(this: T, timestamp: number) {
      this.lastUpdated = timestamp;
    },

    reset(this: T) {
      this.loading = false;
      this.error = null;
      this.lastUpdated = null;
    },
  };
}

/**
 * Create base store getters
 */
export function createBaseStoreGetters<T extends BaseStoreState>() {
  return {
    isLoading: (state: T) => state.loading,
    hasError: (state: T) => !!state.error,
    errorMessage: (state: T) => state.error,
    isStale: (state: T) => {
      if (!state.lastUpdated) return true;
      const now = Date.now();
      const staleThreshold = 5 * 60 * 1000; // 5 minutes
      return now - state.lastUpdated > staleThreshold;
    },
  };
}

/**
 * Base store mixin for common patterns
 */
export function useBaseStoreMixin<T extends BaseStoreState>() {
  const state = createBaseStoreState() as T;
  const actions = createBaseStoreActions<T>();
  const getters = createBaseStoreGetters<T>();

  return {
    state,
    actions,
    getters,
  };
}

/**
 * Composable for common store operations
 */
export function useStoreOperations(storeName: string) {
  const loading = ref(false);
  const error = ref<string | null>(null);
  const lastUpdated = ref<number | null>(null);

  const isLoading = computed(() => loading.value);
  const hasError = computed(() => !!error.value);
  const errorMessage = computed(() => error.value);
  const isStale = computed(() => {
    if (!lastUpdated.value) return true;
    const now = Date.now();
    const staleThreshold = 5 * 60 * 1000; // 5 minutes
    return now - lastUpdated.value > staleThreshold;
  });

  function setLoading(value: boolean) {
    loading.value = value;
  }

  function setError(value: string | null) {
    error.value = value;
  }

  function clearError() {
    error.value = null;
  }

  function setLastUpdated(timestamp: number) {
    lastUpdated.value = timestamp;
  }

  function reset() {
    loading.value = false;
    error.value = null;
    lastUpdated.value = null;
  }

  /**
   * Execute API operation with standard error handling
   */
  async function executeApiOperation<T>(
    operation: () => Promise<T>,
    context: {
      operation: string;
      component: string;
      userId?: string;
      roomId?: string;
    }
  ): Promise<T | null> {
    setLoading(true);
    clearError();

    try {
      const result = await withApiRetry(operation, createApiContext(
        context.operation as any,
        context.component,
        {
          userId: context.userId,
          roomId: context.roomId,
        }
      ));
      
      setLastUpdated(Date.now());
      return result;
    } catch (err) {
      const errorMessage = err instanceof ApiError 
        ? err.message 
        : err instanceof Error 
          ? err.message 
          : 'Unknown error';
      
      setError(errorMessage);
      console.error(`API operation failed in ${storeName}:`, err);
      return null;
    } finally {
      setLoading(false);
    }
  }

  /**
   * Safe API call that doesn't throw
   */
  async function safeApiOperation<T>(
    operation: () => Promise<T>,
    context: {
      operation: string;
      component: string;
      userId?: string;
      roomId?: string;
    },
    fallback?: T
  ): Promise<T | undefined> {
    setLoading(true);
    clearError();

    try {
      const result = await safeApiCall(operation, createApiContext(
        context.operation as any,
        context.component,
        {
          userId: context.userId,
          roomId: context.roomId,
        }
      ), fallback);
      
      if (result !== undefined) {
        setLastUpdated(Date.now());
      }
      
      return result;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      console.error(`Safe API operation failed in ${storeName}:`, err);
      return fallback;
    } finally {
      setLoading(false);
    }
  }

  /**
   * Refresh data if stale
   */
  async function refreshIfStale<T>(
    operation: () => Promise<T>,
    context: {
      operation: string;
      component: string;
      userId?: string;
      roomId?: string;
    }
  ): Promise<T | null> {
    if (!isStale.value) {
      return null;
    }

    return executeApiOperation(operation, context);
  }

  return {
    // State
    loading,
    error,
    lastUpdated,
    
    // Getters
    isLoading,
    hasError,
    errorMessage,
    isStale,
    
    // Actions
    setLoading,
    setError,
    clearError,
    setLastUpdated,
    reset,
    
    // Operations
    executeApiOperation,
    safeApiOperation,
    refreshIfStale,
  };
}

/**
 * Create a store with base functionality
 */
export function createBaseStore<T extends BaseStoreState>(
  storeId: string,
  initialState: T,
  customActions: Record<string, any> = {},
  customGetters: Record<string, any> = {}
) {
  const baseActions = createBaseStoreActions<T>();
  const baseGetters = createBaseStoreGetters<T>();

  return defineStore(storeId, {
    state: () => initialState,
    actions: {
      ...baseActions,
      ...customActions,
    },
    getters: {
      ...baseGetters,
      ...customGetters,
    },
  });
}
