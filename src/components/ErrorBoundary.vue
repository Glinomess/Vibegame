<template>
  <div v-if="hasError" class="error-boundary">
    <div class="error-container">
      <div class="error-icon">
        <svg class="w-16 h-16 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
        </svg>
      </div>
      
      <div class="error-content">
        <h2 class="error-title">{{ t('error.title') }}</h2>
        <p class="error-message">{{ errorMessage }}</p>
        
        <div v-if="errorDetails" class="error-details">
          <details class="error-details-content">
            <summary class="error-details-summary">{{ t('error.details') }}</summary>
            <pre class="error-stack">{{ errorDetails }}</pre>
          </details>
        </div>
        
        <div class="error-actions">
          <button 
            @click="retry" 
            :disabled="isRetrying"
            class="retry-button"
          >
            <div v-if="isRetrying" class="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2"></div>
            {{ isRetrying ? t('error.retrying') : t('error.retry') }}
          </button>
          
          <button 
            @click="reportError" 
            class="report-button"
          >
            {{ t('error.report') }}
          </button>
          
          <button 
            @click="reload" 
            class="reload-button"
          >
            {{ t('error.reload') }}
          </button>
        </div>
        
        <div v-if="retryState.isRetrying" class="retry-info">
          <p class="retry-message">
            {{ t('error.retryAttempt', { attempt: retryState.attempt, max: retryState.maxAttempts }) }}
          </p>
          <div v-if="retryState.nextRetryIn" class="retry-countdown">
            {{ t('error.nextRetryIn', { seconds: Math.ceil(retryState.nextRetryIn / 1000) }) }}
          </div>
        </div>
      </div>
    </div>
  </div>
  
  <slot v-else />
</template>

<script setup lang="ts">
import { ref, reactive, onErrorCaptured, onMounted, onUnmounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRetry } from '@/composables/useRetry';
import { trackError } from '@/utils/analytics';

interface ErrorInfo {
  componentStack: string;
  errorBoundary: string;
  errorBoundaryStack: string;
}

const { t } = useI18n();

const hasError = ref(false);
const error = ref<Error | null>(null);
const errorInfo = ref<ErrorInfo | null>(null);
const errorMessage = ref('');
const errorDetails = ref('');

const retry = useRetry({
  retryConfig: {
    maxAttempts: 3,
    baseDelay: 1000,
  },
  onRetry: (attempt, error) => {
    console.log(`Retry attempt ${attempt} for error:`, error);
  },
  onSuccess: () => {
    hasError.value = false;
    error.value = null;
    errorInfo.value = null;
    errorMessage.value = '';
    errorDetails.value = '';
  },
  onFailure: (error) => {
    console.error('Retry failed:', error);
  },
});

const retryState = retry.state;

// Capture Vue errors
onErrorCaptured((err: Error, instance, info: string) => {
  console.error('Vue error captured:', err, info);
  handleError(err, {
    componentStack: info,
    errorBoundary: 'ErrorBoundary',
    errorBoundaryStack: new Error().stack || '',
  });
  return false; // Prevent error from propagating
});

// Capture global errors
onMounted(() => {
  const handleGlobalError = (event: ErrorEvent) => {
    console.error('Global error:', event.error);
    handleError(event.error, {
      componentStack: '',
      errorBoundary: 'ErrorBoundary',
      errorBoundaryStack: new Error().stack || '',
    });
  };

  const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
    console.error('Unhandled promise rejection:', event.reason);
    handleError(event.reason, {
      componentStack: '',
      errorBoundary: 'ErrorBoundary',
      errorBoundaryStack: new Error().stack || '',
    });
  };

  window.addEventListener('error', handleGlobalError);
  window.addEventListener('unhandledrejection', handleUnhandledRejection);

  onUnmounted(() => {
    window.removeEventListener('error', handleGlobalError);
    window.removeEventListener('unhandledrejection', handleUnhandledRejection);
  });
});

