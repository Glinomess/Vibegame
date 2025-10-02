<template>
  <Transition
    :name="transitionName"
    @enter="onEnter"
    @leave="onLeave"
  >
    <div 
      v-if="visible"
      class="notification-container" 
      :class="containerClasses"
      :style="containerStyle"
      role="alert"
      :aria-live="ariaLive"
      :aria-label="ariaLabel"
    >
      <!-- Notification content -->
      <div class="notification-content" :class="contentClasses">
        <!-- Icon -->
        <div v-if="showIcon" class="notification-icon" :class="iconClasses">
          <StateIcon 
            :state="iconState" 
            :size="iconSize"
            :variant="iconVariant"
            :animated="animated"
          />
        </div>
        
        <!-- Main content -->
        <div class="notification-body" :class="bodyClasses">
          <!-- Title -->
          <div v-if="title" class="notification-title" :class="titleClasses">
            {{ title }}
          </div>
          
          <!-- Message -->
          <div v-if="message" class="notification-message" :class="messageClasses">
            {{ message }}
          </div>
          
          <!-- Actions -->
          <div v-if="showActions" class="notification-actions" :class="actionsClasses">
            <button
              v-if="showRetry"
              @click="handleRetry"
              class="notification-action"
              :class="actionClasses"
            >
              Повторить
            </button>
            <button
              v-if="showDismiss"
              @click="handleDismiss"
              class="notification-action"
              :class="actionClasses"
            >
              Закрыть
            </button>
          </div>
        </div>
        
        <!-- Close button -->
        <button
          v-if="showClose"
          @click="handleClose"
          class="notification-close"
          :class="closeClasses"
          :aria-label="closeAriaLabel"
        >
          <IconSystem name="ui-close" :size="16" />
        </button>
      </div>
      
      <!-- Progress bar for auto-dismiss -->
      <div v-if="showProgress && autoDismiss" class="notification-progress" :class="progressClasses">
        <div 
          class="notification-progress-bar" 
          :class="progressBarClasses"
          :style="progressStyle"
        ></div>
      </div>
      
      <!-- Animated background effects -->
      <div v-if="showEffects" class="notification-effects" :class="effectsClasses">
        <!-- Ripple effect -->
        <div 
          v-if="showRipple"
          class="notification-ripple" 
          :class="rippleClasses"
        ></div>
        
        <!-- Glow effect -->
        <div 
          v-if="showGlow"
          class="notification-glow" 
          :class="glowClasses"
        ></div>
        
        <!-- Particles -->
        <div v-if="showParticles" class="notification-particles">
          <div 
            v-for="i in particleCount" 
            :key="i"
            class="notification-particle" 
            :class="particleClasses"
            :style="getParticleStyle(i)"
          ></div>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { computed, ref, watch, onMounted, onUnmounted } from 'vue';
import StateIcon from './StateIcon.vue';
import IconSystem from './IconSystem.vue';

interface Props {
  type?: 'success' | 'error' | 'warning' | 'info' | 'loading';
  variant?: 'default' | 'neon' | 'minimal' | 'elevated';
  position?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' | 'top-center' | 'bottom-center';
  size?: 'sm' | 'md' | 'lg';
  title?: string;
  message?: string;
  showIcon?: boolean;
  showClose?: boolean;
  showActions?: boolean;
  showRetry?: boolean;
  showDismiss?: boolean;
  showProgress?: boolean;
  showEffects?: boolean;
  showRipple?: boolean;
  showGlow?: boolean;
  showParticles?: boolean;
  animated?: boolean;
  autoDismiss?: boolean;
  dismissDelay?: number;
  particleCount?: number;
  ariaLabel?: string;
  closeAriaLabel?: string;
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  type: 'info',
  variant: 'default',
  position: 'top-right',
  size: 'md',
  showIcon: true,
  showClose: true,
  showActions: false,
  showRetry: false,
  showDismiss: false,
  showProgress: true,
  showEffects: true,
  showRipple: true,
  showGlow: false,
  showParticles: false,
  animated: true,
  autoDismiss: true,
  dismissDelay: 5000,
  particleCount: 6,
  closeAriaLabel: 'Закрыть уведомление',
  class: ''
});

