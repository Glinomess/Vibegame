<template>
  <div 
    class="animated-card"
    :class="cardClasses"
    @mouseenter="onMouseEnter"
    @mouseleave="onMouseLeave"
    @click="onClick"
  >
    <slot />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';

interface Props {
  animation?: 'appear' | 'stagger' | 'fade' | 'slide' | 'scale' | 'none';
  delay?: number;
  hover?: 'scale' | 'lift' | 'glow' | 'rotate' | 'tilt' | 'combo' | 'none';
  pulse?: 'active' | 'success' | 'warning' | 'error' | 'none';
  ripple?: boolean;
  morph?: boolean;
  particle?: boolean;
  disabled?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  animation: 'appear',
  delay: 0,
  hover: 'scale',
  pulse: 'none',
  ripple: false,
  morph: false,
  particle: false,
  disabled: false
});

const emit = defineEmits<{
  click: [event: MouseEvent];
  mouseEnter: [event: MouseEvent];
  mouseLeave: [event: MouseEvent];
}>();

const isHovered = ref(false);

const cardClasses = computed(() => {
  const classes = ['game-card'];
  
  // Animation classes
  if (props.animation !== 'none') {
    classes.push(`card-${props.animation}`);
    if (props.delay > 0) {
      classes.push(`card-${props.animation}-delay-${Math.min(props.delay, 6)}`);
    }
  }
  
  // Hover classes
  if (props.hover !== 'none' && !props.disabled) {
    classes.push(`hover-${props.hover}`);
  }
  
  // Pulse classes
  if (props.pulse !== 'none') {
    classes.push(`pulse-${props.pulse}`);
  }
  
  // Effect classes
  if (props.ripple && !props.disabled) {
    classes.push('ripple-effect');
  }
  
  if (props.morph && !props.disabled) {
    classes.push('morph-button');
  }
  
  if (props.particle) {
    classes.push('particle-effect');
  }
  
  // Disabled state
  if (props.disabled) {
    classes.push('opacity-50', 'cursor-not-allowed');
  }
  
  return classes;
});

const onMouseEnter = (event: MouseEvent) => {
  if (!props.disabled) {
    isHovered.value = true;
    emit('mouseEnter', event);
  }
};

const onMouseLeave = (event: MouseEvent) => {
  if (!props.disabled) {
    isHovered.value = false;
    emit('mouseLeave', event);
  }
};

const onClick = (event: MouseEvent) => {
  if (!props.disabled) {
    emit('click', event);
  }
};
</script>

<style scoped>
.animated-card {
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  transform-style: preserve-3d;
}

.animated-card:hover {
  transform-style: preserve-3d;
}

/* Custom animation delays */
.card-appear-delay-1 { animation-delay: 0.1s; }
.card-appear-delay-2 { animation-delay: 0.2s; }
.card-appear-delay-3 { animation-delay: 0.3s; }
.card-appear-delay-4 { animation-delay: 0.4s; }
.card-appear-delay-5 { animation-delay: 0.5s; }
.card-appear-delay-6 { animation-delay: 0.6s; }

.card-stagger-delay-1 { animation-delay: 0.1s; }
.card-stagger-delay-2 { animation-delay: 0.2s; }
.card-stagger-delay-3 { animation-delay: 0.3s; }
.card-stagger-delay-4 { animation-delay: 0.4s; }
.card-stagger-delay-5 { animation-delay: 0.5s; }
.card-stagger-delay-6 { animation-delay: 0.6s; }

/* Fade animation */
.card-fade {
  animation: cardFade 0.6s ease-out forwards;
  opacity: 0;
}

@keyframes cardFade {
  0% {
    opacity: 0;
  }
  100% {
    opacity: 1;
  }
}

/* Slide animation */
.card-slide {
  animation: cardSlide 0.6s ease-out forwards;
  opacity: 0;
  transform: translateX(-30px);
}

@keyframes cardSlide {
  0% {
    opacity: 0;
    transform: translateX(-30px);
  }
  100% {
    opacity: 1;
    transform: translateX(0);
  }
}

/* Scale animation */
.card-scale {
  animation: cardScale 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
  opacity: 0;
  transform: scale(0.8);
}

@keyframes cardScale {
  0% {
    opacity: 0;
    transform: scale(0.8);
  }
  100% {
    opacity: 1;
    transform: scale(1);
  }
}
</style>
