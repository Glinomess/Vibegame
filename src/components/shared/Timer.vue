<template>
  <div class="timer-display relative" :class="sizeClasses">
    <!-- Неоновое свечение -->
    <div class="absolute inset-0 text-neon-pink blur-sm opacity-50 animate-pulse">
      {{ seconds }}
    </div>
    
    <!-- Основной текст с неоновым эффектом -->
    <div class="relative z-10 neon-text font-game font-black">
      {{ seconds }}
    </div>
    
    <!-- Анимированная рамка -->
    <div 
      v-if="seconds <= 10 && seconds > 0"
      class="absolute inset-0 rounded-full border-4 border-neon-pink animate-ping"
    ></div>
    
    <!-- Предупреждение при малом времени -->
    <div 
      v-if="seconds <= 5 && seconds > 0"
      class="absolute -top-2 -right-2 w-4 h-4 bg-neon-pink rounded-full animate-bounce"
    ></div>
    
    <!-- Критическое предупреждение -->
    <div 
      v-if="seconds <= 3 && seconds > 0"
      class="absolute inset-0 rounded-full border-2 border-game-error animate-ping"
    ></div>
    
    <!-- Пульсирующий фон при критическом времени -->
    <div 
      v-if="seconds <= 3 && seconds > 0"
      class="absolute inset-0 rounded-full bg-game-error/20 animate-pulse"
    ></div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from 'vue';

const props = defineProps<{ 
  endAtMs: number;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}>();

const seconds = ref(0);
let h: number | null = null;

const tick = () => { 
  seconds.value = Math.max(0, Math.ceil((props.endAtMs - Date.now())/1000)); 
};

onMounted(() => { 
  tick(); 
  h = window.setInterval(tick, 1000); // Уменьшаем частоту с 200ms до 1000ms
});

onUnmounted(() => { 
  if (h) clearInterval(h); 
});

// Размеры таймера
const sizeClasses = computed(() => {
  switch (props.size) {
    case 'sm': return 'text-2xl';
    case 'md': return 'text-4xl';
    case 'lg': return 'text-6xl';
    case 'xl': return 'text-8xl';
    default: return 'text-6xl';
  }
});
</script>

