<template>
  <div class="modern-input-wrapper" :class="wrapperClasses">
    <!-- Лейбл -->
    <label 
      v-if="label" 
      :for="inputId"
      class="modern-input-label"
      :class="labelClasses"
    >
      {{ label }}
      <span v-if="required" class="text-game-error ml-1">*</span>
    </label>
    
    <!-- Контейнер поля ввода -->
    <div class="relative">
      <!-- Иконка слева -->
      <div 
        v-if="iconLeft" 
        class="absolute left-3 top-1/2 -translate-y-1/2 z-10"
      >
        <IconSystem 
          :name="iconLeft"
          size="20"
          :variant="iconVariant"
          :animated="!disabled"
          class="text-white/60"
        />
      </div>
      
      <!-- Поле ввода -->
      <input
        :id="inputId"
        :type="type"
        :value="modelValue"
        :placeholder="placeholder"
        :disabled="disabled"
        :readonly="readonly"
        :required="required"
        :min="min"
        :max="max"
        :step="step"
        :minlength="minlength"
        :maxlength="maxlength"
        :pattern="pattern"
        :autocomplete="autocomplete"
        :aria-describedby="error ? `${inputId}-error` : undefined"
        :aria-invalid="hasError"
        class="modern-input"
        :class="inputClasses"
        @input="handleInput"
        @focus="handleFocus"
        @blur="handleBlur"
        @keydown="handleKeydown"
      />
      
      <!-- Иконка справа -->
      <div 
        v-if="iconRight || showClearButton" 
        class="absolute right-3 top-1/2 -translate-y-1/2 z-10"
      >
        <button
          v-if="showClearButton && modelValue"
          type="button"
          @click="clearInput"
          class="text-white/60 hover:text-white transition-colors duration-200"
          :aria-label="clearAriaLabel"
        >
          <IconSystem 
            name="ui-close"
            size="16"
            variant="outline"
          />
        </button>
        <IconSystem 
          v-else-if="iconRight"
          :name="iconRight"
          size="20"
          :variant="iconVariant"
          :animated="!disabled"
          class="text-white/60"
        />
      </div>
      
      <!-- Неоновое свечение при фокусе -->
      <div 
        v-if="isFocused && !disabled"
        class="absolute inset-0 rounded-xl border-2 border-neon-blue/50 animate-pulse pointer-events-none"
      ></div>
      
      <!-- Эффект свечения при наведении -->
      <div 
        class="absolute inset-0 rounded-xl bg-gradient-to-r from-neon-blue/5 to-neon-purple/5 opacity-0 hover:opacity-100 transition-opacity duration-300 pointer-events-none"
      ></div>
    </div>
    
    <!-- Сообщение об ошибке -->
    <div 
      v-if="error" 
      :id="`${inputId}-error`"
      class="modern-input-error"
    >
      <IconSystem 
        name="ui-warning"
        size="16"
        variant="outline"
        class="text-game-error mr-2"
      />
      {{ error }}
    </div>
    
    <!-- Подсказка -->
    <div 
      v-if="hint && !error" 
      class="modern-input-hint"
    >
      {{ hint }}
    </div>
    
    <!-- Счетчик символов -->
    <div 
      v-if="showCounter && maxlength" 
      class="modern-input-counter"
    >
      {{ (modelValue || '').length }}/{{ maxlength }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, nextTick } from 'vue';
import IconSystem from './IconSystem.vue';

interface Props {
  modelValue?: string | number;
  type?: 'text' | 'email' | 'password' | 'number' | 'tel' | 'url' | 'search';
  label?: string;
  placeholder?: string;
  hint?: string;
  error?: string;
  disabled?: boolean;
  readonly?: boolean;
  required?: boolean;
  iconLeft?: string;
  iconRight?: string;
  iconVariant?: 'outline' | 'filled' | 'neon';
  size?: 'sm' | 'md' | 'lg';
  variant?: 'default' | 'neon' | 'glass' | 'minimal';
  showClearButton?: boolean;
  showCounter?: boolean;
  min?: number;
  max?: number;
  step?: number;
  minlength?: number;
  maxlength?: number;
  pattern?: string;
  autocomplete?: string;
  clearAriaLabel?: string;
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  type: 'text',
  size: 'md',
  variant: 'neon',
  iconVariant: 'outline',
  disabled: false,
  readonly: false,
  required: false,
  showClearButton: false,
  showCounter: false,
  clearAriaLabel: 'Очистить поле'
});

const emit = defineEmits<{
  'update:modelValue': [value: string | number];
  'focus': [event: FocusEvent];
  'blur': [event: FocusEvent];
  'keydown': [event: KeyboardEvent];
  'clear': [];
}>();

const isFocused = ref(false);
const inputId = `input-${Math.random().toString(36).substr(2, 9)}`;

const hasError = computed(() => !!props.error);

const wrapperClasses = computed(() => {
  const classes = ['space-y-2'];
  
  if (props.class) {
    classes.push(props.class);
  }
  
  return classes;
});

const labelClasses = computed(() => {
  const classes = ['block text-sm font-medium text-white/80'];
  
  if (hasError.value) {
    classes.push('text-game-error');
  }
  
  return classes;
});

const inputClasses = computed(() => {
  const classes = [
    'w-full px-4 py-3 rounded-xl border transition-all duration-300',
    'bg-dark-800/50 backdrop-blur-sm text-white placeholder-white/50',
    'focus:outline-none focus:ring-2 focus:ring-neon-blue/50',
    'disabled:opacity-50 disabled:cursor-not-allowed',
    'readonly:cursor-default'
  ];
  
  // Размеры
  switch (props.size) {
    case 'sm':
      classes.push('px-3 py-2 text-sm');
      break;
    case 'lg':
      classes.push('px-5 py-4 text-lg');
      break;
    default:
      classes.push('px-4 py-3 text-base');
  }
  
  // Варианты
  switch (props.variant) {
    case 'neon':
      classes.push('border-neon-blue/30 focus:border-neon-blue');
      break;
    case 'glass':
      classes.push('border-white/20 focus:border-white/40');
      break;
    case 'minimal':
      classes.push('border-transparent focus:border-neon-blue/50');
      break;
    default:
      classes.push('border-dark-600 focus:border-neon-blue');
  }
  
  // Состояния
  if (hasError.value) {
    classes.push('border-game-error focus:border-game-error focus:ring-game-error/50');
  }
  
  if (props.iconLeft) {
    classes.push('pl-10');
  }
  
  if (props.iconRight || props.showClearButton) {
    classes.push('pr-10');
  }
  
  return classes;
});

const handleInput = (event: Event) => {
  const target = event.target as HTMLInputElement;
  let value: string | number = target.value;
  
  if (props.type === 'number') {
    value = target.valueAsNumber || 0;
  }
  
  emit('update:modelValue', value);
};

const handleFocus = (event: FocusEvent) => {
  isFocused.value = true;
  emit('focus', event);
};

const handleBlur = (event: FocusEvent) => {
  isFocused.value = false;
  emit('blur', event);
};

const handleKeydown = (event: KeyboardEvent) => {
  emit('keydown', event);
};

const clearInput = () => {
  emit('update:modelValue', '');
  emit('clear');
};
</script>

<style scoped>
/* Анимация появления ошибки */
.modern-input-error {
  animation: slideInUp 0.3s ease-out;
}

@keyframes slideInUp {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>

