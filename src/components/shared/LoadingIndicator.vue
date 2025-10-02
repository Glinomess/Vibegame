<template>
  <div class="loading-container" :class="containerClasses">
    <!-- Spinner variants -->
    <div v-if="type === 'spinner'" class="loading-spinner" :class="spinnerClasses">
      <div class="spinner-ring" :class="ringClasses"></div>
      <div class="spinner-ring" :class="ringClasses" :style="{ animationDelay: '0.15s' }"></div>
      <div class="spinner-ring" :class="ringClasses" :style="{ animationDelay: '0.3s' }"></div>
    </div>
    
    <!-- Dots variant -->
    <div v-else-if="type === 'dots'" class="loading-dots" :class="dotsClasses">
      <div 
        v-for="i in 3" 
        :key="i"
        class="loading-dot" 
        :class="dotClasses"
        :style="{ animationDelay: `${i * 0.2}s` }"
      ></div>
    </div>
    
    <!-- Pulse variant -->
    <div v-else-if="type === 'pulse'" class="loading-pulse" :class="pulseClasses">
      <div class="pulse-circle" :class="pulseCircleClasses"></div>
      <div class="pulse-ring" :class="pulseRingClasses"></div>
    </div>
    
    <!-- Wave variant -->
    <div v-else-if="type === 'wave'" class="loading-wave" :class="waveClasses">
      <div 
        v-for="i in 5" 
        :key="i"
        class="wave-bar" 
        :class="waveBarClasses"
        :style="{ animationDelay: `${i * 0.1}s` }"
      ></div>
    </div>
    
    <!-- Orbit variant -->
    <div v-else-if="type === 'orbit'" class="loading-orbit" :class="orbitClasses">
      <div class="orbit-center" :class="orbitCenterClasses"></div>
      <div 
        v-for="i in 3" 
        :key="i"
        class="orbit-dot" 
        :class="orbitDotClasses"
        :style="getOrbitStyle(i)"
      ></div>
    </div>
    
    <!-- Neon variant -->
    <div v-else-if="type === 'neon'" class="loading-neon" :class="neonClasses">
      <div class="neon-ring" :class="neonRingClasses">
        <div class="neon-glow" :class="neonGlowClasses"></div>
      </div>
      <div class="neon-particles">
        <div 
          v-for="i in particleCount" 
          :key="i"
          class="neon-particle" 
          :class="neonParticleClasses"
          :style="getNeonParticleStyle(i)"
        ></div>
      </div>
    </div>
    
    <!-- Loading text -->
    <div v-if="showText" class="loading-text" :class="textClasses">
      <span class="loading-message" v-if="message">{{ message }}</span>
      <span class="loading-percentage" v-if="showPercentage && progress !== null">
        {{ Math.round(progress) }}%
      </span>
    </div>
    
    <!-- Progress bar for percentage loading -->
    <div v-if="showProgress && progress !== null" class="loading-progress" :class="progressClasses">
      <ProgressBar 
        :value="progress"
        :max="100"
        :variant="variant"
        :size="progressSize"
        :animated="true"
        :show-text="false"
        :show-shimmer="true"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import ProgressBar from './ProgressBar.vue';

interface Props {
  type?: 'spinner' | 'dots' | 'pulse' | 'wave' | 'orbit' | 'neon';
  variant?: 'default' | 'neon' | 'success' | 'warning' | 'danger' | 'info';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  message?: string;
  showText?: boolean;
  showPercentage?: boolean;
  showProgress?: boolean;
  progress?: number | null;
  particleCount?: number;
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  type: 'spinner',
  variant: 'default',
  size: 'md',
  showText: true,
  showPercentage: false,
  showProgress: false,
  progress: null,
  particleCount: 8,
  class: ''
});

// Size calculations
const sizeMap = {
  sm: { container: 'w-8 h-8', text: 'text-sm', progress: 'sm' as const },
  md: { container: 'w-12 h-12', text: 'text-base', progress: 'md' as const },
  lg: { container: 'w-16 h-16', text: 'text-lg', progress: 'lg' as const },
  xl: { container: 'w-20 h-20', text: 'text-xl', progress: 'xl' as const }
};

const currentSize = computed(() => sizeMap[props.size]);
const progressSize = computed(() => currentSize.value.progress);

