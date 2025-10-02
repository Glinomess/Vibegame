<template>
  <div 
    class="animated-icon"
    :class="containerClasses"
    @click="handleClick"
    @mouseenter="handleMouseEnter"
    @mouseleave="handleMouseLeave"
  >
    <IconSystem 
      :name="name"
      :size="size"
      :variant="variant"
      :color="color"
      :animated="false"
      :aria-label="ariaLabel"
      :class="iconClasses"
    />
    
    <!-- Particle effects -->
    <div 
      v-if="showParticles"
      class="particles"
      :style="{ '--particle-color': particleColor }"
    >
      <div 
        v-for="i in particleCount"
        :key="i"
        class="particle"
        :style="getParticleStyle(i)"
      ></div>
    </div>
    
    <!-- Glow effect -->
    <div 
      v-if="showGlow"
      class="glow-effect"
      :style="{ '--glow-color': glowColor }"
    ></div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import IconSystem from './IconSystem.vue';

interface Props {
  name: string;
  size?: number | string;
  variant?: 'default' | 'neon' | 'outline' | 'filled';
  color?: string;
  animation?: 'none' | 'bounce' | 'pulse' | 'rotate' | 'scale' | 'float' | 'wiggle';
  hoverAnimation?: 'none' | 'bounce' | 'pulse' | 'rotate' | 'scale' | 'float' | 'wiggle';
  showParticles?: boolean;
  showGlow?: boolean;
  interactive?: boolean;
  ariaLabel?: string;
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  size: 24,
  variant: 'neon',
  color: 'blue',
  animation: 'none',
  hoverAnimation: 'scale',
  showParticles: false,
  showGlow: false,
  interactive: false,
  class: ''
});

const emit = defineEmits<{
  click: [event: MouseEvent];
  hover: [isHovering: boolean];
}>();

const isHovered = ref(false);
const isAnimating = ref(false);

const containerClasses = computed(() => {
  const baseClasses = 'relative inline-flex items-center justify-center cursor-pointer';
  const animationClasses = {
    none: '',
    bounce: 'animate-bounce',
    pulse: 'animate-pulse',
    rotate: 'animate-spin',
    scale: 'animate-pulse',
    float: 'animate-bounce',
    wiggle: 'animate-pulse'
  };
  
  const hoverClasses = isHovered.value ? {
    none: '',
    bounce: 'animate-bounce',
    pulse: 'animate-pulse',
    rotate: 'animate-spin',
    scale: 'scale-110',
    float: 'animate-bounce',
    wiggle: 'animate-pulse'
  }[props.hoverAnimation] : '';
  
  return [
    baseClasses,
    animationClasses[props.animation],
    hoverClasses,
    props.interactive ? 'transition-all duration-300' : '',
    props.class
  ].filter(Boolean).join(' ');
});

const iconClasses = computed(() => {
  const baseClasses = 'transition-all duration-300';
  const hoverClasses = isHovered.value ? 'transform transition-transform duration-200' : '';
  
  return [
    baseClasses,
    hoverClasses
  ].filter(Boolean).join(' ');
});

const particleColor = computed(() => {
  const colorMap = {
    blue: '#00d4ff',
    purple: '#a855f7',
    green: '#10b981',
    red: '#ef4444',
    yellow: '#f59e0b'
  };
  return colorMap[props.color as keyof typeof colorMap] || props.color;
});

const glowColor = computed(() => particleColor.value);

const particleCount = computed(() => props.showParticles ? 6 : 0);

const getParticleStyle = (index: number) => {
  const angle = (index * 360) / particleCount.value;
  const delay = index * 0.1;
  
  return {
    '--particle-angle': `${angle}deg`,
    '--particle-delay': `${delay}s`,
    '--particle-index': index
  };
};

const handleClick = (event: MouseEvent) => {
  if (props.interactive) {
    isAnimating.value = true;
    setTimeout(() => {
      isAnimating.value = false;
    }, 300);
  }
  emit('click', event);
};

const handleMouseEnter = () => {
  isHovered.value = true;
  emit('hover', true);
};

const handleMouseLeave = () => {
  isHovered.value = false;
  emit('hover', false);
};

// Watch for animation changes
watch(() => props.animation, (newAnimation) => {
  if (newAnimation !== 'none') {
    isAnimating.value = true;
    setTimeout(() => {
      isAnimating.value = false;
    }, 1000);
  }
});
</script>

<style scoped>
.animated-icon {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.particles {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 1;
}

.particle {
  position: absolute;
  width: 4px;
  height: 4px;
  background: var(--particle-color);
  border-radius: 50%;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  animation: particle-float 1s ease-out var(--particle-delay, 0s) infinite;
}

.particle:nth-child(odd) {
  animation-direction: reverse;
}

.glow-effect {
  position: absolute;
  inset: -8px;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    var(--glow-color) 0%,
    transparent 70%
  );
  opacity: 0;
  animation: glow-pulse 2s ease-in-out infinite;
  z-index: -1;
}

@keyframes particle-float {
  0% {
    transform: translate(-50%, -50%) rotate(var(--particle-angle, 0deg)) translateX(0) scale(1);
    opacity: 1;
  }
  50% {
    transform: translate(-50%, -50%) rotate(var(--particle-angle, 0deg)) translateX(20px) scale(0.8);
    opacity: 0.8;
  }
  100% {
    transform: translate(-50%, -50%) rotate(var(--particle-angle, 0deg)) translateX(40px) scale(0);
    opacity: 0;
  }
}

@keyframes glow-pulse {
  0%, 100% {
    opacity: 0;
    transform: scale(0.8);
  }
  50% {
    opacity: 0.6;
    transform: scale(1.2);
  }
}

/* Hover effects */
.animated-icon:hover .particle {
  animation-duration: 0.5s;
}

.animated-icon:hover .glow-effect {
  opacity: 0.8;
  animation-duration: 1s;
}

/* Interactive states */
.animated-icon:active {
  transform: scale(0.95);
}

.animated-icon:focus {
  outline: 2px solid var(--glow-color, currentColor);
  outline-offset: 2px;
}

/* Custom animations */
@keyframes wiggle {
  0%, 100% { transform: rotate(0deg); }
  25% { transform: rotate(-5deg); }
  75% { transform: rotate(5deg); }
}

.animate-wiggle {
  animation: wiggle 0.5s ease-in-out;
}

/* Responsive sizing */
@media (max-width: 640px) {
  .animated-icon {
    transform: scale(0.9);
  }
}

/* Reduced motion support */
@media (prefers-reduced-motion: reduce) {
  .animated-icon,
  .particle,
  .glow-effect {
    animation: none !important;
  }
  
  .animated-icon:hover {
    transform: none !important;
  }
}
</style>
