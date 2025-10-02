<template>
  <div class="modern-error" :class="containerClasses">
    <!-- Анимированный фон -->
    <div 
      v-if="showBackground"
      class="absolute inset-0 bg-gradient-to-r from-game-error/10 to-red-500/10 rounded-xl"
    ></div>
    
    <!-- Анимированные частицы ошибки -->
    <div 
      v-if="showParticles"
      class="absolute inset-0 overflow-hidden"
    >
      <div 
        v-for="i in particleCount" 
        :key="i"
        class="absolute w-1 h-1 bg-game-error rounded-full animate-ping opacity-60"
        :style="{
          top: `${Math.random() * 100}%`,
          left: `${Math.random() * 100}%`,
          animationDelay: `${Math.random() * 2}s`
        }"
      ></div>
    </div>
    
    <div class="relative z-10 flex items-start space-x-4">
      <!-- Иконка ошибки -->
      <div class="flex-shrink-0">
        <div class="error-icon" :class="iconClasses">
          <IconSystem 
            :name="iconName"
            size="24"
            variant="filled"
            :animated="animated"
            class="text-white"
          />
          
          <!-- Пульсирующее свечение -->
          <div 
            v-if="animated"
            class="absolute inset-0 rounded-full bg-game-error/30 animate-ping"
          ></div>
        </div>
      </div>
      
      <!-- Контент ошибки -->
      <div class="flex-1 min-w-0">
        <!-- Заголовок -->
        <h3 v-if="title" class="error-title">
          {{ title }}
        </h3>
        
        <!-- Сообщение -->
        <p v-if="message" class="error-message">
          {{ message }}
        </p>
        
        <!-- Детали ошибки -->
        <div v-if="details" class="error-details">
          <details class="group">
            <summary class="error-details-summary">
              <span>Подробности</span>
              <IconSystem 
                name="ui-chevron-down"
                size="16"
                variant="outline"
                class="group-open:rotate-180 transition-transform duration-200"
              />
            </summary>
            <div class="error-details-content">
              <pre class="text-xs text-white/70 whitespace-pre-wrap">{{ details }}</pre>
            </div>
          </details>
        </div>
        
        <!-- Действия -->
        <div v-if="showActions" class="error-actions">
          <button
            v-if="showRetry"
            @click="handleRetry"
            class="error-action-button error-action-retry"
            :disabled="isRetrying"
          >
            <IconSystem 
              :name="isRetrying ? 'ui-loading' : 'ui-refresh'"
              size="16"
              variant="outline"
              :animated="isRetrying"
              class="mr-2"
            />
            {{ isRetrying ? 'Повтор...' : retryText }}
          </button>
          
          <button
            v-if="showDismiss"
            @click="handleDismiss"
            class="error-action-button error-action-dismiss"
          >
            <IconSystem 
              name="ui-close"
              size="16"
              variant="outline"
              class="mr-2"
            />
            {{ dismissText }}
          </button>
          
          <button
            v-if="showReport"
            @click="handleReport"
            class="error-action-button error-action-report"
          >
            <IconSystem 
              name="ui-flag"
              size="16"
              variant="outline"
              class="mr-2"
            />
            {{ reportText }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import IconSystem from './IconSystem.vue';

interface Props {
  title?: string;
  message?: string;
  details?: string;
  type?: 'error' | 'warning' | 'critical' | 'network' | 'validation';
  size?: 'sm' | 'md' | 'lg';
  variant?: 'default' | 'neon' | 'minimal' | 'inline';
  showBackground?: boolean;
  showParticles?: boolean;
  showActions?: boolean;
  showRetry?: boolean;
  showDismiss?: boolean;
  showReport?: boolean;
  animated?: boolean;
  retryText?: string;
  dismissText?: string;
  reportText?: string;
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  type: 'error',
  size: 'md',
  variant: 'neon',
  showBackground: true,
  showParticles: true,
  showActions: true,
  showRetry: true,
  showDismiss: true,
  showReport: false,
  animated: true,
  retryText: 'Повторить',
  dismissText: 'Закрыть',
  reportText: 'Сообщить'
});

const emit = defineEmits<{
  'retry': [];
  'dismiss': [];
  'report': [];
}>();

const isRetrying = ref(false);

const particleCount = computed(() => {
  switch (props.size) {
    case 'sm': return 2;
    case 'lg': return 6;
    default: return 4;
  }
});

const containerClasses = computed(() => {
  const classes = ['relative rounded-xl border transition-all duration-300'];
  
  // Размеры
  switch (props.size) {
    case 'sm':
      classes.push('p-3');
      break;
    case 'lg':
      classes.push('p-6');
      break;
    default:
      classes.push('p-4');
  }
  
  // Варианты
  switch (props.variant) {
    case 'neon':
      classes.push('border-game-error/50 bg-dark-800/90 backdrop-blur-sm');
      break;
    case 'minimal':
      classes.push('border-transparent bg-dark-800/50');
      break;
    case 'inline':
      classes.push('border-transparent bg-transparent p-0');
      break;
    default:
      classes.push('border-game-error/30 bg-dark-800/80');
  }
  
  if (props.class) {
    classes.push(props.class);
  }
  
  return classes;
});