// Container classes
const containerClasses = computed(() => [
  'flex',
  'flex-col',
  'items-center',
  'justify-center',
  'space-y-3',
  props.class
]);

// Spinner classes
const spinnerClasses = computed(() => [
  'relative',
  currentSize.value.container,
  'flex',
  'items-center',
  'justify-center'
]);

const ringClasses = computed(() => {
  const baseClasses = [
    'absolute',
    'w-full',
    'h-full',
    'rounded-full',
    'border-2',
    'border-transparent',
    'animate-spin'
  ];
  
  const variantClasses = {
    default: 'border-t-blue-500',
    neon: 'border-t-cyan-400',
    success: 'border-t-green-400',
    warning: 'border-t-yellow-400',
    danger: 'border-t-red-500',
    info: 'border-t-blue-400'
  };
  
  return [...baseClasses, variantClasses[props.variant]];
});

// Dots classes
const dotsClasses = computed(() => [
  'flex',
  'space-x-2',
  'items-center',
  'justify-center'
]);

const dotClasses = computed(() => {
  const baseClasses = [
    'rounded-full',
    'animate-bounce'
  ];
  
  const sizeClasses = {
    sm: 'w-2 h-2',
    md: 'w-3 h-3',
    lg: 'w-4 h-4',
    xl: 'w-5 h-5'
  };
  
  const variantClasses = {
    default: 'bg-blue-500',
    neon: 'bg-cyan-400',
    success: 'bg-green-400',
    warning: 'bg-yellow-400',
    danger: 'bg-red-500',
    info: 'bg-blue-400'
  };
  
  return [...baseClasses, sizeClasses[props.size], variantClasses[props.variant]];
});

// Pulse classes
const pulseClasses = computed(() => [
  'relative',
  currentSize.value.container,
  'flex',
  'items-center',
  'justify-center'
]);

const pulseCircleClasses = computed(() => {
  const baseClasses = [
    'w-full',
    'h-full',
    'rounded-full',
    'animate-pulse'
  ];
  
  const variantClasses = {
    default: 'bg-blue-500/30',
    neon: 'bg-cyan-400/30',
    success: 'bg-green-400/30',
    warning: 'bg-yellow-400/30',
    danger: 'bg-red-500/30',
    info: 'bg-blue-400/30'
  };
  
  return [...baseClasses, variantClasses[props.variant]];
});

const pulseRingClasses = computed(() => [
  'absolute',
  'inset-0',
  'rounded-full',
  'border-2',
  'animate-ping',
  'opacity-75'
]);

// Wave classes
const waveClasses = computed(() => [
  'flex',
  'items-end',
  'space-x-1',
  'h-8'
]);

const waveBarClasses = computed(() => {
  const baseClasses = [
    'animate-wave',
    'rounded-sm'
  ];
  
  const sizeClasses = {
    sm: 'w-1',
    md: 'w-1.5',
    lg: 'w-2',
    xl: 'w-2.5'
  };
  
  const variantClasses = {
    default: 'bg-blue-500',
    neon: 'bg-cyan-400',
    success: 'bg-green-400',
    warning: 'bg-yellow-400',
    danger: 'bg-red-500',
    info: 'bg-blue-400'
  };
  
  return [...baseClasses, sizeClasses[props.size], variantClasses[props.variant]];
});

// Orbit classes
const orbitClasses = computed(() => [
  'relative',
  currentSize.value.container,
  'flex',
  'items-center',
  'justify-center'
]);

const orbitCenterClasses = computed(() => {
  const baseClasses = [
    'absolute',
    'rounded-full',
    'animate-pulse'
  ];
  
  const sizeClasses = {
    sm: 'w-2 h-2',
    md: 'w-3 h-3',
    lg: 'w-4 h-4',
    xl: 'w-5 h-5'
  };
  
  const variantClasses = {
    default: 'bg-blue-500',
    neon: 'bg-cyan-400',
    success: 'bg-green-400',
    warning: 'bg-yellow-400',
    danger: 'bg-red-500',
    info: 'bg-blue-400'
  };
  
  return [...baseClasses, sizeClasses[props.size], variantClasses[props.variant]];
});

