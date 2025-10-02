<template>
  <div class="timer-container" :class="containerClasses">
    <!-- Circular Progress Ring -->
    <div class="timer-ring" :class="ringClasses">
      <svg 
        class="timer-svg" 
        :width="sizeValue" 
        :height="sizeValue" 
        viewBox="0 0 100 100"
        :aria-label="ariaLabel"
      >
        <!-- Background circle -->
        <circle
          class="timer-bg"
          :class="bgClasses"
          cx="50"
          cy="50"
          :r="radius"
          :stroke-width="strokeWidth"
          fill="none"
        />
        
        <!-- Progress circle -->
        <circle
          class="timer-progress"
          :class="progressClasses"
          cx="50"
          cy="50"
          :r="radius"
          :stroke-width="strokeWidth"
          fill="none"
          :stroke-dasharray="circumference"
          :stroke-dashoffset="strokeDashoffset"
          :style="progressStyle"
        />
        
        <!-- Glow effect for neon variant -->
        <circle
          v-if="variant === 'neon'"
          class="timer-glow"
          :class="glowClasses"
          cx="50"
          cy="50"
          :r="radius"
          :stroke-width="strokeWidth + 2"
          fill="none"
          :stroke-dasharray="circumference"
          :stroke-dashoffset="strokeDashoffset"
        />
      </svg>
      
      <!-- Timer content -->
      <div class="timer-content" :class="contentClasses">
        <!-- Time display -->
        <div class="timer-time" :class="timeClasses">
          <span class="timer-minutes">{{ formattedMinutes }}</span>
          <span class="timer-separator" v-if="showSeparator">:</span>
          <span class="timer-seconds">{{ formattedSeconds }}</span>
          <span class="timer-milliseconds" v-if="showMilliseconds">.{{ formattedMilliseconds }}</span>
        </div>
        
        <!-- Timer label -->
        <div v-if="label" class="timer-label" :class="labelClasses">
          {{ label }}
        </div>
        
        <!-- Status indicator -->
        <div v-if="showStatus" class="timer-status" :class="statusClasses">
          <StateIcon 
            :state="statusIcon" 
            :size="statusSize"
            :variant="statusVariant"
            :animated="true"
          />
        </div>
      </div>
      
      <!-- Animated particles -->
      <div v-if="showParticles" class="timer-particles">
        <div 
          v-for="i in particleCount" 
          :key="i"
          class="timer-particle"
          :class="particleClasses"
          :style="getParticleStyle(i)"
        ></div>
      </div>
    </div>
    
    <!-- Pulsing ring for urgent states -->
    <div 
      v-if="isUrgent" 
      class="timer-pulse-ring" 
      :class="pulseClasses"
    ></div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch, onMounted, onUnmounted } from 'vue';
import StateIcon from './StateIcon.vue';

interface Props {
  duration: number; // in seconds
  currentTime?: number; // in seconds
  variant?: 'default' | 'neon' | 'success' | 'warning' | 'danger' | 'info';
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  animated?: boolean;
  showMilliseconds?: boolean;
  showSeparator?: boolean;
  showParticles?: boolean;
  showStatus?: boolean;
  label?: string;
  urgentThreshold?: number; // seconds remaining to show urgent state
  particleCount?: number;
  ariaLabel?: string;
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  currentTime: 0,
  variant: 'default',
  size: 'lg',
  animated: true,
  showMilliseconds: false,
  showSeparator: true,
  showParticles: false,
  showStatus: true,
  urgentThreshold: 10,
  particleCount: 6,
  class: ''
});

const emit = defineEmits<{
  'time-up': [];
  'urgent': [];
  'tick': [time: number];
}>();

// Timer state
const isRunning = ref(false);
const isPaused = ref(false);
const isComplete = ref(false);
const isUrgent = ref(false);

// Size calculations
const sizeMap = {
  sm: 80,
  md: 120,
  lg: 160,
  xl: 200,
  '2xl': 240
};

const sizeValue = computed(() => sizeMap[props.size]);
const radius = computed(() => (sizeValue.value - 20) / 2);
const circumference = computed(() => 2 * Math.PI * radius.value);
const strokeWidth = computed(() => sizeValue.value / 20);

// Progress calculations
const progress = computed(() => {
  if (props.duration === 0) return 0;
  return Math.min(props.currentTime / props.duration, 1);
});

const strokeDashoffset = computed(() => {
  return circumference.value - (progress.value * circumference.value);
});

// Time formatting
const formattedMinutes = computed(() => {
  const minutes = Math.floor(props.currentTime / 60);
  return minutes.toString().padStart(2, '0');
});

const formattedSeconds = computed(() => {
  const seconds = Math.floor(props.currentTime % 60);
  return seconds.toString().padStart(2, '0');
});

const formattedMilliseconds = computed(() => {
  const ms = Math.floor((props.currentTime % 1) * 100);
  return ms.toString().padStart(2, '0');
});

// Status calculations
const statusIcon = computed(() => {
  if (isComplete.value) return 'success';
  if (isPaused.value) return 'warning';
  if (isUrgent.value) return 'error';
  return 'loading';
});

const statusSize = computed(() => {
  const sizeMap = { sm: 16, md: 20, lg: 24, xl: 28, '2xl': 32 };
  return sizeMap[props.size];
});

const statusVariant = computed(() => {
  if (isUrgent.value) return 'neon';
  return props.variant === 'neon' ? 'neon' : 'default';
});

// Container classes
const containerClasses = computed(() => [
  'relative',
  'inline-flex',
  'items-center',
  'justify-center',
  props.class
]);

// Ring classes
const ringClasses = computed(() => [
  'relative',
  'inline-flex',
  'items-center',
  'justify-center'
]);

