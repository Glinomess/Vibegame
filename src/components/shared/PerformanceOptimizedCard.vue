<template>
  <div 
    ref="cardRef"
    class="performance-card"
    :class="[
      cardClass,
      {
        'card-appear-optimized': animate,
        'gpu-accelerated': gpuAccelerated,
        'performance-optimized': performanceOptimized,
        'hover-scale-optimized': hoverScale,
        'hover-lift-optimized': hoverLift
      }
    ]"
    :style="cardStyle"
    @mouseenter="onMouseEnter"
    @mouseleave="onMouseLeave"
  >
    <!-- Image slot with lazy loading -->
    <div v-if="$slots.image" class="card-image-container">
      <LazyImage
        v-if="imageSrc"
        :src="imageSrc"
        :alt="imageAlt"
        :lazy="lazyImage"
        :width="imageWidth"
        :height="imageHeight"
        :quality="imageQuality"
        :format="imageFormat"
        :blur-data-url="blurDataURL"
        container-class="card-image"
        :placeholder-text="imagePlaceholderText"
        :show-placeholder-text="showImagePlaceholderText"
        @load="onImageLoad"
        @error="onImageError"
      />
      <slot name="image" />
    </div>

    <!-- Content slot -->
    <div class="card-content" :class="contentClass">
      <slot />
    </div>

    <!-- Actions slot -->
    <div v-if="$slots.actions" class="card-actions" :class="actionsClass">
      <slot name="actions" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue';
import LazyImage from './LazyImage.vue';

interface Props {
  // Card appearance
  cardClass?: string;
  contentClass?: string;
  actionsClass?: string;
  cardStyle?: Record<string, any>;
  
  // Animation settings
  animate?: boolean;
  gpuAccelerated?: boolean;
  performanceOptimized?: boolean;
  hoverScale?: boolean;
  hoverLift?: boolean;
  
  // Image settings
  imageSrc?: string;
  imageAlt?: string;
  imageWidth?: number | string;
  imageHeight?: number | string;
  imageQuality?: number;
  imageFormat?: 'webp' | 'avif' | 'jpeg' | 'png';
  blurDataURL?: string;
  imagePlaceholderText?: string;
  showImagePlaceholderText?: boolean;
  lazyImage?: boolean;
  
  // Performance settings
  batchUpdates?: boolean;
  useRAF?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  cardClass: '',
  contentClass: '',
  actionsClass: '',
  cardStyle: () => ({}),
  animate: true,
  gpuAccelerated: true,
  performanceOptimized: true,
  hoverScale: true,
  hoverLift: false,
  imageAlt: '',
  imageWidth: '100%',
  imageHeight: '200px',
  imageQuality: 80,
  imageFormat: 'webp',
  imagePlaceholderText: 'Загрузка изображения...',
  showImagePlaceholderText: false,
  lazyImage: true,
  batchUpdates: true,
  useRAF: true
});

const emit = defineEmits<{
  mouseenter: [event: MouseEvent];
  mouseleave: [event: MouseEvent];
  imageLoad: [event: Event];
  imageError: [event: Event];
  animationStart: [animationName: string];
  animationEnd: [animationName: string];
}>();

// Reactive state
const cardRef = ref<HTMLElement>();
const isHovered = ref(false);
const isAnimating = ref(false);

// Computed properties
const cardStyles = computed(() => ({
  ...props.cardStyle,
  ...(props.batchUpdates && {
    contain: 'layout style paint',
    willChange: isHovered.value ? 'transform' : 'auto'
  })
}));

// Methods
const onMouseEnter = (event: MouseEvent) => {
  isHovered.value = true;
  emit('mouseenter', event);
  
  if (props.batchUpdates && (window as any).batchWrite) {
    (window as any).batchWrite(() => {
      if (cardRef.value) {
        cardRef.value.style.willChange = 'transform';
      }
    });
  }
};

const onMouseLeave = (event: MouseEvent) => {
  isHovered.value = false;
  emit('mouseleave', event);
  
  if (props.batchUpdates && (window as any).batchWrite) {
    (window as any).batchWrite(() => {
      if (cardRef.value) {
        cardRef.value.style.willChange = 'auto';
      }
    });
  }
};

const onImageLoad = (event: Event) => {
  emit('imageLoad', event);
};

