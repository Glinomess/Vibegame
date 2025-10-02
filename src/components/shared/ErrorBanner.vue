<template>
  <Transition
    enter-active-class="transition-all duration-300 ease-out"
    enter-from-class="opacity-0 -translate-y-full"
    enter-to-class="opacity-100 translate-y-0"
    leave-active-class="transition-all duration-300 ease-in"
    leave-from-class="opacity-100 translate-y-0"
    leave-to-class="opacity-0 -translate-y-full"
  >
    <div
      v-if="isVisible"
      :class="[
        'fixed top-0 left-0 right-0 z-50 p-4 shadow-lg',
        getBannerClasses(errorType)
      ]"
    >
      <div class="max-w-7xl mx-auto">
        <div class="flex items-start space-x-3">
          <!-- Icon -->
          <div class="flex-shrink-0">
            <component :is="getErrorIcon(errorType)" class="w-6 h-6" />
          </div>
          
          <!-- Content -->
          <div class="flex-1 min-w-0">
            <h3 class="text-lg font-semibold">
              {{ getErrorTitle(errorType) }}
            </h3>
            <p class="mt-1 text-sm opacity-90">
              {{ errorMessage }}
            </p>
            
            <!-- Retry progress -->
            <div v-if="retryInfo" class="mt-3">
              <div class="flex items-center justify-between text-sm mb-2">
                <span>Attempting to reconnect...</span>
                <span>{{ retryInfo.attempt }}/{{ retryInfo.maxAttempts }}</span>
              </div>
              <div class="w-full bg-black bg-opacity-20 rounded-full h-2">
                <div 
                  class="bg-white h-2 rounded-full transition-all duration-300"
                  :style="{ width: `${retryInfo.progress}%` }"
                ></div>
              </div>
              <p v-if="retryInfo.nextRetryIn" class="mt-1 text-xs opacity-75">
                Next attempt in {{ Math.ceil(retryInfo.nextRetryIn / 1000) }} seconds
              </p>
            </div>
            
            <!-- Error details (collapsible) -->
            <div v-if="showDetails" class="mt-3">
              <button
                @click="toggleDetails"
                class="text-sm underline hover:no-underline"
              >
                {{ detailsExpanded ? 'Hide' : 'Show' }} technical details
              </button>
              <div v-if="detailsExpanded" class="mt-2 p-3 bg-black bg-opacity-20 rounded text-xs font-mono">
                <div><strong>Error:</strong> {{ errorDetails?.message }}</div>
                <div v-if="errorDetails?.stack" class="mt-2">
                  <strong>Stack:</strong>
                  <pre class="mt-1 whitespace-pre-wrap">{{ errorDetails.stack }}</pre>
                </div>
                <div v-if="errorDetails?.context" class="mt-2">
                  <strong>Context:</strong>
                  <pre class="mt-1 whitespace-pre-wrap">{{ JSON.stringify(errorDetails.context, null, 2) }}</pre>
                </div>
              </div>
            </div>
          </div>
          
          <!-- Actions -->
          <div class="flex-shrink-0 flex space-x-2">
            <button
              v-if="retryInfo && retryInfo.attempt < retryInfo.maxAttempts"
              @click="forceRetry"
              :disabled="isRetrying"
              class="px-3 py-1 bg-white bg-opacity-20 hover:bg-opacity-30 rounded text-sm font-medium transition-colors disabled:opacity-50"
            >
              {{ isRetrying ? 'Retrying...' : 'Retry Now' }}
            </button>
            <button
              v-if="allowDismiss"
              @click="dismiss"
              class="px-3 py-1 bg-white bg-opacity-20 hover:bg-opacity-30 rounded text-sm font-medium transition-colors"
            >
              Dismiss
            </button>
            <button
              @click="toggleDetails"
              class="p-1 hover:bg-white hover:bg-opacity-20 rounded transition-colors"
            >
              <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path v-if="!detailsExpanded" fill-rule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clip-rule="evenodd" />
                <path v-else fill-rule="evenodd" d="M14.707 12.707a1 1 0 01-1.414 0L10 9.414l-3.293 3.293a1 1 0 01-1.414-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 010 1.414z" clip-rule="evenodd" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, h } from 'vue';

export interface ErrorBannerProps {
  errorType: 'connection' | 'api' | 'websocket' | 'media' | 'general';
  errorMessage: string;
  errorDetails?: {
    message: string;
    stack?: string;
    context?: any;
  };
  retryInfo?: {
    attempt: number;
    maxAttempts: number;
    progress: number;
    nextRetryIn?: number;
  };
  allowDismiss?: boolean;
  showDetails?: boolean;
  autoHide?: boolean;
  autoHideDelay?: number;
}