const emit = defineEmits<{
  'close': [];
  'retry': [];
  'dismiss': [];
  'show': [];
  'hide': [];
}>();

// State
const visible = ref(false);
const progress = ref(100);
const autoDismissTimer = ref<number | null>(null);
const progressTimer = ref<number | null>(null);

// Icon configuration
const iconState = computed(() => {
  const stateMap = {
    success: 'success',
    error: 'error',
    warning: 'warning',
    info: 'info',
    loading: 'loading'
  };
  return stateMap[props.type];
});

const iconSize = computed(() => {
  const sizeMap = { sm: 16, md: 20, lg: 24 };
  return sizeMap[props.size];
});

const iconVariant = computed(() => {
  if (props.variant === 'neon') return 'neon';
  return 'default';
});

// Transition configuration
const transitionName = computed(() => {
  const positionMap = {
    'top-right': 'slide-left',
    'top-left': 'slide-right',
    'bottom-right': 'slide-left',
    'bottom-left': 'slide-right',
    'top-center': 'slide-down',
    'bottom-center': 'slide-up'
  };
  return positionMap[props.position];
});

// Aria live configuration
const ariaLive = computed((): 'polite' | 'assertive' | 'off' => {
  const typeMap: Record<string, 'polite' | 'assertive' | 'off'> = {
    success: 'polite',
    error: 'assertive',
    warning: 'polite',
    info: 'polite',
    loading: 'polite'
  };
  return typeMap[props.type] || 'polite';
});

// Container classes
const containerClasses = computed(() => {
  const baseClasses = [
    'relative',
    'max-w-sm',
    'rounded-xl',
    'backdrop-blur-sm',
    'shadow-lg',
    'overflow-hidden',
    'transform-gpu',
    'transition-all',
    'duration-300',
    'ease-out'
  ];
  
  const sizeClasses = {
    sm: 'p-3',
    md: 'p-4',
    lg: 'p-6'
  };
  
  const variantClasses = {
    default: 'bg-white/10 border border-white/20',
    neon: 'bg-black/50 border border-cyan-400/50',
    minimal: 'bg-white/5 border border-white/10',
    elevated: 'bg-white/20 border border-white/30 shadow-2xl'
  };
  
  const typeClasses = {
    success: 'border-l-4 border-l-green-400',
    error: 'border-l-4 border-l-red-500',
    warning: 'border-l-4 border-l-yellow-400',
    info: 'border-l-4 border-l-blue-400',
    loading: 'border-l-4 border-l-blue-400'
  };
  
  return [
    ...baseClasses,
    sizeClasses[props.size],
    variantClasses[props.variant],
    typeClasses[props.type],
    props.class
  ];
});

// Container style
const containerStyle = computed(() => {
  const styles: Record<string, any> = {};
  
  if (props.variant === 'neon') {
    styles.boxShadow = '0 0 20px rgba(0, 245, 255, 0.3)';
  }
  
  return styles;
});

// Content classes
const contentClasses = computed(() => [
  'flex',
  'items-start',
  'space-x-3'
]);

// Icon classes
const iconClasses = computed(() => [
  'flex-shrink-0',
  'mt-0.5'
]);

// Body classes
const bodyClasses = computed(() => [
  'flex-1',
  'min-w-0'
]);

// Title classes
const titleClasses = computed(() => {
  const baseClasses = [
    'font-semibold',
    'leading-tight'
  ];
  
  const sizeClasses = {
    sm: 'text-sm',
    md: 'text-base',
    lg: 'text-lg'
  };
  
  const typeClasses = {
    success: 'text-green-400',
    error: 'text-red-400',
    warning: 'text-yellow-400',
    info: 'text-blue-400',
    loading: 'text-blue-400'
  };
  
  return [...baseClasses, sizeClasses[props.size], typeClasses[props.type]];
});

