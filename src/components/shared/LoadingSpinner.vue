<template>
  <div class="loading-container" :class="containerClass">
    <!-- Dots Loading -->
    <div v-if="type === 'dots'" class="loading-dots" :class="sizeClass">
      <div class="loading-dot"></div>
      <div class="loading-dot"></div>
      <div class="loading-dot"></div>
    </div>

    <!-- Spinner Loading -->
    <div v-else-if="type === 'spinner'" class="loading-spinner-modern" :class="sizeClass"></div>

    <!-- Pulse Loading -->
    <div v-else-if="type === 'pulse'" class="loading-pulse" :class="sizeClass">
      <div class="w-full h-full bg-current rounded-full"></div>
    </div>

    <!-- Wave Loading -->
    <div v-else-if="type === 'wave'" class="loading-wave" :class="sizeClass">
      <div class="loading-wave-bar"></div>
      <div class="loading-wave-bar"></div>
      <div class="loading-wave-bar"></div>
      <div class="loading-wave-bar"></div>
      <div class="loading-wave-bar"></div>
    </div>

    <!-- Bounce Loading -->
    <div v-else-if="type === 'bounce'" class="loading-bounce" :class="sizeClass">
      <div class="bounce-dot"></div>
      <div class="bounce-dot"></div>
      <div class="bounce-dot"></div>
    </div>

    <!-- Ring Loading -->
    <div v-else-if="type === 'ring'" class="loading-ring" :class="sizeClass">
      <div class="ring-segment"></div>
      <div class="ring-segment"></div>
      <div class="ring-segment"></div>
      <div class="ring-segment"></div>
    </div>

    <!-- Text Loading -->
    <div v-if="text" class="loading-text" :class="textClass">
      {{ text }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

interface Props {
  type?: 'dots' | 'spinner' | 'pulse' | 'wave' | 'bounce' | 'ring';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  color?: 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info';
  text?: string;
  centered?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  type: 'dots',
  size: 'md',
  color: 'primary',
  centered: true
});

const containerClass = computed(() => ({
  'flex flex-col items-center justify-center gap-3': props.centered,
  'text-neon-blue': props.color === 'primary',
  'text-neon-purple': props.color === 'secondary',
  'text-game-success': props.color === 'success',
  'text-game-warning': props.color === 'warning',
  'text-game-error': props.color === 'error',
  'text-game-info': props.color === 'info',
}));

const sizeClass = computed(() => {
  const sizes = {
    sm: 'scale-75',
    md: 'scale-100',
    lg: 'scale-125',
    xl: 'scale-150'
  };
  return sizes[props.size];
});

const textClass = computed(() => {
  const sizes = {
    sm: 'text-sm',
    md: 'text-base',
    lg: 'text-lg',
    xl: 'text-xl'
  };
  return sizes[props.size];
});
</script>

<style scoped>
.loading-bounce {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.bounce-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: currentColor;
  animation: bounceDot 1.4s ease-in-out infinite both;
}

.bounce-dot:nth-child(1) { animation-delay: -0.32s; }
.bounce-dot:nth-child(2) { animation-delay: -0.16s; }
.bounce-dot:nth-child(3) { animation-delay: 0s; }

@keyframes bounceDot {
  0%, 80%, 100% {
    transform: scale(0);
  }
  40% {
    transform: scale(1);
  }
}

.loading-ring {
  position: relative;
  width: 40px;
  height: 40px;
}

.ring-segment {
  position: absolute;
  width: 100%;
  height: 100%;
  border: 3px solid transparent;
  border-top: 3px solid currentColor;
  border-radius: 50%;
  animation: ringRotate 1.2s cubic-bezier(0.5, 0, 0.5, 1) infinite;
}

.ring-segment:nth-child(1) { animation-delay: -0.45s; }
.ring-segment:nth-child(2) { animation-delay: -0.3s; }
.ring-segment:nth-child(3) { animation-delay: -0.15s; }
.ring-segment:nth-child(4) { animation-delay: 0s; }

@keyframes ringRotate {
  0% {
    transform: rotate(0deg);
  }
  100% {
    transform: rotate(360deg);
  }
}

.loading-text {
  font-weight: 500;
  opacity: 0.8;
  animation: textPulse 2s ease-in-out infinite;
}

@keyframes textPulse {
  0%, 100% {
    opacity: 0.6;
  }
  50% {
    opacity: 1;
  }
}
</style>