const orbitDotClasses = computed(() => {
  const baseClasses = [
    'absolute',
    'rounded-full',
    'animate-orbit'
  ];
  
  const sizeClasses = {
    sm: 'w-1 h-1',
    md: 'w-1.5 h-1.5',
    lg: 'w-2 h-2',
    xl: 'w-2.5 h-2.5'
  };
  
  const variantClasses = {
    default: 'bg-blue-400',
    neon: 'bg-cyan-300',
    success: 'bg-green-300',
    warning: 'bg-yellow-300',
    danger: 'bg-red-400',
    info: 'bg-blue-300'
  };
  
  return [...baseClasses, sizeClasses[props.size], variantClasses[props.variant]];
});

// Neon classes
const neonClasses = computed(() => [
  'relative',
  currentSize.value.container,
  'flex',
  'items-center',
  'justify-center'
]);

const neonRingClasses = computed(() => [
  'w-full',
  'h-full',
  'rounded-full',
  'border-2',
  'border-cyan-400',
  'animate-spin',
  'filter',
  'drop-shadow-lg'
]);

const neonGlowClasses = computed(() => [
  'absolute',
  'inset-0',
  'rounded-full',
  'bg-gradient-to-r',
  'from-cyan-400/20',
  'via-blue-500/20',
  'to-purple-600/20',
  'animate-pulse'
]);

const neonParticleClasses = computed(() => [
  'absolute',
  'w-1',
  'h-1',
  'bg-cyan-400',
  'rounded-full',
  'animate-float',
  'filter',
  'drop-shadow-sm'
]);

// Text classes
const textClasses = computed(() => [
  'text-center',
  currentSize.value.text,
  'font-medium',
  'space-y-1'
]);

// Progress classes
const progressClasses = computed(() => [
  'w-full',
  'max-w-xs'
]);

// Get orbit style
const getOrbitStyle = (index: number) => {
  const angle = (index * 120) + 90; // 120 degrees apart, starting at top
  const radius = 20; // Distance from center
  const x = 50 + Math.cos(angle * Math.PI / 180) * radius;
  const y = 50 + Math.sin(angle * Math.PI / 180) * radius;
  
  return {
    left: `${x}%`,
    top: `${y}%`,
    animationDelay: `${index * 0.5}s`,
    animationDuration: `${2 + (index * 0.2)}s`
  };
};

// Get neon particle style
const getNeonParticleStyle = (index: number) => {
  const angle = (index * 360) / props.particleCount;
  const radius = 30 + (index % 3) * 10; // Varying distances
  const x = 50 + Math.cos(angle * Math.PI / 180) * radius;
  const y = 50 + Math.sin(angle * Math.PI / 180) * radius;
  
  return {
    left: `${x}%`,
    top: `${y}%`,
    animationDelay: `${index * 0.1}s`,
    animationDuration: `${3 + (index * 0.1)}s`
  };
};
</script>

<style scoped>
@keyframes wave {
  0%, 40%, 100% {
    transform: scaleY(0.4);
  }
  20% {
    transform: scaleY(1);
  }
}

@keyframes orbit {
  0% {
    transform: rotate(0deg) translateX(20px) rotate(0deg);
  }
  100% {
    transform: rotate(360deg) translateX(20px) rotate(-360deg);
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

.animate-wave {
  animation: wave 1.2s ease-in-out infinite;
}

.animate-orbit {
  animation: orbit 2s linear infinite;
}

.animate-float {
  animation: float 2s ease-in-out infinite;
}

/* Neon glow effects */
.loading-neon .neon-ring {
  filter: drop-shadow(0 0 8px currentColor) drop-shadow(0 0 16px currentColor);
}

.loading-neon .neon-particle {
  filter: drop-shadow(0 0 4px currentColor);
}

/* Accessibility improvements */
.loading-container:focus-within {
  outline: 2px solid var(--neon-blue);
  outline-offset: 2px;
}

/* High contrast mode support */
@media (prefers-contrast: high) {
  .loading-dot,
  .pulse-circle,
  .wave-bar,
  .orbit-center,
  .orbit-dot {
    border: 1px solid currentColor;
  }
}

/* Reduced motion support */
@media (prefers-reduced-motion: reduce) {
  .animate-spin,
  .animate-bounce,
  .animate-pulse,
  .animate-ping,
  .animate-wave,
  .animate-orbit,
  .animate-float {
    animation: none;
  }
  
  .loading-dot {
    opacity: 0.6;
  }
  
  .wave-bar {
    transform: scaleY(0.6);
  }
}
</style>