// Message classes
const messageClasses = computed(() => {
  const baseClasses = [
    'mt-1',
    'text-white/80',
    'leading-relaxed'
  ];
  
  const sizeClasses = {
    sm: 'text-xs',
    md: 'text-sm',
    lg: 'text-base'
  };
  
  return [...baseClasses, sizeClasses[props.size]];
});

// Actions classes
const actionsClasses = computed(() => [
  'mt-3',
  'flex',
  'space-x-2'
]);

// Action classes
const actionClasses = computed(() => [
  'px-3',
  'py-1.5',
  'text-xs',
  'font-medium',
  'rounded-lg',
  'transition-colors',
  'duration-200',
  'hover:bg-white/10',
  'focus:outline-none',
  'focus:ring-2',
  'focus:ring-cyan-400/50'
]);

// Close classes
const closeClasses = computed(() => [
  'flex-shrink-0',
  'p-1',
  'rounded-lg',
  'text-white/60',
  'hover:text-white',
  'hover:bg-white/10',
  'transition-all',
  'duration-200',
  'focus:outline-none',
  'focus:ring-2',
  'focus:ring-cyan-400/50'
]);

// Progress classes
const progressClasses = computed(() => [
  'absolute',
  'bottom-0',
  'left-0',
  'right-0',
  'h-1',
  'bg-white/10'
]);

// Progress bar classes
const progressBarClasses = computed(() => {
  const typeClasses = {
    success: 'bg-green-400',
    error: 'bg-red-500',
    warning: 'bg-yellow-400',
    info: 'bg-blue-400',
    loading: 'bg-blue-400'
  };
  
  return [
    'h-full',
    'transition-all',
    'duration-100',
    'ease-linear',
    typeClasses[props.type]
  ];
});

// Progress style
const progressStyle = computed(() => ({
  width: `${progress.value}%`
}));

// Effects classes
const effectsClasses = computed(() => [
  'absolute',
  'inset-0',
  'pointer-events-none',
  'overflow-hidden'
]);

// Ripple classes
const rippleClasses = computed(() => [
  'absolute',
  'inset-0',
  'bg-white/20',
  'rounded-full',
  'scale-0',
  'animate-ripple'
]);

// Glow classes
const glowClasses = computed(() => [
  'absolute',
  'inset-0',
  'rounded-xl',
  'opacity-30',
  'blur-sm',
  'animate-pulse'
]);

// Particle classes
const particleClasses = computed(() => [
  'absolute',
  'w-1',
  'h-1',
  'bg-white/60',
  'rounded-full',
  'animate-float'
]);

// Get particle style
const getParticleStyle = (index: number) => {
  const angle = (index * 360) / props.particleCount;
  const radius = 50 + (index % 3) * 20;
  const x = 50 + Math.cos(angle * Math.PI / 180) * radius;
  const y = 50 + Math.sin(angle * Math.PI / 180) * radius;
  
  return {
    left: `${x}%`,
    top: `${y}%`,
    animationDelay: `${index * 0.2}s`,
    animationDuration: `${2 + (index * 0.1)}s`
  };
};

// Show notification
const show = () => {
  visible.value = true;
  emit('show');
  
  if (props.autoDismiss) {
    startAutoDismiss();
  }
};

// Hide notification
const hide = () => {
  visible.value = false;
  emit('hide');
  clearTimers();
};

// Handle close
const handleClose = () => {
  hide();
  emit('close');
};

// Handle retry
const handleRetry = () => {
  emit('retry');
};

// Handle dismiss
const handleDismiss = () => {
  hide();
  emit('dismiss');
};

