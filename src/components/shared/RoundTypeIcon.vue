<template>
  <div class="round-type-icon" :class="iconClasses">
    <IconSystem 
      :name="iconName"
      :size="size"
      :variant="variant"
      :color="iconColor"
      :animated="animated"
      :aria-label="ariaLabel"
      :class="iconSystemClasses"
    />
    
    <!-- Animated background for neon variant -->
    <div 
      v-if="variant === 'neon'"
      class="neon-background"
      :style="{ '--neon-color': neonColor }"
    ></div>
    
    <!-- Pulse effect for active states -->
    <div 
      v-if="isActive"
      class="pulse-ring"
      :style="{ '--pulse-color': neonColor }"
    ></div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import IconSystem from './IconSystem.vue';

interface Props {
  roundType: 'BLITZ' | 'FACT_MYTH' | 'TIMELINE' | 'MELODY' | 'ODD_ONE_OUT' | 'COMMON_LINK' | 'GEOMAP' | 'FINAL' | 'SCENE';
  size?: number | string;
  variant?: 'default' | 'neon' | 'outline' | 'filled';
  animated?: boolean;
  isActive?: boolean;
  isCompleted?: boolean;
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  size: 32,
  variant: 'neon',
  animated: true,
  isActive: false,
  isCompleted: false,
  class: ''
});

const roundTypeMap = {
  BLITZ: 'round-blitz',
  FACT_MYTH: 'round-fact-myth',
  TIMELINE: 'round-timeline',
  MELODY: 'round-melody',
  ODD_ONE_OUT: 'round-odd-one-out',
  COMMON_LINK: 'round-common-link',
  GEOMAP: 'round-geomap',
  FINAL: 'round-final',
  SCENE: 'round-scene'
};

const iconName = computed(() => roundTypeMap[props.roundType]);

const iconColor = computed(() => {
  if (props.isCompleted) return 'green';
  if (props.isActive) return 'blue';
  return 'purple';
});

const neonColor = computed(() => {
  switch (iconColor.value) {
    case 'green': return '#10b981';
    case 'blue': return '#00d4ff';
    case 'purple': return '#a855f7';
    default: return '#a855f7';
  }
});

const iconClasses = computed(() => {
  const baseClasses = 'relative inline-flex items-center justify-center';
  const stateClasses = {
    active: 'scale-110',
    completed: 'opacity-80',
    default: ''
  };
  
  let stateClass = 'default';
  if (props.isActive) stateClass = 'active';
  else if (props.isCompleted) stateClass = 'completed';
  
  return [
    baseClasses,
    stateClasses[stateClass],
    props.class
  ].filter(Boolean).join(' ');
});

const iconSystemClasses = computed(() => {
  const baseClasses = 'transition-all duration-300';
  const animationClasses = props.animated ? 'animate-pulse' : '';
  const hoverClasses = 'group-hover:scale-110 group-hover:rotate-3';
  
  return [
    baseClasses,
    animationClasses,
    hoverClasses
  ].filter(Boolean).join(' ');
});

const ariaLabel = computed(() => {
  const typeNames = {
    BLITZ: 'Блиц раунд',
    FACT_MYTH: 'Факт или миф',
    TIMELINE: 'Временная линия',
    MELODY: 'Мелодия',
    ODD_ONE_OUT: 'Лишний элемент',
    COMMON_LINK: 'Общая связь',
    GEOMAP: 'Географическая карта',
    FINAL: 'Финальный раунд',
    SCENE: 'Сцена'
  };
  
  return typeNames[props.roundType] || props.roundType;
});
</script>

<style scoped>
.round-type-icon {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.neon-background {
  position: absolute;
  inset: -4px;
  border-radius: 50%;
  background: conic-gradient(
    from 0deg,
    var(--neon-color, #a855f7),
    transparent,
    var(--neon-color, #a855f7),
    transparent,
    var(--neon-color, #a855f7)
  );
  opacity: 0.3;
  animation: neon-rotate 3s linear infinite;
  z-index: -1;
}

.pulse-ring {
  position: absolute;
  inset: -8px;
  border: 2px solid var(--pulse-color, #00d4ff);
  border-radius: 50%;
  opacity: 0;
  animation: pulse-expand 2s ease-out infinite;
  z-index: -1;
}

@keyframes neon-rotate {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

@keyframes pulse-expand {
  0% {
    transform: scale(0.8);
    opacity: 1;
  }
  100% {
    transform: scale(1.4);
    opacity: 0;
  }
}

/* Hover effects */
.round-type-icon:hover .neon-background {
  opacity: 0.6;
  animation-duration: 1s;
}

.round-type-icon:hover .pulse-ring {
  animation-duration: 1s;
}

/* Active state styling */
.round-type-icon.active {
  transform: scale(1.1);
}

.round-type-icon.active .neon-background {
  opacity: 0.8;
  animation-duration: 0.5s;
}

/* Completed state styling */
.round-type-icon.completed {
  filter: grayscale(0.3);
}

.round-type-icon.completed .neon-background {
  opacity: 0.2;
}
</style>
