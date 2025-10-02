<template>
  <div class="progress-container" :class="containerClasses">
    <!-- Background track -->
    <div class="progress-track" :class="trackClasses">
      <!-- Progress fill with gradient -->
      <div 
        class="progress-fill" 
        :class="fillClasses"
        :style="progressStyle"
        :aria-valuenow="currentValue"
        :aria-valuemin="min"
        :aria-valuemax="max"
        role="progressbar"
        :aria-label="ariaLabel"
      >
        <!-- Animated shimmer effect -->
        <div v-if="showShimmer" class="progress-shimmer" :class="shimmerClasses"></div>
        
        <!-- Glow effect for neon variant -->
        <div v-if="variant === 'neon'" class="progress-glow" :class="glowClasses"></div>
      </div>
      
      <!-- Animated particles for special effects -->
      <div v-if="showParticles" class="progress-particles">
        <div 
          v-for="i in particleCount" 
          :key="i"
          class="progress-particle"
          :class="particleClasses"
          :style="getParticleStyle(i)"
        ></div>
      </div>
    </div>
    
    <!-- Progress text -->
    <div v-if="showText" class="progress-text" :class="textClasses">
      <span class="progress-label" v-if="label">{{ label }}</span>
      <span class="progress-value">{{ displayValue }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch, onMounted, onUnmounted } from 'vue';

interface Props {
  value: number;
  max?: number;
  min?: number;
  variant?: 'default' | 'neon' | 'success' | 'warning' | 'danger' | 'info';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  animated?: boolean;
  showShimmer?: boolean;
  showParticles?: boolean;
  showText?: boolean;
  label?: string;
  gradient?: string;
  glowIntensity?: 'low' | 'medium' | 'high';
  particleCount?: number;
  ariaLabel?: string;
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  max: 100,
  min: 0,
  variant: 'default',
  size: 'md',
  animated: true,
  showShimmer: true,
  showParticles: false,
  showText: true,
  glowIntensity: 'medium',
  particleCount: 3,
  class: ''
});

const currentValue = ref(props.value);
const animationId = ref<number | null>(null);

// Calculate progress percentage
const progressPercentage = computed(() => {
  const range = props.max - props.min;
  const value = Math.max(props.min, Math.min(props.max, currentValue.value));
  return ((value - props.min) / range) * 100;
});

// Display value formatting
const displayValue = computed(() => {
  if (props.variant === 'neon') {
    return `${Math.round(progressPercentage.value)}%`;
  }
  return `${Math.round(currentValue.value)}/${props.max}`;
});

// Container classes
const containerClasses = computed(() => [
  'relative',
  'w-full',
  props.class
]);

// Track classes
const trackClasses = computed(() => {
  const baseClasses = [
    'relative',
    'overflow-hidden',
    'rounded-full',
    'bg-gray-800/50',
    'backdrop-blur-sm'
  ];
  
  const sizeClasses = {
    sm: 'h-2',
    md: 'h-3',
    lg: 'h-4',
    xl: 'h-6'
  };
  
  return [...baseClasses, sizeClasses[props.size]];
});

// Fill classes
const fillClasses = computed(() => {
  const baseClasses = [
    'relative',
    'h-full',
    'rounded-full',
    'transition-all',
    'duration-500',
    'ease-out'
  ];
  
  if (props.animated) {
    baseClasses.push('transform-gpu');
  }
  
  const variantClasses = {
    default: 'bg-gradient-to-r from-blue-500 to-blue-600',
    neon: 'bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-600',
    success: 'bg-gradient-to-r from-green-400 to-green-600',
    warning: 'bg-gradient-to-r from-yellow-400 to-orange-500',
    danger: 'bg-gradient-to-r from-red-500 to-red-600',
    info: 'bg-gradient-to-r from-blue-400 to-cyan-500'
  };
  
  return [...baseClasses, variantClasses[props.variant]];
});

// Progress style
const progressStyle = computed(() => ({
  width: `${progressPercentage.value}%`,
  background: props.gradient || undefined
}));

// Shimmer classes
const shimmerClasses = computed(() => [
  'absolute',
  'inset-0',
  'bg-gradient-to-r',
  'from-transparent',
  'via-white/30',
  'to-transparent',
  'animate-shimmer'
]);

// Glow classes
const glowClasses = computed(() => {
  const intensityClasses = {
    low: 'opacity-30',
    medium: 'opacity-50',
    high: 'opacity-70'
  };
  
  return [
    'absolute',
    'inset-0',
    'rounded-full',
    'blur-sm',
    intensityClasses[props.glowIntensity],
    'bg-gradient-to-r',
    'from-cyan-400/50',
    'via-blue-500/50',
    'to-purple-600/50'
  ];
});

// Particle classes
const particleClasses = computed(() => [
  'absolute',
  'w-1',
  'h-1',
  'bg-white/60',
  'rounded-full',
  'animate-float'
]);

// Text classes
const textClasses = computed(() => [
  'flex',
  'justify-between',
  'items-center',
  'mt-2',
  'text-sm',
  'font-medium'
]);

// Get particle style
const getParticleStyle = (index: number) => {
  const delay = index * 0.5;
  const left = (progressPercentage.value * 0.8) + (index * 10);
  
  return {
    left: `${left}%`,
    animationDelay: `${delay}s`,
    animationDuration: `${2 + (index * 0.5)}s`
  };
};

// Animate progress change
const animateProgress = (targetValue: number) => {
  if (!props.animated) {
    currentValue.value = targetValue;
    return;
  }
  
  const startValue = currentValue.value;
  const duration = 500; // ms
  const startTime = performance.now();
  
  const animate = (currentTime: number) => {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    
    // Easing function (ease-out)
    const easeOut = 1 - Math.pow(1 - progress, 3);
    
    currentValue.value = startValue + (targetValue - startValue) * easeOut;
    
    if (progress < 1) {
      animationId.value = requestAnimationFrame(animate);
    }
  };
  
  if (animationId.value) {
    cancelAnimationFrame(animationId.value);
  }
  
  animationId.value = requestAnimationFrame(animate);
};

// Watch for value changes
watch(() => props.value, (newValue) => {
  animateProgress(newValue);
}, { immediate: true });

// Cleanup
onUnmounted(() => {
  if (animationId.value) {
    cancelAnimationFrame(animationId.value);
  }
});
</script>

<style scoped>
@keyframes shimmer {
  0% {
    transform: translateX(-100%);
  }
  100% {
    transform: translateX(100%);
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

.animate-shimmer {
  animation: shimmer 2s ease-in-out infinite;
}

.animate-float {
  animation: float 2s ease-in-out infinite;
}

/* Neon glow effect */
.progress-glow {
  filter: drop-shadow(0 0 8px currentColor);
}

/* Particle animation */
.progress-particles {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  pointer-events: none;
}

/* Accessibility improvements */
.progress-container:focus-within .progress-fill {
  outline: 2px solid var(--neon-blue);
  outline-offset: 2px;
}

/* High contrast mode support */
@media (prefers-contrast: high) {
  .progress-track {
    border: 2px solid currentColor;
  }
  
  .progress-fill {
    border: 1px solid currentColor;
  }
}

/* Reduced motion support */
@media (prefers-reduced-motion: reduce) {
  .progress-fill {
    transition: width 0.3s ease-out;
  }
  
  .animate-shimmer,
  .animate-float {
    animation: none;
  }
}
</style>