function handleError(err: Error, info: ErrorInfo) {
  error.value = err;
  errorInfo.value = info;
  hasError.value = true;
  
  // Generate user-friendly error message
  errorMessage.value = generateErrorMessage(err);
  
  // Generate detailed error information
  errorDetails.value = generateErrorDetails(err, info);
  
  // Track error for analytics
  trackError({
    error: err.message,
    stack: err.stack || '',
    component: info.errorBoundary,
    componentStack: info.componentStack,
    userAgent: navigator.userAgent,
    url: window.location.href,
    timestamp: Date.now(),
  });
}

function generateErrorMessage(err: Error): string {
  // Network errors
  if (err.message.includes('fetch') || err.message.includes('network')) {
    return t('error.network');
  }
  
  // Timeout errors
  if (err.message.includes('timeout')) {
    return t('error.timeout');
  }
  
  // WebSocket errors
  if (err.message.includes('WebSocket') || err.message.includes('socket')) {
    return t('error.websocket');
  }
  
  // API errors
  if (err.message.includes('API') || err.message.includes('HTTP')) {
    return t('error.api');
  }
  
  // Generic error
  return t('error.generic');
}

function generateErrorDetails(err: Error, info: ErrorInfo): string {
  return [
    `Error: ${err.message}`,
    `Stack: ${err.stack || 'No stack trace available'}`,
    `Component Stack: ${info.componentStack}`,
    `Error Boundary: ${info.errorBoundary}`,
    `Error Boundary Stack: ${info.errorBoundaryStack}`,
    `User Agent: ${navigator.userAgent}`,
    `URL: ${window.location.href}`,
    `Timestamp: ${new Date().toISOString()}`,
  ].join('\n');
}

function retry() {
  if (retryState.canRetry) {
    retry.retry(() => {
      // Force component re-render by toggling hasError
      hasError.value = false;
      return Promise.resolve();
    });
  }
}

function reportError() {
  // Create error report
  const report = {
    error: error.value?.message || 'Unknown error',
    stack: error.value?.stack || '',
    details: errorDetails.value,
    userAgent: navigator.userAgent,
    url: window.location.href,
    timestamp: new Date().toISOString(),
  };
  
  // Copy to clipboard
  navigator.clipboard.writeText(JSON.stringify(report, null, 2)).then(() => {
    alert(t('error.reportCopied'));
  }).catch(() => {
    // Fallback: show in alert
    alert(JSON.stringify(report, null, 2));
  });
}

function reload() {
  window.location.reload();
}
</script>

<style scoped>
.error-boundary {
  @apply min-h-screen flex items-center justify-center bg-gray-50 p-4;
}

.error-container {
  @apply max-w-2xl w-full bg-white rounded-lg shadow-lg p-8 text-center;
}

.error-icon {
  @apply mb-6;
}

.error-content {
  @apply space-y-4;
}

.error-title {
  @apply text-2xl font-bold text-gray-900 mb-2;
}

.error-message {
  @apply text-lg text-gray-600 mb-4;
}

.error-details {
  @apply text-left;
}

.error-details-content {
  @apply bg-gray-100 rounded-lg p-4;
}

.error-details-summary {
  @apply cursor-pointer font-medium text-gray-700 hover:text-gray-900;
}

.error-stack {
  @apply text-xs text-gray-600 mt-2 whitespace-pre-wrap overflow-auto max-h-40;
}

.error-actions {
  @apply flex flex-col sm:flex-row gap-3 justify-center;
}

.retry-button {
  @apply px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center;
}

.report-button {
  @apply px-6 py-3 bg-gray-600 text-white rounded-lg hover:bg-gray-700;
}

.reload-button {
  @apply px-6 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700;
}

.retry-info {
  @apply mt-4 p-4 bg-blue-50 rounded-lg;
}

.retry-message {
  @apply text-blue-800 font-medium;
}

.retry-countdown {
  @apply text-blue-600 text-sm mt-1;
}
</style>
