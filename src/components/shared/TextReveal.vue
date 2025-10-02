<template>
  <div class="text-reveal" :class="containerClass">
    <span 
      v-for="(char, index) in characters" 
      :key="index"
      :style="{ animationDelay: `${index * delay}ms` }"
      class="text-reveal-char"
    >
      {{ char }}
    </span>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted } from 'vue';

interface Props {
  text: string;
  delay?: number;
  duration?: number;
  animation?: 'reveal' | 'fade' | 'slide' | 'bounce' | 'typewriter';
  color?: 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  trigger?: 'immediate' | 'onScroll' | 'onHover';
}

const props = withDefaults(defineProps<Props>(), {
  delay: 50,
  duration: 600,
  animation: 'reveal',
  color: 'primary',
  size: 'md',
  trigger: 'immediate'
});

const isVisible = ref(false);
const isHovered = ref(false);

const characters = computed(() => {
  return props.text.split('');
});

const containerClass = computed(() => {
  const classes = ['text-reveal'];
  
  // Animation type
  classes.push(`text-reveal-${props.animation}`);
  
  // Color classes
  const colorClasses = {
    primary: 'text-neon-blue',
    secondary: 'text-neon-purple',
    success: 'text-game-success',
    warning: 'text-game-warning',
    error: 'text-game-error',
    info: 'text-game-info'
  };
  classes.push(colorClasses[props.color]);
  
  // Size classes
  const sizeClasses = {
    sm: 'text-sm',
    md: 'text-base',
    lg: 'text-lg',
    xl: 'text-xl'
  };
  classes.push(sizeClasses[props.size]);
  
  return classes;
});

const startAnimation = () => {
  isVisible.value = true;
};

const onScroll = () => {
  if (props.trigger === 'onScroll' && !isVisible.value) {
    const rect = document.querySelector('.text-reveal')?.getBoundingClientRect();
    if (rect && rect.top < window.innerHeight && rect.bottom > 0) {
      startAnimation();
    }
  }
};

const onMouseEnter = () => {
  if (props.trigger === 'onHover' && !isVisible.value) {
    isHovered.value = true;
    startAnimation();
  }
};

onMounted(() => {
  if (props.trigger === 'immediate') {
    startAnimation();
  } else if (props.trigger === 'onScroll') {
    window.addEventListener('scroll', onScroll);
    onScroll(); // Check initial position
  }
});

onUnmounted(() => {
  if (props.trigger === 'onScroll') {
    window.removeEventListener('scroll', onScroll);
  }
});
</script>

<style scoped>
.text-reveal {
  display: inline-block;
  overflow: hidden;
}

.text-reveal-char {
  display: inline-block;
  opacity: 0;
  transform: translateY(100%);
  animation: textReveal 0.6s ease-out forwards;
}

/* Reveal animation */
.text-reveal-reveal .text-reveal-char {
  animation: textReveal 0.6s ease-out forwards;
}

@keyframes textReveal {
  0% {
    opacity: 0;
    transform: translateY(100%);
  }
  100% {
    opacity: 1;
    transform: translateY(0);
  }
}

/* Fade animation */
.text-reveal-fade .text-reveal-char {
  animation: textFade 0.6s ease-out forwards;
}

@keyframes textFade {
  0% {
    opacity: 0;
  }
  100% {
    opacity: 1;
  }
}

/* Slide animation */
.text-reveal-slide .text-reveal-char {
  animation: textSlide 0.6s ease-out forwards;
}

@keyframes textSlide {
  0% {
    opacity: 0;
    transform: translateX(-20px);
  }
  100% {
    opacity: 1;
    transform: translateX(0);
  }
}

/* Bounce animation */
.text-reveal-bounce .text-reveal-char {
  animation: textBounce 0.6s cubic-bezier(0.68, -0.55, 0.265, 1.55) forwards;
}

@keyframes textBounce {
  0% {
    opacity: 0;
    transform: translateY(100%) scale(0.3);
  }
  50% {
    opacity: 1;
    transform: translateY(-10px) scale(1.1);
  }
  100% {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

/* Typewriter animation */
.text-reveal-typewriter .text-reveal-char {
  animation: textTypewriter 0.6s ease-out forwards;
}

@keyframes textTypewriter {
  0% {
    opacity: 0;
    transform: scaleX(0);
    transform-origin: left;
  }
  100% {
    opacity: 1;
    transform: scaleX(1);
  }
}

/* Hover trigger */
.text-reveal:hover .text-reveal-char {
  animation-play-state: running;
}

/* Pause animation when not visible */
.text-reveal-char {
  animation-play-state: paused;
}

.text-reveal.visible .text-reveal-char {
  animation-play-state: running;
}
</style>
