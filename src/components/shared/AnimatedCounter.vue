<template>
  <span class="animated-counter">{{ displayValue }}{{ suffix }}</span>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue';

interface Props {
  target: number;
  duration?: number;
  suffix?: string;
  prefix?: string;
  easing?: 'linear' | 'easeOut' | 'easeInOut';
}

const props = withDefaults(defineProps<Props>(), {
  duration: 2000,
  suffix: '',
  prefix: '',
  easing: 'easeOut'
});

const displayValue = ref(0);
const isAnimating = ref(false);

// Easing functions
const easingFunctions = {
  linear: (t: number) => t,
  easeOut: (t: number) => 1 - Math.pow(1 - t, 3),
  easeInOut: (t: number) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2
};

function animateCounter() {
  if (isAnimating.value) return;
  
  isAnimating.value = true;
  const startTime = performance.now();
  const startValue = displayValue.value;
  const difference = props.target - startValue;
  
  function updateCounter(currentTime: number) {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / props.duration, 1);
    
    const easedProgress = easingFunctions[props.easing](progress);
    displayValue.value = Math.floor(startValue + (difference * easedProgress));
    
    if (progress < 1) {
      requestAnimationFrame(updateCounter);
    } else {
      displayValue.value = props.target;
      isAnimating.value = false;
    }
  }
  
  requestAnimationFrame(updateCounter);
}

// Start animation when component is mounted
onMounted(() => {
  // Small delay to ensure smooth animation start
  setTimeout(() => {
    animateCounter();
  }, 100);
});

// Watch for target changes
watch(() => props.target, () => {
  animateCounter();
});
</script>

<style scoped>
.animated-counter {
  @apply inline-block;
  font-variant-numeric: tabular-nums;
}
</style>