const iconName = computed(() => {
  switch (props.type) {
    case 'warning':
      return 'ui-warning';
    case 'critical':
      return 'ui-alert-triangle';
    case 'network':
      return 'ui-wifi-off';
    case 'validation':
      return 'ui-x-circle';
    default:
      return 'ui-alert-circle';
  }
});

const iconClasses = computed(() => {
  const classes = ['relative w-12 h-12 rounded-full flex items-center justify-center'];
  
  switch (props.type) {
    case 'warning':
      classes.push('bg-game-warning/20 border border-game-warning/50');
      break;
    case 'critical':
      classes.push('bg-game-error/20 border border-game-error/50');
      break;
    case 'network':
      classes.push('bg-neon-purple/20 border border-neon-purple/50');
      break;
    case 'validation':
      classes.push('bg-neon-pink/20 border border-neon-pink/50');
      break;
    default:
      classes.push('bg-game-error/20 border border-game-error/50');
  }
  
  return classes;
});

const handleRetry = async () => {
  if (isRetrying.value) return;
  
  isRetrying.value = true;
  emit('retry');
  
  // Имитация задержки
  setTimeout(() => {
    isRetrying.value = false;
  }, 2000);
};

const handleDismiss = () => {
  emit('dismiss');
};

const handleReport = () => {
  emit('report');
};
</script>

<style scoped>
.error-title {
  font-size: 1.125rem;
  font-weight: 600;
  color: white;
  margin-bottom: 0.5rem;
}

.error-message {
  color: rgba(255, 255, 255, 0.8);
  font-size: 0.875rem;
  line-height: 1.625;
}

.error-details {
  margin-top: 0.75rem;
}

.error-details-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
  font-size: 0.875rem;
  color: rgba(255, 255, 255, 0.6);
  transition: color 0.2s;
}

.error-details-summary:hover {
  color: white;
}

.error-details-content {
  margin-top: 0.5rem;
  padding: 0.75rem;
  background-color: rgba(15, 23, 42, 0.5);
  border-radius: 0.5rem;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.error-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 1rem;
}

.error-action-button {
  display: inline-flex;
  align-items: center;
  padding: 0.5rem 0.75rem;
  border-radius: 0.5rem;
  font-size: 0.875rem;
  font-weight: 500;
  transition: all 0.2s;
  outline: none;
}

.error-action-button:focus {
  outline: none;
  box-shadow: 0 0 0 2px var(--tw-ring-offset-color, #0f172a), 0 0 0 4px var(--tw-ring-color, rgba(59, 130, 246, 0.5));
}

.error-action-retry {
  background-color: rgba(0, 245, 255, 0.2);
  color: #00f5ff;
  border: 1px solid rgba(0, 245, 255, 0.3);
}

.error-action-retry:hover {
  background-color: rgba(0, 245, 255, 0.3);
}

.error-action-retry:focus {
  box-shadow: 0 0 0 2px var(--tw-ring-offset-color, #0f172a), 0 0 0 4px rgba(0, 245, 255, 0.5);
}

.error-action-dismiss {
  background-color: rgba(51, 65, 85, 0.5);
  color: rgba(255, 255, 255, 0.8);
  border: 1px solid #475569;
}

.error-action-dismiss:hover {
  background-color: #334155;
}

.error-action-dismiss:focus {
  box-shadow: 0 0 0 2px var(--tw-ring-offset-color, #0f172a), 0 0 0 4px rgba(71, 85, 105, 0.5);
}

.error-action-report {
  background-color: rgba(255, 170, 0, 0.2);
  color: #ffaa00;
  border: 1px solid rgba(255, 170, 0, 0.3);
}

.error-action-report:hover {
  background-color: rgba(255, 170, 0, 0.3);
}

.error-action-report:focus {
  box-shadow: 0 0 0 2px var(--tw-ring-offset-color, #0f172a), 0 0 0 4px rgba(255, 170, 0, 0.5);
}

.error-action-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Анимации */
.modern-error {
  animation: errorSlideIn 0.3s ease-out;
}

@keyframes errorSlideIn {
  from {
    opacity: 0;
    transform: translateY(-10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* Неоновое свечение для критических ошибок */
.modern-error.critical {
  box-shadow: 0 0 20px rgba(239, 68, 68, 0.3);
}

/* Адаптивность */
@media (max-width: 640px) {
  .error-actions {
    flex-direction: column;
  }
  
  .error-action-button {
    width: 100%;
    justify-content: center;
  }
}
</style>

