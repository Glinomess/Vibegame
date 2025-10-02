<template>
  <div 
    ref="containerRef" 
    class="lazy-image-container"
    :class="containerClass"
    :style="containerStyle"
  >
    <!-- Placeholder while loading -->
    <div 
      v-if="!isLoaded && !hasError"
      class="lazy-image-placeholder"
      :class="placeholderClass"
      :style="placeholderStyle"
    >
      <div class="lazy-image-skeleton" :class="skeletonClass">
        <div class="skeleton-shimmer"></div>
      </div>
      <div v-if="showPlaceholderText" class="placeholder-text">
        {{ placeholderText }}
      </div>
    </div>

    <!-- Error state -->
    <div 
      v-if="hasError"
      class="lazy-image-error"
      :class="errorClass"
      :style="errorStyle"
    >
      <div class="error-icon">
        <svg viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
        </svg>
      </div>
      <div v-if="showErrorText" class="error-text">
        {{ errorText }}
      </div>
    </div>

    <!-- Actual image -->
    <img
      v-if="isLoaded && !hasError"
      :src="actualSrc"
      :alt="alt"
      :class="imageClass"
      :style="imageStyle"
      @load="onImageLoad"
      @error="onImageError"
      :loading="lazy ? 'lazy' : 'eager'"
      :decoding="decoding"
      :fetchpriority="priority"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue';

interface Props {
  src: string;
  alt: string;
  lazy?: boolean;
  threshold?: number;
  rootMargin?: string;
  placeholder?: string;
  placeholderText?: string;
  errorText?: string;
  showPlaceholderText?: boolean;
  showErrorText?: boolean;
  containerClass?: string;
  imageClass?: string;
  placeholderClass?: string;
  errorClass?: string;
  skeletonClass?: string;
  containerStyle?: Record<string, any>;
  imageStyle?: Record<string, any>;
  placeholderStyle?: Record<string, any>;
  errorStyle?: Record<string, any>;
  width?: number | string;
  height?: number | string;
  aspectRatio?: string;
  decoding?: 'sync' | 'async' | 'auto';
  priority?: 'high' | 'low' | 'auto';
  blurDataURL?: string;
  quality?: number;
  format?: 'webp' | 'avif' | 'jpeg' | 'png';
}

const props = withDefaults(defineProps<Props>(), {
  lazy: true,
  threshold: 0.1,
  rootMargin: '50px',
  placeholderText: 'Загрузка...',
  errorText: 'Ошибка загрузки',
  showPlaceholderText: false,
  showErrorText: true,
  containerClass: '',
  imageClass: '',
  placeholderClass: '',
  errorClass: '',
  skeletonClass: '',
  containerStyle: () => ({}),
  imageStyle: () => ({}),
  placeholderStyle: () => ({}),
  errorStyle: () => ({}),
  decoding: 'async',
  priority: 'auto',
  quality: 80,
  format: 'webp'
});

const emit = defineEmits<{
  load: [event: Event];
  error: [event: Event];
  intersection: [isIntersecting: boolean];
}>();

// Reactive state
const containerRef = ref<HTMLElement>();
const isLoaded = ref(false);
const hasError = ref(false);
const isIntersecting = ref(false);
const observer = ref<IntersectionObserver | null>(null);

// Computed properties
const actualSrc = computed(() => {
  if (!props.src) return '';
  
  // Add performance optimizations to the URL
  const url = new URL(props.src, window.location.origin);
  
  // Add format parameter if supported
  if (props.format && props.format !== 'jpeg') {
    url.searchParams.set('format', props.format);
  }
  
  // Add quality parameter
  if (props.quality && props.quality !== 80) {
    url.searchParams.set('quality', props.quality.toString());
  }
  
  // Add width/height for responsive images
  if (props.width) {
    url.searchParams.set('w', props.width.toString());
  }
  if (props.height) {
    url.searchParams.set('h', props.height.toString());
  }
  
  return url.toString();
});

const containerStyles = computed(() => ({
  ...props.containerStyle,
  ...(props.width && { width: typeof props.width === 'number' ? `${props.width}px` : props.width }),
  ...(props.height && { height: typeof props.height === 'number' ? `${props.height}px` : props.height }),
  ...(props.aspectRatio && { aspectRatio: props.aspectRatio }),
}));

// Methods
const setupIntersectionObserver = () => {
  if (!props.lazy || !containerRef.value) return;

  observer.value = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const isVisible = entry.isIntersecting;
        isIntersecting.value = isVisible;
        emit('intersection', isVisible);
        
        if (isVisible && !isLoaded.value && !hasError.value) {
          // Start loading the image
          nextTick(() => {
            isLoaded.value = true;
          });
        }
      });
    },
    {
      threshold: props.threshold,
      rootMargin: props.rootMargin,
    }
  );

  observer.value.observe(containerRef.value);
};

const onImageLoad = (event: Event) => {
  hasError.value = false;
  emit('load', event);
};

const onImageError = (event: Event) => {
  hasError.value = true;
  isLoaded.value = false;
  emit('error', event);
};

const cleanup = () => {
  if (observer.value) {
    observer.value.disconnect();
    observer.value = null;
  }
};

// Lifecycle
onMounted(() => {
  if (!props.lazy) {
    // Load immediately if not lazy
    isLoaded.value = true;
  } else {
    setupIntersectionObserver();
  }
});

onUnmounted(() => {
  cleanup();
});

// Watch for src changes
watch(() => props.src, () => {
  if (!props.lazy) {
    isLoaded.value = true;
    hasError.value = false;
  } else {
    isLoaded.value = false;
    hasError.value = false;
  }
});

// Expose methods for parent components
defineExpose({
  load: () => { isLoaded.value = true; },
  reset: () => { 
    isLoaded.value = false; 
    hasError.value = false; 
  },
  isLoaded: () => isLoaded.value,
  hasError: () => hasError.value,
  isIntersecting: () => isIntersecting.value,
});
</script>

<style scoped>
.lazy-image-container {
  position: relative;
  overflow: hidden;
  display: inline-block;
}

.lazy-image-placeholder {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: #f3f4f6;
  color: #6b7280;
}

.lazy-image-skeleton {
  position: relative;
  width: 100%;
  height: 100%;
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: skeleton-loading 1.5s infinite;
}

.skeleton-shimmer {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: linear-gradient(
    90deg,
    transparent 0%,
    rgba(255, 255, 255, 0.4) 50%,
    transparent 100%
  );
  animation: shimmer 1.5s infinite;
}

.lazy-image-error {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background-color: #fef2f2;
  color: #dc2626;
}

.error-icon {
  width: 24px;
  height: 24px;
  margin-bottom: 8px;
}

.error-text,
.placeholder-text {
  font-size: 12px;
  text-align: center;
  padding: 0 8px;
}

.lazy-image-container img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: opacity 0.3s ease-in-out;
}

/* Animations */
@keyframes skeleton-loading {
  0% {
    background-position: -200% 0;
  }
  100% {
    background-position: 200% 0;
  }
}

@keyframes shimmer {
  0% {
    transform: translateX(-100%);
  }
  100% {
    transform: translateX(100%);
  }
}

/* Performance optimizations */
.lazy-image-container {
  will-change: transform;
  contain: layout style paint;
}

.lazy-image-container img {
  will-change: opacity;
  backface-visibility: hidden;
  transform: translateZ(0);
}

/* Reduced motion support */
@media (prefers-reduced-motion: reduce) {
  .lazy-image-skeleton {
    animation: none;
  }
  
  .skeleton-shimmer {
    animation: none;
  }
  
  .lazy-image-container img {
    transition: none;
  }
}
</style>
