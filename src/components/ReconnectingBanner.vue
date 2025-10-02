<template>
  <Transition name="slide-down">
    <div 
      v-if="isReconnecting || connectionHealth !== 'healthy'" 
      :class="bannerClasses"
      role="alert"
      aria-live="assertive"
      aria-atomic="true"
    >
      <div class="max-w-7xl mx-auto flex items-center justify-between">
        <div class="flex items-center space-x-3">
          <div class="flex-shrink-0">
            <div v-if="isReconnecting" class="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent" aria-hidden="true"></div>
            <div v-else-if="connectionHealth === 'degraded'" class="animate-pulse rounded-full h-5 w-5 bg-yellow-300" aria-hidden="true"></div>
            <div v-else class="rounded-full h-5 w-5 bg-red-300" aria-hidden="true"></div>
          </div>
          
          <div class="text-center flex-1">
            <p class="font-medium">{{ statusTitle }}</p>
            <p class="text-sm opacity-90">
              <span v-if="isReconnecting">
                {{ t('reconnecting.attempt') }} {{ reconnectAttempts }}/{{ maxReconnectAttempts }}
              </span>
              <span v-else-if="connectionHealth === 'degraded'">
                {{ t('reconnecting.degraded') }}
              </span>
              <span v-else>
                {{ t('reconnecting.failed') }}
              </span>
              
              <span v-if="lastError" class="block text-xs mt-1 opacity-75" role="status">
                {{ lastError }}
              </span>
              
              <span v-if="nextRetryIn && nextRetryIn > 0" class="block text-xs mt-1 opacity-75">
                {{ t('reconnecting.nextRetryIn', { seconds: Math.ceil(nextRetryIn / 1000) }) }}
              </span>
            </p>
          </div>
        </div>
        
        <div class="flex items-center space-x-2">
          <button 
            @click="handleRetry"
            :disabled="isRetrying"
            class="px-3 py-1 bg-white bg-opacity-20 rounded text-sm hover:bg-opacity-30 focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-orange-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
            :aria-label="t('reconnecting.retry')"
          >
            <div v-if="isRetrying" class="animate-spin rounded-full h-3 w-3 border border-white border-t-transparent mr-1"></div>
            {{ t('reconnecting.retry') }}
          </button>
          
          <button 
            @click="handleReload"
            class="px-3 py-1 bg-white bg-opacity-20 rounded text-sm hover:bg-opacity-30 focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-orange-500 transition-colors"
            :aria-label="t('reconnecting.reload')"
          >
            {{ t('reconnecting.reload') }}
          </button>
          
          <button 
            @click="showDetails = !showDetails"
            class="px-3 py-1 bg-white bg-opacity-20 rounded text-sm hover:bg-opacity-30 focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-orange-500 transition-colors"
            :aria-label="t('reconnecting.details')"
          >
            {{ showDetails ? t('reconnecting.hideDetails') : t('reconnecting.showDetails') }}
          </button>
        </div>
      </div>
      
      <Transition name="fade">
        <div v-if="showDetails" class="mt-4 pt-4 border-t border-white border-opacity-20">
          <div class="text-left text-sm">
            <h4 class="font-medium mb-2">{{ t('reconnecting.connectionDetails') }}</h4>
            <div class="space-y-1 opacity-90">
              <p><strong>{{ t('reconnecting.status') }}:</strong> {{ connectionStatus }}</p>
              <p><strong>{{ t('reconnecting.attempts') }}:</strong> {{ reconnectAttempts }}/{{ maxReconnectAttempts }}</p>
              <p v-if="lastError"><strong>{{ t('reconnecting.lastError') }}:</strong> {{ lastError }}</p>
              <p><strong>{{ t('reconnecting.timestamp') }}:</strong> {{ new Date().toLocaleString() }}</p>
              <p><strong>{{ t('reconnecting.userAgent') }}:</strong> {{ userAgent }}</p>
            </div>
          </div>
        </div>
      </Transition>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useWS } from '@/utils/ws';