// Background classes
const bgClasses = computed(() => {
  const baseClasses = ['transition-colors', 'duration-300'];
  
  const variantClasses = {
    default: 'stroke-gray-700',
    neon: 'stroke-gray-800/50',
    success: 'stroke-green-800/50',
    warning: 'stroke-yellow-800/50',
    danger: 'stroke-red-800/50',
    info: 'stroke-blue-800/50'
  };
  
  return [...baseClasses, variantClasses[props.variant]];
});

// Progress classes
const progressClasses = computed(() => {
  const baseClasses = [
    'transition-all',
    'duration-300',
    'ease-out',
    'origin-center',
    'transform-gpu'
  ];
  
  if (props.animated) {
    baseClasses.push('animate-pulse-slow');
  }
  
  const variantClasses = {
    default: 'stroke-blue-500',
    neon: 'stroke-cyan-400',
    success: 'stroke-green-400',
    warning: 'stroke-yellow-400',
    danger: 'stroke-red-500',
    info: 'stroke-blue-400'
  };
  
  return [...baseClasses, variantClasses[props.variant]];
});

// Progress style
const progressStyle = computed(() => {
  const styles: Record<string, any> = {};
  
  if (props.variant === 'neon') {
    styles.filter = 'drop-shadow(0 0 8px currentColor)';
  }
  
  if (props.gradient) {
    styles.stroke = `url(#gradient-${props.variant})`;
  }
  
  return styles;
});

// Glow classes
const glowClasses = computed(() => [
  'opacity-30',
  'blur-sm',
  'transition-opacity',
  'duration-300'
]);

// Content classes
const contentClasses = computed(() => [
  'absolute',
  'inset-0',
  'flex',
  'flex-col',
  'items-center',
  'justify-center',
  'text-center'
]);

// Time classes
const timeClasses = computed(() => {
  const baseClasses = [
    'font-game',
    'font-bold',
    'leading-none',
    'select-none'
  ];
  
  const sizeClasses = {
    sm: 'text-lg',
    md: 'text-2xl',
    lg: 'text-3xl',
    xl: 'text-4xl',
    '2xl': 'text-5xl'
  };
  
  const variantClasses = {
    default: 'text-white',
    neon: 'text-cyan-400',
    success: 'text-green-400',
    warning: 'text-yellow-400',
    danger: 'text-red-500',
    info: 'text-blue-400'
  };
  
  return [...baseClasses, sizeClasses[props.size], variantClasses[props.variant]];
});

// Label classes
const labelClasses = computed(() => [
  'text-xs',
  'font-medium',
  'opacity-70',
  'mt-1',
  'uppercase',
  'tracking-wider'
]);

// Status classes
const statusClasses = computed(() => [
  'mt-2',
  'transition-all',
  'duration-300'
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

// Pulse classes
const pulseClasses = computed(() => [
  'absolute',
  'inset-0',
  'rounded-full',
  'border-2',
  'border-red-500/50',
  'animate-ping'
]);

// Get particle style
const getParticleStyle = (index: number) => {
  const angle = (index * 360) / props.particleCount;
  const x = 50 + Math.cos(angle * Math.PI / 180) * (radius.value - 10);
  const y = 50 + Math.sin(angle * Math.PI / 180) * (radius.value - 10);
  
  return {
    left: `${x}%`,
    top: `${y}%`,
    animationDelay: `${index * 0.2}s`,
    animationDuration: `${2 + (index * 0.1)}s`
  };
};

// Watch for urgent state
watch(() => props.currentTime, (newTime) => {
  const remaining = props.duration - newTime;
  isUrgent.value = remaining <= props.urgentThreshold && remaining > 0;
  
  if (isUrgent.value && !isComplete.value) {
    emit('urgent');
  }
  
  emit('tick', newTime);
});

// Watch for completion
watch(() => props.currentTime, (newTime) => {
  if (newTime >= props.duration && !isComplete.value) {
    isComplete.value = true;
    emit('time-up');
  }
});

// Animation frame for smooth updates
let animationFrame: number | null = null;

const updateTimer = () => {
  if (isRunning.value && !isPaused.value && !isComplete.value) {
    // This would be handled by parent component
    // Timer logic should be managed externally
  }
  
  if (isRunning.value) {
    animationFrame = requestAnimationFrame(updateTimer);
  }
};

onMounted(() => {
  if (props.animated) {
    updateTimer();
  }
});

onUnmounted(() => {
  if (animationFrame) {
    cancelAnimationFrame(animationFrame);
  }
});
</script>

<style scoped>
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

.animate-float {
  animation: float 2s ease-in-out infinite;
}

/* Timer SVG styles */
.timer-svg {
  transform: rotate(-90deg);
}

/* Particle container */
.timer-particles {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

/* Urgent state animation */
.timer-container:has(.timer-pulse-ring) .timer-progress {
  animation: urgent-pulse 0.5s ease-in-out infinite alternate;
}

@keyframes urgent-pulse {
  0% {
    filter: drop-shadow(0 0 8px currentColor);
  }
  100% {
    filter: drop-shadow(0 0 16px currentColor) drop-shadow(0 0 24px currentColor);
  }
}

/* Accessibility improvements */
.timer-container:focus-within .timer-progress {
  outline: 2px solid var(--neon-blue);
  outline-offset: 2px;
}

/* High contrast mode support */
@media (prefers-contrast: high) {
  .timer-bg {
    stroke-width: 3;
  }
  
  .timer-progress {
    stroke-width: 4;
  }
}

/* Reduced motion support */
@media (prefers-reduced-motion: reduce) {
  .timer-progress {
    transition: stroke-dashoffset 0.3s ease-out;
  }
  
  .animate-float,
  .animate-pulse-slow {
    animation: none;
  }
}
</style>
