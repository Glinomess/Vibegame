<template>
  <Transition
    enter-active-class="transition-all duration-300 ease-out"
    enter-from-class="transform -translate-y-full opacity-0"
    enter-to-class="transform translate-y-0 opacity-100"
    leave-active-class="transition-all duration-300 ease-in"
    leave-from-class="transform translate-y-0 opacity-100"
    leave-to-class="transform -translate-y-full opacity-0"
  >
    <div
      v-if="showBanner"
      class="fixed top-0 left-0 right-0 z-50 glassmorphism-banner backdrop-blur-lg border-b border-neon-blue/30"
    >
      <!-- Неоновый градиентный фон -->
      <div class="absolute inset-0 bg-gradient-to-r from-neon-blue/20 via-neon-purple/20 to-neon-pink/20"></div>
      
      <!-- Анимированные частицы -->
      <div class="absolute inset-0 overflow-hidden">
        <div class="absolute top-1/4 left-1/4 w-2 h-2 bg-neon-blue rounded-full animate-ping opacity-60"></div>
        <div class="absolute top-3/4 right-1/4 w-1 h-1 bg-neon-purple rounded-full animate-ping opacity-40" style="animation-delay: 0.5s;"></div>
        <div class="absolute top-1/2 left-3/4 w-1.5 h-1.5 bg-neon-pink rounded-full animate-ping opacity-50" style="animation-delay: 1s;"></div>
      </div>
      
      <div class="relative px-4 py-3 flex items-center justify-center space-x-3">
        <!-- Неоновый иконка переподключения -->
        <div class="flex-shrink-0 relative">
          <div class="w-6 h-6 rounded-full bg-gradient-to-r from-neon-blue to-neon-purple animate-spin flex items-center justify-center">
            <svg
              class="w-4 h-4 text-white"
              fill="none"
              viewBox="0 0 24 24"
            >
              <path
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
          </div>
          <!-- Пульсирующее свечение -->
          <div class="absolute inset-0 rounded-full bg-neon-blue/30 animate-ping"></div>
        </div>
        
        <!-- Сообщение с неоновым эффектом -->
        <div class="flex-1 text-center">
          <p class="text-sm font-medium text-white neon-text-sm">
            {{ message }}
          </p>
          <p v-if="showDetails" class="text-xs text-white/80 mt-1">
            {{ details }}
          </p>
        </div>
        
        <!-- Неоновая кнопка повтора -->
        <button
          v-if="showRetryButton"
          @click="handleRetry"
          :disabled="isRetrying"
          class="flex-shrink-0 neon-button-sm px-4 py-2 text-xs font-medium transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
        >
          <span class="relative z-10 flex items-center space-x-2">
            <svg v-if="!isRetrying" class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <svg v-else class="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span>{{ isRetrying ? 'Попытка...' : 'Повторить' }}</span>
          </span>
        </button>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useOfflineStatus, forceReconnect } from '@/utils/offline';

const {
  isOffline,
  isReconnecting,
  connectionQuality,
  reconnectAttempts,
  maxReconnectAttempts,
  lastPingTime
} = useOfflineStatus();

const isRetrying = ref(false);

const showBanner = computed(() => {
  return isOffline.value || isReconnecting.value || connectionQuality.value === 'poor';
});

const message = computed(() => {
  if (isReconnecting.value) {
    return `Переподключение... (${reconnectAttempts.value}/${maxReconnectAttempts.value})`;
  }
  
  if (isOffline.value) {
    return 'Нет подключения к интернету';
  }
  
  if (connectionQuality.value === 'poor') {
    return 'Медленное подключение';
  }
  
  return '';
});

const details = computed(() => {
  if (lastPingTime.value > 0) {
    return `Время отклика: ${Math.round(lastPingTime.value)}мс`;
  }
  
  if (isReconnecting.value) {
    return 'Попытка восстановить соединение...';
  }
  
  return '';
});

const showRetryButton = computed(() => {
  return isOffline.value || (isReconnecting.value && reconnectAttempts.value >= maxReconnectAttempts.value);
});

async function handleRetry() {
  if (isRetrying.value) return;
  
  isRetrying.value = true;
  
  try {
    await forceReconnect();
  } catch (error) {
    console.error('Manual reconnection failed:', error);
  } finally {
    isRetrying.value = false;
  }
}
</script>