// Start auto dismiss
const startAutoDismiss = () => {
  if (autoDismissTimer.value) {
    clearTimeout(autoDismissTimer.value);
  }
  
  if (progressTimer.value) {
    clearInterval(progressTimer.value);
  }
  
  progress.value = 100;
  
  // Progress bar animation
  const progressStep = 100 / (props.dismissDelay / 100);
  progressTimer.value = setInterval(() => {
    progress.value = Math.max(0, progress.value - progressStep);
  }, 100);
  
  // Auto dismiss
  autoDismissTimer.value = setTimeout(() => {
    hide();
  }, props.dismissDelay);
};

// Clear timers
const clearTimers = () => {
  if (autoDismissTimer.value) {
    clearTimeout(autoDismissTimer.value);
    autoDismissTimer.value = null;
  }
  
  if (progressTimer.value) {
    clearInterval(progressTimer.value);
    progressTimer.value = null;
  }
};

// Transition hooks
const onEnter = (el: Element) => {
  if (props.showRipple) {
    // Trigger ripple effect
    const ripple = el.querySelector('.notification-ripple');
    if (ripple) {
      ripple.classList.add('animate-ripple');
    }
  }
};

const onLeave = (el: Element) => {
  // Cleanup animations
};

// Watch for visibility changes
watch(visible, (newVisible) => {
  if (newVisible) {
    show();
  }
});

// Lifecycle
onMounted(() => {
  show();
});

onUnmounted(() => {
  clearTimers();
});

// Expose methods
defineExpose({
  show,
  hide
});
</script>

<style scoped>
@keyframes ripple {
  0% {
    transform: scale(0);
    opacity: 1;
  }
  100% {
    transform: scale(4);
    opacity: 0;
  }
}

@keyframes float {
  0%, 100% {
    transform: translateY(0px) scale(1);
    opacity: 0.6;
  }
  50% {
    transform: translateY(-4px) scale(1.2);
    opacity: 1;
  }
}

.animate-ripple {
  animation: ripple 0.6s ease-out;
}

.animate-float {
  animation: float 2s ease-in-out infinite;
}

/* Transition animations */
.slide-left-enter-active,
.slide-left-leave-active {
  transition: all 0.3s ease-out;
}

.slide-left-enter-from {
  transform: translateX(100%);
  opacity: 0;
}

.slide-left-leave-to {
  transform: translateX(100%);
  opacity: 0;
}

.slide-right-enter-active,
.slide-right-leave-active {
  transition: all 0.3s ease-out;
}

.slide-right-enter-from {
  transform: translateX(-100%);
  opacity: 0;
}

.slide-right-leave-to {
  transform: translateX(-100%);
  opacity: 0;
}

.slide-up-enter-active,
.slide-up-leave-active {
  transition: all 0.3s ease-out;
}

.slide-up-enter-from {
  transform: translateY(100%);
  opacity: 0;
}

.slide-up-leave-to {
  transform: translateY(100%);
  opacity: 0;
}

.slide-down-enter-active,
.slide-down-leave-active {
  transition: all 0.3s ease-out;
}

.slide-down-enter-from {
  transform: translateY(-100%);
  opacity: 0;
}

.slide-down-leave-to {
  transform: translateY(-100%);
  opacity: 0;
}

/* Neon glow effects */
.notification-container.neon {
  box-shadow: 0 0 20px rgba(0, 245, 255, 0.3);
}

.notification-container.neon .notification-glow {
  background: linear-gradient(45deg, #00f5ff, #bf00ff, #ff0080);
}

/* Accessibility improvements */
.notification-container:focus-within {
  outline: 2px solid var(--neon-blue);
  outline-offset: 2px;
}

/* High contrast mode support */
@media (prefers-contrast: high) {
  .notification-container {
    border: 2px solid currentColor;
  }
  
  .notification-action {
    border: 1px solid currentColor;
  }
}

/* Reduced motion support */
@media (prefers-reduced-motion: reduce) {
  .animate-ripple,
  .animate-float {
    animation: none;
  }
  
  .notification-container {
    transition: opacity 0.3s ease-out;
  }
}
</style>
