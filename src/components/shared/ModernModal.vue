<template>
  <Teleport to="body">
    <Transition
      :name="transitionName"
      appear
    >
      <div
        v-if="isOpen"
        class="modern-modal-overlay"
        @click="handleOverlayClick"
      >
        <!-- Анимированный фон -->
        <div class="absolute inset-0 bg-dark-gradient opacity-90"></div>
        
        <!-- Анимированные частицы -->
        <div class="absolute inset-0 overflow-hidden">
          <div 
            v-for="i in 6" 
            :key="i"
            class="absolute w-2 h-2 bg-neon-blue rounded-full animate-ping opacity-30"
            :style="{
              top: `${Math.random() * 100}%`,
              left: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 2}s`
            }"
          ></div>
        </div>
        
        <!-- Контейнер модального окна -->
        <div
          class="modern-modal-container"
          :class="containerClasses"
          @click.stop
        >
          <!-- Glassmorphism фон -->
          <div class="absolute inset-0 glassmorphism-bg rounded-2xl"></div>
          
          <!-- Неоновый градиентный акцент -->
          <div class="absolute inset-0 bg-gradient-to-r from-neon-blue/10 via-neon-purple/10 to-neon-pink/10 rounded-2xl"></div>
          
          <!-- Анимированная рамка -->
          <div class="absolute inset-0 rounded-2xl border border-neon-blue/30 animate-pulse"></div>
          
          <div class="relative z-10">
            <!-- Заголовок -->
            <div v-if="title || $slots.header" class="modern-modal-header">
              <slot name="header">
                <h2 class="text-2xl font-game font-bold text-white neon-text">
                  {{ title }}
                </h2>
              </slot>
              
              <!-- Кнопка закрытия -->
              <button
                v-if="showCloseButton"
                @click="closeModal"
                class="modern-modal-close"
                :aria-label="closeAriaLabel"
              >
                <IconSystem 
                  name="ui-close"
                  size="24"
                  variant="outline"
                  class="text-white/60 hover:text-white transition-colors duration-200"
                />
              </button>
            </div>
            
            <!-- Контент -->
            <div class="modern-modal-content">
              <slot />
            </div>
            
            <!-- Футер -->
            <div v-if="$slots.footer" class="modern-modal-footer">
              <slot name="footer" />
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, watch, nextTick } from 'vue';
import IconSystem from './IconSystem.vue';

interface Props {
  isOpen: boolean;
  title?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  variant?: 'default' | 'neon' | 'glass' | 'minimal';
  showCloseButton?: boolean;
  closeOnOverlay?: boolean;
  closeOnEscape?: boolean;
  closeAriaLabel?: string;
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  size: 'md',
  variant: 'neon',
  showCloseButton: true,
  closeOnOverlay: true,
  closeOnEscape: true,
  closeAriaLabel: 'Закрыть модальное окно'
});

const emit = defineEmits<{
  'update:isOpen': [value: boolean];
  'close': [];
  'open': [];
}>();

const transitionName = computed(() => {
  return props.variant === 'glass' ? 'modal-glass' : 'modal-fade';
});

const containerClasses = computed(() => {
  const classes = ['modern-modal-container'];
  
  // Размеры
  switch (props.size) {
    case 'sm':
      classes.push('max-w-md');
      break;
    case 'lg':
      classes.push('max-w-4xl');
      break;
    case 'xl':
      classes.push('max-w-6xl');
      break;
    case 'full':
      classes.push('max-w-full h-full');
      break;
    default:
      classes.push('max-w-2xl');
  }
  
  // Варианты
  switch (props.variant) {
    case 'glass':
      classes.push('glassmorphism-modal');
      break;
    case 'minimal':
      classes.push('minimal-modal');
      break;
    default:
      classes.push('neon-modal');
  }
  
  if (props.class) {
    classes.push(props.class);
  }
  
  return classes;
});

const closeModal = () => {
  emit('update:isOpen', false);
  emit('close');
};

const handleOverlayClick = () => {
  if (props.closeOnOverlay) {
    closeModal();
  }
};

const handleEscapeKey = (event: KeyboardEvent) => {
  if (event.key === 'Escape' && props.closeOnEscape && props.isOpen) {
    closeModal();
  }
};

// Обработка клавиши Escape
watch(() => props.isOpen, (isOpen) => {
  if (isOpen) {
    document.addEventListener('keydown', handleEscapeKey);
    document.body.style.overflow = 'hidden';
    emit('open');
  } else {
    document.removeEventListener('keydown', handleEscapeKey);
    document.body.style.overflow = '';
  }
});

// Очистка при размонтировании
import { onUnmounted } from 'vue';
onUnmounted(() => {
  document.removeEventListener('keydown', handleEscapeKey);
  document.body.style.overflow = '';
});
</script>

<style scoped>
.modern-modal-overlay {
  @apply fixed inset-0 z-50 flex items-center justify-center p-4;
}

.modern-modal-container {
  @apply relative w-full max-h-[90vh] overflow-hidden;
  @apply bg-dark-800/90 backdrop-blur-lg border border-white/10;
  @apply shadow-2xl;
}

.modern-modal-header {
  @apply flex items-center justify-between p-6 pb-4;
  @apply border-b border-white/10;
}

.modern-modal-close {
  @apply p-2 rounded-lg hover:bg-white/10 transition-colors duration-200;
  @apply focus:outline-none focus:ring-2 focus:ring-neon-blue/50;
}

.modern-modal-content {
  @apply p-6 overflow-y-auto max-h-[60vh];
}

.modern-modal-footer {
  @apply p-6 pt-4 border-t border-white/10;
  @apply flex items-center justify-end space-x-3;
}

/* Анимации */
.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.modal-fade-enter-from {
  opacity: 0;
  transform: scale(0.9) translateY(-20px);
}

.modal-fade-leave-to {
  opacity: 0;
  transform: scale(0.9) translateY(-20px);
}

.modal-glass-enter-active,
.modal-glass-leave-active {
  transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
}

.modal-glass-enter-from {
  opacity: 0;
  transform: scale(0.95) translateY(-30px);
  backdrop-filter: blur(0px);
}

.modal-glass-leave-to {
  opacity: 0;
  transform: scale(0.95) translateY(-30px);
  backdrop-filter: blur(0px);
}

/* Варианты модальных окон */
.neon-modal {
  @apply border-neon-blue/30;
  box-shadow: 
    0 25px 50px -12px rgba(0, 0, 0, 0.5),
    0 0 0 1px rgba(0, 245, 255, 0.1),
    inset 0 1px 0 rgba(255, 255, 255, 0.1);
}

.glassmorphism-modal {
  @apply border-white/20;
  backdrop-filter: blur(20px);
  box-shadow: 
    0 25px 50px -12px rgba(0, 0, 0, 0.3),
    inset 0 1px 0 rgba(255, 255, 255, 0.2);
}

.minimal-modal {
  @apply border-transparent bg-dark-900/95;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.7);
}

/* Адаптивность */
@media (max-width: 640px) {
  .modern-modal-container {
    @apply max-h-[95vh] mx-2;
  }
  
  .modern-modal-header,
  .modern-modal-content,
  .modern-modal-footer {
    @apply p-4;
  }
}
</style>