const onImageError = (event: Event) => {
  emit('imageError', event);
};

const startAnimation = (animationName: string) => {
  isAnimating.value = true;
  emit('animationStart', animationName);
  
  if (cardRef.value) {
    cardRef.value.style.willChange = 'transform, opacity';
  }
};

const endAnimation = (animationName: string) => {
  isAnimating.value = false;
  emit('animationEnd', animationName);
  
  if (cardRef.value) {
    cardRef.value.style.willChange = 'auto';
  }
};

// Animation event listeners
const setupAnimationListeners = () => {
  if (!cardRef.value) return;
  
  const handleAnimationStart = (event: AnimationEvent) => {
    startAnimation(event.animationName);
  };
  
  const handleAnimationEnd = (event: AnimationEvent) => {
    endAnimation(event.animationName);
  };
  
  cardRef.value.addEventListener('animationstart', handleAnimationStart);
  cardRef.value.addEventListener('animationend', handleAnimationEnd);
  
  return () => {
    if (cardRef.value) {
      cardRef.value.removeEventListener('animationstart', handleAnimationStart);
      cardRef.value.removeEventListener('animationend', handleAnimationEnd);
    }
  };
};

// Lifecycle
onMounted(() => {
  if (props.animate) {
    nextTick(() => {
      setupAnimationListeners();
    });
  }
});

onUnmounted(() => {
  // Cleanup will be handled by the returned function from setupAnimationListeners
});

// Expose methods for parent components
defineExpose({
  startAnimation,
  endAnimation,
  isHovered: () => isHovered.value,
  isAnimating: () => isAnimating.value,
  cardElement: () => cardRef.value,
});
</script>

<style scoped>
.performance-card {
  position: relative;
  overflow: hidden;
  border-radius: 12px;
  background: var(--bg-secondary);
  border: 1px solid rgba(255, 255, 255, 0.1);
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  contain: layout style paint;
}

.performance-card.gpu-accelerated {
  transform: translate3d(0, 0, 0);
  backface-visibility: hidden;
  perspective: 1000px;
}

.performance-card.performance-optimized {
  will-change: auto;
  backface-visibility: hidden;
  transform: translateZ(0);
}

.performance-card.hover-scale-optimized:hover {
  transform: translate3d(0, 0, 0) scale(1.02);
}

.performance-card.hover-lift-optimized:hover {
  transform: translate3d(0, -4px, 0);
}

.card-image-container {
  position: relative;
  width: 100%;
  overflow: hidden;
  border-radius: 8px 8px 0 0;
}

.card-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.3s ease-in-out;
}

.performance-card:hover .card-image {
  transform: scale(1.05);
}

.card-content {
  padding: 1.5rem;
  position: relative;
  z-index: 1;
}

.card-actions {
  padding: 1rem 1.5rem;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  display: flex;
  gap: 0.75rem;
  align-items: center;
  justify-content: flex-end;
}

/* Animation optimizations */
.card-appear-optimized {
  animation: cardAppearOptimized 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
  opacity: 0;
  transform: translate3d(0, 30px, 0) scale(0.9);
  will-change: transform, opacity;
}

@keyframes cardAppearOptimized {
  from {
    opacity: 0;
    transform: translate3d(0, 30px, 0) scale(0.9);
  }
  to {
    opacity: 1;
    transform: translate3d(0, 0, 0) scale(1);
  }
}

/* Performance optimizations */
.performance-card {
  contain: layout style paint;
}

.performance-card * {
  backface-visibility: hidden;
}

/* Reduced motion support */
@media (prefers-reduced-motion: reduce) {
  .performance-card {
    transition: none;
  }
  
  .performance-card.hover-scale-optimized:hover {
    transform: none;
  }
  
  .performance-card.hover-lift-optimized:hover {
    transform: none;
  }
  
  .card-appear-optimized {
    animation: none;
    opacity: 1;
    transform: none;
  }
  
  .card-image {
    transition: none;
  }
  
  .performance-card:hover .card-image {
    transform: none;
  }
}

/* High contrast mode support */
@media (prefers-contrast: high) {
  .performance-card {
    border: 2px solid var(--border-high-contrast);
  }
  
  .card-actions {
    border-top: 2px solid var(--border-high-contrast);
  }
}
</style>
