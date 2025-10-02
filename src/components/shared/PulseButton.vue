<template>
  <button
    class="pulse-button"
    :class="buttonClasses"
    :disabled="disabled"
    @click="onClick"
    @mouseenter="onMouseEnter"
    @mouseleave="onMouseLeave"
  >
    <div class="pulse-button-content">
      <slot />
    </div>
    
    <!-- Ripple effect -->
    <div v-if="ripple" class="ripple" :class="{ active: isRippling }"></div>
    
    <!-- Glow effect -->
    <div v-if="glow" class="glow-effect"></div>
  </button>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';

interface Props {
  variant?: 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  pulse?: 'active' | 'success' | 'warning' | 'error' | 'none';
  glow?: boolean;
  ripple?: boolean;
  morph?: boolean;
  disabled?: boolean;
  loading?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'primary',
  size: 'md',
  pulse: 'none',
  glow: false,
  ripple: true,
  morph: false,
  disabled: false,
  loading: false
});

const emit = defineEmits<{
  click: [event: MouseEvent];
  mouseEnter: [event: MouseEvent];
  mouseLeave: [event: MouseEvent];
}>();

const isRippling = ref(false);

const buttonClasses = computed(() => {
  const classes = ['relative', 'overflow-hidden', 'font-semibold', 'rounded-xl', 'transition-all', 'duration-300'];
  
  // Size classes
  const sizeClasses = {
    sm: 'px-3 py-2 text-sm',
    md: 'px-4 py-3 text-base',
    lg: 'px-6 py-4 text-lg',
    xl: 'px-8 py-5 text-xl'
  };
  classes.push(sizeClasses[props.size]);
  
  // Variant classes
  const variantClasses = {
    primary: 'bg-primary-gradient text-white shadow-lg hover:shadow-xl',
    secondary: 'bg-secondary-gradient text-white shadow-lg hover:shadow-xl',
    success: 'bg-success-gradient text-white shadow-lg hover:shadow-xl',
    warning: 'bg-warning-gradient text-white shadow-lg hover:shadow-xl',
    error: 'bg-danger-gradient text-white shadow-lg hover:shadow-xl',
    info: 'bg-accent-gradient text-white shadow-lg hover:shadow-xl'
  };
  classes.push(variantClasses[props.variant]);
  
  // Pulse classes
  if (props.pulse !== 'none') {
    classes.push(`pulse-${props.pulse}`);
  }
  
  // Effect classes
  if (props.glow) {
    classes.push('glow-hover');
  }
  
  if (props.morph) {
    classes.push('morph-button');
  }
  
  if (props.ripple) {
    classes.push('ripple-effect');
  }
  
  // Hover effects
  if (!props.disabled && !props.loading) {
    classes.push('hover-scale', 'hover:shadow-2xl');
  }
  
  // Disabled state
  if (props.disabled || props.loading) {
    classes.push('opacity-50', 'cursor-not-allowed');
  }
  
  return classes;
});

const onMouseEnter = (event: MouseEvent) => {
  if (!props.disabled && !props.loading) {
    emit('mouseEnter', event);
  }
};

const onMouseLeave = (event: MouseEvent) => {
  if (!props.disabled && !props.loading) {
    emit('mouseLeave', event);
  }
};

const onClick = (event: MouseEvent) => {
  if (!props.disabled && !props.loading) {
    // Trigger ripple effect
    if (props.ripple) {
      isRippling.value = true;
      setTimeout(() => {
        isRippling.value = false;
      }, 600);
    }
    
    emit('click', event);
  }
};
</script>

<style scoped>
.pulse-button {
  position: relative;
  transform-style: preserve-3d;
}

.pulse-button-content {
  position: relative;
  z-index: 2;
}

.ripple {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 0;
  height: 0;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.3);
  transform: translate(-50%, -50%);
  transition: width 0.6s, height 0.6s;
  z-index: 1;
}

.ripple.active {
  width: 300px;
  height: 300px;
}

.glow-effect {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  border-radius: inherit;
  background: linear-gradient(45deg, var(--neon-blue), var(--neon-purple));
  opacity: 0;
  filter: blur(10px);
  transition: opacity 0.3s ease;
  z-index: -1;
}

.pulse-button:hover .glow-effect {
  opacity: 0.6;
}

/* Loading state */
.pulse-button.loading {
  pointer-events: none;
}

.pulse-button.loading .pulse-button-content {
  opacity: 0.7;
}

/* Focus styles */
.pulse-button:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}

/* Active state */
.pulse-button:active:not(:disabled) {
  transform: scale(0.95);
}

/* Disabled state */
.pulse-button:disabled {
  cursor: not-allowed;
  filter: grayscale(0.3);
}

/* Pulse animations */
.pulse-button.pulse-active {
  animation: pulseActive 1.5s ease-in-out infinite;
}

.pulse-button.pulse-success {
  animation: pulseSuccess 1s ease-in-out infinite;
}

.pulse-button.pulse-warning {
  animation: pulseWarning 1s ease-in-out infinite;
}

.pulse-button.pulse-error {
  animation: pulseError 1s ease-in-out infinite;
}

@keyframes pulseActive {
  0%, 100% {
    transform: scale(1);
    box-shadow: 0 0 0 0 rgba(0, 245, 255, 0.4);
  }
  50% {
    transform: scale(1.02);
    box-shadow: 0 0 0 8px rgba(0, 245, 255, 0);
  }
}

@keyframes pulseSuccess {
  0%, 100% {
    transform: scale(1);
    box-shadow: 0 0 0 0 rgba(0, 255, 136, 0.4);
  }
  50% {
    transform: scale(1.02);
    box-shadow: 0 0 0 8px rgba(0, 255, 136, 0);
  }
}

@keyframes pulseWarning {
  0%, 100% {
    transform: scale(1);
    box-shadow: 0 0 0 0 rgba(255, 170, 0, 0.4);
  }
  50% {
    transform: scale(1.02);
    box-shadow: 0 0 0 8px rgba(255, 170, 0, 0);
  }
}

@keyframes pulseError {
  0%, 100% {
    transform: scale(1);
    box-shadow: 0 0 0 0 rgba(255, 51, 102, 0.4);
  }
  50% {
    transform: scale(1.02);
    box-shadow: 0 0 0 8px rgba(255, 51, 102, 0);
  }
}
</style>
