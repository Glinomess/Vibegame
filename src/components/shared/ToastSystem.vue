<template>
  <Teleport to="body">
    <div class="fixed top-4 right-4 z-50 space-y-2 max-w-sm">
      <TransitionGroup
        name="toast"
        tag="div"
        class="space-y-2"
      >
        <div
          v-for="toast in toasts"
          :key="toast.id"
          :class="[
            'toast-item',
            getToastClasses(toast.type),
            toast.persistent ? 'persistent' : ''
          ]"
          @click="dismissToast(toast.id)"
        >
          <div class="flex items-start space-x-3">
            <!-- Icon -->
            <div class="flex-shrink-0">
              <component :is="getToastIcon(toast.type)" class="w-5 h-5" />
            </div>
            
            <!-- Content -->
            <div class="flex-1 min-w-0">
              <p v-if="toast.title" class="text-sm font-medium">
                {{ toast.title }}
              </p>
              <p class="text-sm opacity-90">
                {{ toast.message }}
              </p>
              
              <!-- Retry info -->
              <div v-if="toast.retryInfo" class="mt-2 text-xs opacity-75">
                <div class="flex items-center space-x-2">
                  <div class="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-1">
                    <div 
                      class="bg-blue-500 h-1 rounded-full transition-all duration-300"
                      :style="{ width: `${toast.retryInfo.progress}%` }"
                    ></div>
                  </div>
                  <span>{{ toast.retryInfo.attempt }}/{{ toast.retryInfo.maxAttempts }}</span>
                </div>
                <p v-if="toast.retryInfo.nextRetryIn" class="mt-1">
                  Retrying in {{ Math.ceil(toast.retryInfo.nextRetryIn / 1000) }}s
                </p>
              </div>
            </div>
            
            <!-- Actions -->
            <div class="flex-shrink-0 flex space-x-1">
              <button
                v-if="toast.actions?.retry"
                @click.stop="toast.actions.retry()"
                class="text-xs px-2 py-1 bg-white bg-opacity-20 hover:bg-opacity-30 rounded transition-colors"
              >
                Retry
              </button>
              <button
                v-if="toast.actions?.dismiss"
                @click.stop="dismissToast(toast.id)"
                class="text-xs px-2 py-1 bg-white bg-opacity-20 hover:bg-opacity-30 rounded transition-colors"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, h } from 'vue';
import StateIcon from './StateIcon.vue';

export interface Toast {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info' | 'retry';
  title?: string;
  message: string;
  duration?: number;
  persistent?: boolean;
  retryInfo?: {
    attempt: number;
    maxAttempts: number;
    progress: number;
    nextRetryIn?: number;
  };
  actions?: {
    retry?: () => void;
    dismiss?: () => void;
  };
}

const toasts = ref<Toast[]>([]);
let toastIdCounter = 0;

// Toast management
const addToast = (toast: Omit<Toast, 'id'>) => {
  const id = `toast-${++toastIdCounter}`;
  const newToast: Toast = {
    id,
    duration: 5000,
    ...toast,
  };
  
  toasts.value.push(newToast);
  
  // Auto-dismiss if not persistent
  if (!newToast.persistent && newToast.duration && newToast.duration > 0) {
    setTimeout(() => {
      dismissToast(id);
    }, newToast.duration);
  }
  
  return id;
};

const dismissToast = (id: string) => {
  const index = toasts.value.findIndex(t => t.id === id);
  if (index > -1) {
    toasts.value.splice(index, 1);
  }
};

const clearAllToasts = () => {
  toasts.value = [];
};

// Toast type styling
const getToastClasses = (type: Toast['type']) => {
  const baseClasses = 'rounded-xl shadow-glow border p-4 cursor-pointer transition-all duration-300 hover:shadow-xl hover:scale-105 backdrop-blur-lg';
  
  switch (type) {
    case 'success':
      return `${baseClasses} bg-gradient-to-r from-game-success/90 to-green-500/90 text-white border-game-success/50 neon-text-sm`;
    case 'error':
      return `${baseClasses} bg-gradient-to-r from-game-error/90 to-red-500/90 text-white border-game-error/50 neon-text-sm`;
    case 'warning':
      return `${baseClasses} bg-gradient-to-r from-game-warning/90 to-yellow-500/90 text-dark-900 border-game-warning/50 font-semibold`;
    case 'info':
      return `${baseClasses} bg-gradient-to-r from-game-info/90 to-blue-500/90 text-white border-game-info/50 neon-text-sm`;
    case 'retry':
      return `${baseClasses} bg-gradient-to-r from-neon-purple/90 to-orange-500/90 text-white border-neon-purple/50 neon-text-sm`;
    default:
      return `${baseClasses} bg-gradient-to-r from-dark-700/90 to-gray-600/90 text-white border-dark-600/50`;
  }
};

