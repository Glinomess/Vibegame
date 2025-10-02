<template>
  <div class="state-icon" :class="iconClasses">
    <IconSystem 
      :name="iconName"
      :size="size"
      :variant="variant"
      :color="iconColor"
      :animated="animated"
      :aria-label="ariaLabel"
      :class="iconSystemClasses"
    />
    
    <!-- Animated background effects -->
    <div 
      v-if="variant === 'neon'"
      class="state-background"
      :class="backgroundClasses"
      :style="{ '--state-color': stateColor }"
    ></div>
    
    <!-- Ripple effect for interactive states -->
    <div 
      v-if="showRipple"
      class="ripple-effect"
      :style="{ '--ripple-color': stateColor }"
    ></div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import IconSystem from './IconSystem.vue';

interface Props {
  state: 'loading' | 'success' | 'error' | 'warning' | 'info' | 'retry';
  size?: number | string;
  variant?: 'default' | 'neon' | 'outline' | 'filled';
  animated?: boolean;
  showRipple?: boolean;
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  size: 24,
  variant: 'neon',
  animated: true,
  showRipple: false,
  class: ''
});

const stateMap = {
  loading: 'state-loading',
  success: 'state-success',
  error: 'state-error',
  warning: 'state-warning',
  info: 'state-info',
  retry: 'state-retry'
};

const iconName = computed(() => stateMap[props.state]);

const iconColor = computed(() => {
  const colorMap = {
    loading: 'blue',
    success: 'green',
    error: 'red',
    warning: 'yellow',
    info: 'blue',
    retry: 'purple'
  };
  return colorMap[props.state];
});

const stateColor = computed(() => {
  const colorMap = {
    loading: '#00d4ff',
    success: '#10b981',
    error: '#ef4444',
    warning: '#f59e0b',
    info: '#3b82f6',
    retry: '#a855f7'
  };
  return colorMap[props.state];
});

const iconClasses = computed(() => {
  const baseClasses = 'relative inline-flex items-center justify-center';
  const stateClasses = {
    loading: 'animate-spin',
    success: 'animate-bounce',
    error: 'animate-pulse',
    warning: 'animate-pulse',
    info: '',
    retry: 'animate-pulse'
  };
  
  return [
    baseClasses,
    stateClasses[props.state],
    props.class
  ].filter(Boolean).join(' ');
});

const backgroundClasses = computed(() => {
  const stateClasses = {
    loading: 'loading-bg',
    success: 'success-bg',
    error: 'error-bg',
    warning: 'warning-bg',
    info: 'info-bg',
    retry: 'retry-bg'
  };
  
  return stateClasses[props.state];
});

const iconSystemClasses = computed(() => {
  const baseClasses = 'transition-all duration-300';
  const animationClasses = props.animated ? 'animate-pulse' : '';
  
  return [
    baseClasses,
    animationClasses
  ].filter(Boolean).join(' ');
});

const ariaLabel = computed(() => {
  const labels = {
    loading: 'Загрузка',
    success: 'Успешно',
    error: 'Ошибка',
    warning: 'Предупреждение',
    info: 'Информация',
    retry: 'Повторить'
  };
  return labels[props.state];
});

// Ripple effect trigger
const showRipple = ref(false);

watch(() => props.showRipple, (newVal) => {
  if (newVal) {
    showRipple.value = true;
    setTimeout(() => {
      showRipple.value = false;
    }, 600);
  }
});
</script>

<style scoped>
.state-icon {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.state-background {
  position: absolute;
  inset: -4px;
  border-radius: 50%;
  z-index: -1;
}

/* Loading background */
.loading-bg {
  background: conic-gradient(
    from 0deg,
    var(--state-color),
    transparent,
    var(--state-color)
  );
  opacity: 0.3;
  animation: loading-rotate 2s linear infinite;
}

/* Success background */
.success-bg {
  background: radial-gradient(
    circle,
    var(--state-color) 0%,
    transparent 70%
  );
  opacity: 0.4;
  animation: success-pulse 1.5s ease-in-out infinite;
}

/* Error background */
.error-bg {
  background: radial-gradient(
    circle,
    var(--state-color) 0%,
    transparent 70%
  );
  opacity: 0.3;
  animation: error-shake 0.5s ease-in-out infinite;
}

/* Warning background */
.warning-bg {
  background: radial-gradient(
    circle,
    var(--state-color) 0%,
    transparent 70%
  );
  opacity: 0.4;
  animation: warning-flash 1s ease-in-out infinite;
}

/* Info background */
.info-bg {
  background: radial-gradient(
    circle,
    var(--state-color) 0%,
    transparent 70%
  );
  opacity: 0.2;
  animation: info-fade 2s ease-in-out infinite;
}

/* Retry background */
.retry-bg {
  background: conic-gradient(
    from 0deg,
    var(--state-color),
    transparent,
    var(--state-color)
  );
  opacity: 0.3;
  animation: retry-rotate 1.5s linear infinite;
}

/* Ripple effect */
.ripple-effect {
  position: absolute;
  inset: -12px;
  border: 2px solid var(--ripple-color);
  border-radius: 50%;
  opacity: 0;
  animation: ripple-expand 0.6s ease-out;
}

@keyframes loading-rotate {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

@keyframes success-pulse {
  0%, 100% { 
    transform: scale(1);
    opacity: 0.4;
  }
  50% { 
    transform: scale(1.1);
    opacity: 0.6;
  }
}

@keyframes error-shake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-2px); }
  75% { transform: translateX(2px); }
}

@keyframes warning-flash {
  0%, 100% { opacity: 0.4; }
  50% { opacity: 0.8; }
}

@keyframes info-fade {
  0%, 100% { opacity: 0.2; }
  50% { opacity: 0.4; }
}

@keyframes retry-rotate {
  from { transform: rotate(0deg) scale(1); }
  50% { transform: rotate(180deg) scale(1.1); }
  to { transform: rotate(360deg) scale(1); }
}

@keyframes ripple-expand {
  0% {
    transform: scale(0.8);
    opacity: 1;
  }
  100% {
    transform: scale(1.5);
    opacity: 0;
  }
}

/* Hover effects */
.state-icon:hover .state-background {
  opacity: 0.6;
}

.state-icon:hover .loading-bg {
  animation-duration: 1s;
}

.state-icon:hover .retry-bg {
  animation-duration: 1s;
}

/* Focus states for accessibility */
.state-icon:focus-within {
  outline: 2px solid var(--state-color);
  outline-offset: 2px;
}
</style>