import { useWSRetry } from '@/composables/useRetry';

const { t } = useI18n();

const { isReconnecting, reconnectAttempts, lastError, connectionHealth } = useWS();
const { state: retryState, retry, cancelRetry } = useWSRetry();

const maxReconnectAttempts = 5;
const showDetails = ref(false);
const isRetrying = ref(false);
const nextRetryIn = ref<number | null>(null);

const userAgent = navigator.userAgent;

const bannerClasses = computed(() => {
  if (isReconnecting.value) {
    return 'fixed top-0 left-0 right-0 z-50 bg-orange-500 text-white py-3 px-4 shadow-lg';
  } else if (connectionHealth.value === 'degraded') {
    return 'fixed top-0 left-0 right-0 z-50 bg-yellow-500 text-white py-3 px-4 shadow-lg';
  } else {
    return 'fixed top-0 left-0 right-0 z-50 bg-red-500 text-white py-3 px-4 shadow-lg';
  }
});

const statusTitle = computed(() => {
  if (isReconnecting.value) {
    return t('reconnecting.title');
  } else if (connectionHealth.value === 'degraded') {
    return t('reconnecting.degradedTitle');
  } else {
    return t('reconnecting.failedTitle');
  }
});

const connectionStatus = computed(() => {
  if (isReconnecting.value) {
    return t('reconnecting.connecting');
  } else if (connectionHealth.value === 'degraded') {
    return t('reconnecting.degraded');
  } else {
    return t('reconnecting.failed');
  }
});

let countdownInterval: number | null = null;

const handleRetry = async () => {
  if (isRetrying.value) return;
  
  isRetrying.value = true;
  
  try {
    await retry(() => {
      // Force reconnection by reinitializing the socket
      window.location.reload();
      return Promise.resolve();
    });
  } catch (error) {
    console.error('Retry failed:', error);
  } finally {
    isRetrying.value = false;
  }
};

const handleReload = () => {
  window.location.reload();
};

const startCountdown = () => {
  if (countdownInterval) {
    clearInterval(countdownInterval);
  }
  
  nextRetryIn.value = 5000; // 5 seconds
  
  countdownInterval = setInterval(() => {
    if (nextRetryIn.value && nextRetryIn.value > 0) {
      nextRetryIn.value -= 100;
    } else {
      if (countdownInterval) {
        clearInterval(countdownInterval);
        countdownInterval = null;
      }
      nextRetryIn.value = null;
    }
  }, 100);
};

const stopCountdown = () => {
  if (countdownInterval) {
    clearInterval(countdownInterval);
    countdownInterval = null;
  }
  nextRetryIn.value = null;
};

// Listen for retry events
const handleRetryEvent = (event: CustomEvent) => {
  const { delay } = event.detail;
  if (delay) {
    nextRetryIn.value = delay;
    startCountdown();
  }
};

const handleRetrySuccess = () => {
  stopCountdown();
  showDetails.value = false;
};

const handleRetryFailure = () => {
  stopCountdown();
};

onMounted(() => {
  window.addEventListener('retryAttempt', handleRetryEvent as EventListener);
  window.addEventListener('wsReconnected', handleRetrySuccess as EventListener);
  window.addEventListener('wsReconnectFailed', handleRetryFailure as EventListener);
});

onUnmounted(() => {
  stopCountdown();
  window.removeEventListener('retryAttempt', handleRetryEvent as EventListener);
  window.removeEventListener('wsReconnected', handleRetrySuccess as EventListener);
  window.removeEventListener('wsReconnectFailed', handleRetryFailure as EventListener);
});
</script>

<style scoped>
.slide-down-enter-active,
.slide-down-leave-active {
  transition: transform 0.3s ease-out;
}

.slide-down-enter-from {
  transform: translateY(-100%);
}

.slide-down-leave-to {
  transform: translateY(-100%);
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