const getToastIcon = (type: Toast['type']) => {
    switch (type) {
    case 'success':
      return () => h(StateIcon, { 
        state: 'success', 
        size: 20, 
        variant: 'filled',
        animated: true,
        class: 'text-green-500'
      });
    case 'error':
      return () => h(StateIcon, { 
        state: 'error', 
        size: 20, 
        variant: 'filled',
        animated: true,
        class: 'text-red-500'
      });
    case 'warning':
      return () => h(StateIcon, { 
        state: 'warning', 
        size: 20, 
        variant: 'filled',
        animated: true,
        class: 'text-yellow-500'
      });
    case 'info':
      return () => h(StateIcon, { 
        state: 'info', 
        size: 20, 
        variant: 'filled',
        animated: true,
        class: 'text-blue-500'
      });
    case 'retry':
      return () => h(StateIcon, { 
        state: 'retry', 
        size: 20, 
        variant: 'filled',
        animated: true,
        class: 'text-purple-500'
      });
    default:
      return () => h('div', { class: 'w-5 h-5 bg-current rounded-full' });
  }
};

// Event listeners for retry events
const handleRetryAttempt = (event: Event) => {
  const customEvent = event as CustomEvent;
  const { context, attempt, maxAttempts, delay, error } = customEvent.detail;
  
  // Update existing retry toast or create new one
  const existingToast = toasts.value.find(t => 
    t.type === 'retry' && t.retryInfo?.attempt === attempt - 1
  );
  
  if (existingToast) {
    existingToast.retryInfo = {
      attempt,
      maxAttempts,
      progress: (attempt / maxAttempts) * 100,
      nextRetryIn: delay,
    };
    existingToast.message = `Retrying ${context.operation}... (${error})`;
  } else {
    addToast({
      type: 'retry',
      title: 'Connection Issue',
      message: `Retrying ${context.operation}... (${error})`,
      persistent: true,
      retryInfo: {
        attempt,
        maxAttempts,
        progress: (attempt / maxAttempts) * 100,
        nextRetryIn: delay,
      },
    });
  }
};

const handleRetrySuccess = (event: Event) => {
  const customEvent = event as CustomEvent;
  const { context } = customEvent.detail;
  
  // Remove retry toast and show success
  const retryToast = toasts.value.find(t => t.type === 'retry');
  if (retryToast) {
    dismissToast(retryToast.id);
  }
  
  addToast({
    type: 'success',
    title: 'Reconnected',
    message: `${context.operation} connection restored`,
    duration: 3000,
  });
};

const handleRetryFailed = (event: Event) => {
  const customEvent = event as CustomEvent;
  const { context, finalError } = customEvent.detail;
  
  // Remove retry toast and show error
  const retryToast = toasts.value.find(t => t.type === 'retry');
  if (retryToast) {
    dismissToast(retryToast.id);
  }
  
  addToast({
    type: 'error',
    title: 'Connection Failed',
    message: `Failed to reconnect after ${context.retryCount} attempts. ${finalError.message}`,
    persistent: true,
    actions: {
      retry: () => {
        // Trigger manual retry
        window.dispatchEvent(new CustomEvent('manualRetry', { detail: { context } }));
      },
    },
  });
};

onMounted(() => {
  window.addEventListener('retryAttempt', handleRetryAttempt);
  window.addEventListener('wsReconnected', handleRetrySuccess);
  window.addEventListener('wsReconnectFailed', handleRetryFailed);
});

onUnmounted(() => {
  window.removeEventListener('retryAttempt', handleRetryAttempt);
  window.removeEventListener('wsReconnected', handleRetrySuccess);
  window.removeEventListener('wsReconnectFailed', handleRetryFailed);
});

// Expose methods globally
window.toastSystem = {
  addToast,
  dismissToast,
  clearAllToasts,
};
</script>

<style scoped>
.toast-enter-active,
.toast-leave-active {
  transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
}

.toast-enter-from {
  opacity: 0;
  transform: translateX(100%) scale(0.9);
}

.toast-leave-to {
  opacity: 0;
  transform: translateX(100%) scale(0.9);
}

.toast-move {
  transition: transform 0.4s cubic-bezier(0.4, 0, 0.2, 1);
}

.toast-item {
  backdrop-filter: blur(20px);
  position: relative;
  overflow: hidden;
}

.toast-item::before {
  content: '';
  position: absolute;
  top: 0;
  left: -100%;
  width: 100%;
  height: 100%;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.1), transparent);
  transition: left 0.5s ease;
}

.toast-item:hover::before {
  left: 100%;
}

.toast-item.persistent {
  cursor: pointer;
}

.toast-item.persistent:hover {
  transform: translateY(-2px) scale(1.02);
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.3);
}

/* Неоновое свечение для активных тостов */
.toast-item.success {
  box-shadow: 0 0 20px rgba(0, 255, 136, 0.3);
}

.toast-item.error {
  box-shadow: 0 0 20px rgba(255, 51, 102, 0.3);
}

.toast-item.warning {
  box-shadow: 0 0 20px rgba(255, 170, 0, 0.3);
}

.toast-item.info {
  box-shadow: 0 0 20px rgba(0, 170, 255, 0.3);
}

.toast-item.retry {
  box-shadow: 0 0 20px rgba(191, 0, 255, 0.3);
}
</style>
