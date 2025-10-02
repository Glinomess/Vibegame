<template>
  <button
    :type="type"
    :disabled="disabled"
    :class="buttonClasses"
    @click="handleClick"
  >
    <div class="relative z-10 flex items-center justify-center space-x-2">
      <!-- Иконка слева -->
      <IconSystem 
        v-if="iconLeft" 
        :name="iconLeft"
        size="20"
        variant="outline"
        :animated="!disabled"
        class="transition-transform duration-200 group-hover:scale-110"
      />
      
      <!-- Слот для контента -->
      <slot />
      
      <!-- Иконка справа -->
      <IconSystem 
        v-if="iconRight" 
        :name="iconRight"
        size="20"
        variant="outline"
        :animated="!disabled"
        class="transition-transform duration-200 group-hover:scale-110"
      />
    </div>
    
    <!-- Эффект при наведении -->
    <div 
      v-if="variant === 'neon'"
      class="absolute inset-0 bg-gradient-to-r from-neon-blue/20 to-neon-purple/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
    ></div>
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import IconSystem from './IconSystem.vue';

interface Props {
  variant?: 'neon' | 'secondary' | 'success' | 'error' | 'warning' | 'info';
  size?: 'sm' | 'md' | 'lg';
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  iconLeft?: string;
  iconRight?: string;
  fullWidth?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'neon',
  size: 'md',
  type: 'button',
  disabled: false,
  fullWidth: false
});

const emit = defineEmits<{
  click: [event: MouseEvent];
}>();

const handleClick = (event: MouseEvent) => {
  if (!props.disabled) {
    emit('click', event);
  }
};

const buttonClasses = computed(() => {
  const baseClasses = 'relative overflow-hidden font-semibold transition-all duration-300 group';
  
  // Размеры
  const sizeClasses = {
    sm: 'px-4 py-2 text-sm rounded-lg',
    md: 'px-6 py-3 text-base rounded-xl',
    lg: 'px-8 py-4 text-lg rounded-2xl'
  };
  
  // Варианты
  const variantClasses = {
    neon: 'neon-button text-white',
    secondary: 'border border-neon-blue text-neon-blue hover:bg-neon-blue/10',
    success: 'bg-game-success text-dark-900 hover:bg-game-success/80',
    error: 'bg-game-error text-white hover:bg-game-error/80',
    warning: 'bg-game-warning text-dark-900 hover:bg-game-warning/80',
    info: 'bg-game-info text-white hover:bg-game-info/80'
  };
  
  // Состояния
  const stateClasses = props.disabled 
    ? 'opacity-50 cursor-not-allowed' 
    : 'btn-scale';
  
  // Ширина
  const widthClasses = props.fullWidth ? 'w-full' : '';
  
  return [
    baseClasses,
    sizeClasses[props.size],
    variantClasses[props.variant],
    stateClasses,
    widthClasses
  ].join(' ');
});
</script>
