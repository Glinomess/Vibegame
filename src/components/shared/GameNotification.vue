<template>
  <Transition
    enter-active-class="transition-all duration-300 ease-out"
    enter-from-class="opacity-0 transform translate-y-4 scale-95"
    enter-to-class="opacity-100 transform translate-y-0 scale-100"
    leave-active-class="transition-all duration-200 ease-in"
    leave-from-class="opacity-100 transform translate-y-0 scale-100"
    leave-to-class="opacity-0 transform translate-y-4 scale-95"
  >
    <div 
      v-if="visible"
      class="fixed top-4 right-4 z-50 max-w-sm w-full"
    >
      <div 
        class="game-card p-4 border-l-4 shadow-2xl"
        :class="notificationClass"
      >
        <div class="flex items-start space-x-3">
          <!-- Иконка -->
          <div class="flex-shrink-0">
            <div 
              class="w-6 h-6 rounded-full flex items-center justify-center"
              :class="iconClass"
            >
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path 
                  v-if="type === 'success'"
                  stroke-linecap="round" 
                  stroke-linejoin="round" 
                  stroke-width="2" 
                  d="M5 13l4 4L19 7" 
                />
                <path 
                  v-else-if="type === 'error'"
                  stroke-linecap="round" 
                  stroke-linejoin="round" 
                  stroke-width="2" 
                  d="M6 18L18 6M6 6l12 12" 
                />
                <path 
                  v-else-if="type === 'warning'"
                  stroke-linecap="round" 
                  stroke-linejoin="round" 
                  stroke-width="2" 
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" 
                />
                <path 
                  v-else-if="type === 'info'"
                  stroke-linecap="round" 
                  stroke-linejoin="round" 
                  stroke-width="2" 
                  d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" 
                />
              </svg>
            </div>
          </div>
          
          <!-- Контент -->
          <div class="flex-1 min-w-0">
            <h4 class="text-sm font-semibold text-white mb-1">
              {{ title }}
            </h4>
            <p class="text-sm text-white/80">
              {{ message }}
            </p>
          </div>
          
          <!-- Кнопка закрытия -->
          <button
            v-if="closable"
            @click="close"
            class="flex-shrink-0 text-white/60 hover:text-white transition-colors duration-200"
          >
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        
        <!-- Прогресс-бар для автозакрытия -->
        <div 
          v-if="autoClose && duration > 0"
          class="mt-3 h-1 bg-dark-700 rounded-full overflow-hidden"
        >
          <div 
            class="h-full transition-all ease-linear"
            :class="progressBarClass"
            :style="{ width: `${progressWidth}%` }"
          ></div>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';

interface Props {
  type?: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message: string;
  duration?: number; // в миллисекундах, 0 = не закрывать автоматически
  closable?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  type: 'info',
  duration: 5000,
  closable: true
});

const emit = defineEmits<{
  close: [];
}>();

const visible = ref(true);
const progressWidth = ref(100);
let progressInterval: number | null = null;

const notificationClass = computed(() => {
  switch (props.type) {
    case 'success':
      return 'border-game-success bg-dark-800/90';
    case 'error':
      return 'border-game-error bg-dark-800/90';
    case 'warning':
      return 'border-game-warning bg-dark-800/90';
    case 'info':
    default:
      return 'border-game-info bg-dark-800/90';
  }
});

const iconClass = computed(() => {
  switch (props.type) {
    case 'success':
      return 'bg-game-success text-dark-900';
    case 'error':
      return 'bg-game-error text-white';
    case 'warning':
      return 'bg-game-warning text-dark-900';
    case 'info':
    default:
      return 'bg-game-info text-white';
  }
});

const progressBarClass = computed(() => {
  switch (props.type) {
    case 'success':
      return 'bg-game-success';
    case 'error':
      return 'bg-game-error';
    case 'warning':
      return 'bg-game-warning';
    case 'info':
    default:
      return 'bg-game-info';
  }
});

const close = () => {
  visible.value = false;
  setTimeout(() => {
    emit('close');
  }, 300);
};

const startProgress = () => {
  if (props.duration <= 0) return;
  
  const startTime = Date.now();
  const updateProgress = () => {
    const elapsed = Date.now() - startTime;
    const remaining = Math.max(0, props.duration - elapsed);
    progressWidth.value = (remaining / props.duration) * 100;
    
    if (remaining <= 0) {
      close();
    }
  };
  
  progressInterval = window.setInterval(updateProgress, 50);
};

onMounted(() => {
  if (props.duration > 0) {
    startProgress();
  }
});

onUnmounted(() => {
  if (progressInterval) {
    clearInterval(progressInterval);
  }
});
</script>