const props = withDefaults(defineProps<ErrorBannerProps>(), {
  allowDismiss: true,
  showDetails: true,
  autoHide: false,
  autoHideDelay: 10000,
});

const emit = defineEmits<{
  dismiss: [];
  retry: [];
  detailsToggle: [expanded: boolean];
}>();

const isVisible = ref(true);
const detailsExpanded = ref(false);
const isRetrying = ref(false);

// Error type styling
const getBannerClasses = (type: ErrorBannerProps['errorType']) => {
  const baseClasses = 'text-white';
  
  switch (type) {
    case 'connection':
      return `${baseClasses} bg-red-600`;
    case 'api':
      return `${baseClasses} bg-orange-600`;
    case 'websocket':
      return `${baseClasses} bg-purple-600`;
    case 'media':
      return `${baseClasses} bg-blue-600`;
    case 'general':
    default:
      return `${baseClasses} bg-gray-600`;
  }
};

const getErrorIcon = (type: ErrorBannerProps['errorType']) => {
  const iconClass = 'w-6 h-6';
  
  switch (type) {
    case 'connection':
      return () => h('svg', { class: iconClass, fill: 'currentColor', viewBox: '0 0 20 20' }, [
        h('path', { 'fill-rule': 'evenodd', d: 'M13.477 14.89A6 6 0 015.11 6.524l8.367 8.368zm1.414-1.414L6.524 5.11a6 6 0 018.367 8.367zM18 10a8 8 0 11-16 0 8 8 0 0116 0z', 'clip-rule': 'evenodd' })
      ]);
    case 'api':
      return () => h('svg', { class: iconClass, fill: 'currentColor', viewBox: '0 0 20 20' }, [
        h('path', { 'fill-rule': 'evenodd', d: 'M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z', 'clip-rule': 'evenodd' })
      ]);
    case 'websocket':
      return () => h('svg', { class: iconClass, fill: 'currentColor', viewBox: '0 0 20 20' }, [
        h('path', { d: 'M3 4a1 1 0 011-1h12a1 1 0 011 1v2a1 1 0 01-1 1H4a1 1 0 01-1-1V4zM3 10a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H4a1 1 0 01-1-1v-6zM14 9a1 1 0 00-1 1v6a1 1 0 001 1h2a1 1 0 001-1v-6a1 1 0 00-1-1h-2z' })
      ]);
    case 'media':
      return () => h('svg', { class: iconClass, fill: 'currentColor', viewBox: '0 0 20 20' }, [
        h('path', { 'fill-rule': 'evenodd', d: 'M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z', 'clip-rule': 'evenodd' })
      ]);
    case 'general':
    default:
      return () => h('svg', { class: iconClass, fill: 'currentColor', viewBox: '0 0 20 20' }, [
        h('path', { 'fill-rule': 'evenodd', d: 'M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z', 'clip-rule': 'evenodd' })
      ]);
  }
};

const getErrorTitle = (type: ErrorBannerProps['errorType']) => {
  switch (type) {
    case 'connection':
      return 'Connection Lost';
    case 'api':
      return 'API Error';
    case 'websocket':
      return 'WebSocket Error';
    case 'media':
      return 'Media Error';
    case 'general':
    default:
      return 'Error';
  }
};

const toggleDetails = () => {
  detailsExpanded.value = !detailsExpanded.value;
  emit('detailsToggle', detailsExpanded.value);
};

const dismiss = () => {
  isVisible.value = false;
  emit('dismiss');
};

const forceRetry = () => {
  isRetrying.value = true;
  emit('retry');
  
  // Reset retrying state after a delay
  setTimeout(() => {
    isRetrying.value = false;
  }, 2000);
};

// Auto-hide functionality
let autoHideTimeout: number | null = null;

onMounted(() => {
  if (props.autoHide && props.autoHideDelay) {
    autoHideTimeout = setTimeout(() => {
      dismiss();
    }, props.autoHideDelay);
  }
});

onUnmounted(() => {
  if (autoHideTimeout) {
    clearTimeout(autoHideTimeout);
  }
});

// Expose methods
defineExpose({
  dismiss,
  forceRetry,
  toggleDetails,
});
</script>

<style scoped>
/* Additional styles if needed */
</style>
