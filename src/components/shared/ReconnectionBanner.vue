<template>
  <Transition
    enter-active-class="transition-all duration-300 ease-out"
    enter-from-class="opacity-0 translate-y-4"
    enter-to-class="opacity-100 translate-y-0"
    leave-active-class="transition-all duration-300 ease-in"
    leave-from-class="opacity-100 translate-y-0"
    leave-to-class="opacity-0 translate-y-4"
  >
    <div
      v-if="isReconnecting"
      class="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 max-w-sm mx-4"
      role="alert"
      aria-live="assertive"
      aria-atomic="true"
    >
      <div class="bg-amber-500 text-black px-4 py-3 rounded-xl shadow-lg border border-amber-400">
        <div class="flex items-center space-x-3">
          <!-- Spinner -->
          <div class="flex-shrink-0" aria-hidden="true">
            <div class="animate-spin rounded-full h-5 w-5 border-2 border-black border-t-transparent"></div>
          </div>
          
          <!-- Content -->
          <div class="flex-1 min-w-0">
            <p class="text-sm font-medium">
              {{ i18nStore.t('common.reconnecting') }}
            </p>
            <p v-if="reconnectAttempts > 0" class="text-xs opacity-80">
              {{ i18nStore.t('common.attempt') }} {{ reconnectAttempts }}/{{ maxAttempts }}
            </p>
            <p v-if="lastError" class="text-xs opacity-80 text-red-700">
              {{ lastError }}
            </p>
          </div>
          
          <!-- Manual reconnect button (optional) -->
          <button
            v-if="reconnectAttempts > 2"
            @click="forceReconnect"
            class="flex-shrink-0 text-xs bg-black bg-opacity-10 hover:bg-opacity-20 px-2 py-1 rounded transition-colors focus:outline-none focus:ring-2 focus:ring-black focus:ring-offset-2 focus:ring-offset-amber-500 disabled:opacity-50 disabled:cursor-not-allowed"
            :disabled="isReconnecting"
            :aria-label="`${i18nStore.t('common.retry')} - попытка ${reconnectAttempts} из ${maxAttempts}`"
          >
            {{ i18nStore.t('common.retry') }}
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { useWS } from '@/utils/ws';
import { useI18nStore } from '@/stores/i18n';

const i18nStore = useI18nStore();
const { isReconnecting, reconnectAttempts, lastError } = useWS();

const maxAttempts = 5;

function forceReconnect() {
  // Force a new connection attempt
  window.location.reload();
}
</script>
