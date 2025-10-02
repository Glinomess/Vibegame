<template>
  <div class="modern-loading" :class="containerClasses">
    <!-- Анимированный фон -->
    <div 
      v-if="showBackground"
      class="absolute inset-0 bg-dark-gradient opacity-90"
    ></div>
    
    <!-- Анимированные частицы -->
    <div 
      v-if="showParticles"
      class="absolute inset-0 overflow-hidden"
    >
      <div 
        v-for="i in particleCount" 
        :key="i"
        class="absolute w-1 h-1 bg-neon-blue rounded-full animate-ping opacity-40"
        :style="{
          top: `${Math.random() * 100}%`,
          left: `${Math.random() * 100}%`,
          animationDelay: `${Math.random() * 2}s`,
          animationDuration: `${1 + Math.random() * 2}s`
        }"
      ></div>
    </div>
    
    <div class="relative z-10 flex flex-col items-center justify-center space-y-4">
      <!-- Анимация загрузки -->
      <div class="loading-animation" :class="animationClasses">
        <!-- Спиннер -->
        <div v-if="type === 'spinner'" class="spinner">
          <div class="spinner-ring"></div>
          <div class="spinner-ring"></div>
          <div class="spinner-ring"></div>
        </div>
        
        <!-- Точки -->
        <div v-else-if="type === 'dots'" class="dots">
          <div class="dot"></div>
          <div class="dot"></div>
          <div class="dot"></div>
        </div>
        
        <!-- Волна -->
        <div v-else-if="type === 'wave'" class="wave">
          <div class="wave-bar"></div>
          <div class="wave-bar"></div>
          <div class="wave-bar"></div>
          <div class="wave-bar"></div>
          <div class="wave-bar"></div>
        </div>
        
        <!-- Пульс -->
        <div v-else-if="type === 'pulse'" class="pulse">
          <div class="pulse-circle"></div>
        </div>
        
        <!-- Кольцо -->
        <div v-else-if="type === 'ring'" class="ring">
          <div class="ring-circle"></div>
        </div>
        
        <!-- Боунс -->
        <div v-else-if="type === 'bounce'" class="bounce">
          <div class="bounce-dot"></div>
          <div class="bounce-dot"></div>
          <div class="bounce-dot"></div>
        </div>
        
        <!-- Неоновый спиннер -->
        <div v-else-if="type === 'neon'" class="neon-spinner">
          <div class="neon-ring"></div>
          <div class="neon-ring"></div>
          <div class="neon-ring"></div>
        </div>
      </div>
      
      <!-- Текст загрузки -->
      <div v-if="text" class="loading-text">
        <p class="text-white/80 font-medium">{{ text }}</p>
        <div v-if="showProgress" class="progress-bar mt-2">
          <div 
            class="progress-fill"
            :style="{ width: `${progress}%` }"
          ></div>
        </div>
      </div>
      
      <!-- Дополнительная информация -->
      <div v-if="subtext" class="loading-subtext">
        <p class="text-white/60 text-sm">{{ subtext }}</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

interface Props {
  type?: 'spinner' | 'dots' | 'wave' | 'pulse' | 'ring' | 'bounce' | 'neon';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  color?: 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info' | 'neon';
  text?: string;
  subtext?: string;
  showBackground?: boolean;
  showParticles?: boolean;
  showProgress?: boolean;
  progress?: number;
  centered?: boolean;
  fullscreen?: boolean;
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  type: 'neon',
  size: 'md',
  color: 'neon',
  showBackground: false,
  showParticles: true,
  showProgress: false,
  progress: 0,
  centered: true,
  fullscreen: false
});

const particleCount = computed(() => {
  switch (props.size) {
    case 'sm': return 3;
    case 'lg': return 8;
    case 'xl': return 12;
    default: return 6;
  }
});

const containerClasses = computed(() => {
  const classes = ['relative'];
  
  if (props.centered) {
    classes.push('flex items-center justify-center');
  }
  
  if (props.fullscreen) {
    classes.push('fixed inset-0 z-50');
  }
  
  if (props.class) {
    classes.push(props.class);
  }
  
  return classes;
});

const animationClasses = computed(() => {
  const classes = [];
  
  // Размеры
  switch (props.size) {
    case 'sm':
      classes.push('w-6 h-6');
      break;
    case 'lg':
      classes.push('w-16 h-16');
      break;
    case 'xl':
      classes.push('w-24 h-24');
      break;
    default:
      classes.push('w-12 h-12');
  }
  
  // Цвета
  switch (props.color) {
    case 'primary':
      classes.push('text-neon-blue');
      break;
    case 'secondary':
      classes.push('text-neon-purple');
      break;
    case 'success':
      classes.push('text-game-success');
      break;
    case 'warning':
      classes.push('text-game-warning');
      break;
    case 'error':
      classes.push('text-game-error');
      break;
    case 'info':
      classes.push('text-game-info');
      break;
    default:
      classes.push('text-neon-blue');
  }
  
  return classes;
});
</script>

<style scoped>
/* Спиннер */
.spinner {
  position: relative;
  width: 100%;
  height: 100%;
}

.spinner-ring {
  position: absolute;
  width: 100%;
  height: 100%;
  border: 4px solid transparent;
  border-radius: 50%;
  animation: spin 1.2s cubic-bezier(0.5, 0, 0.5, 1) infinite;
}

.spinner-ring:nth-child(1) {
  animation-delay: -0.45s;
  border-top-color: currentColor;
}

.spinner-ring:nth-child(2) {
  animation-delay: -0.3s;
  border-right-color: currentColor;
}

.spinner-ring:nth-child(3) {
  animation-delay: -0.15s;
  border-bottom-color: currentColor;
}

/* Точки */
.dots {
  display: flex;
  gap: 0.25rem;
}

.dot {
  width: 0.5rem;
  height: 0.5rem;
  background-color: currentColor;
  border-radius: 50%;
  animation: bounce 1.4s ease-in-out infinite both;
}

.dot:nth-child(1) { animation-delay: -0.32s; }
.dot:nth-child(2) { animation-delay: -0.16s; }
.dot:nth-child(3) { animation-delay: 0s; }

/* Волна */
.wave {
  display: flex;
  gap: 0.25rem;
  align-items: flex-end;
}

.wave-bar {
  width: 0.25rem;
  background-color: currentColor;
  animation: wave 1.2s ease-in-out infinite;
}

.wave-bar:nth-child(1) { animation-delay: -1.1s; height: 20%; }
.wave-bar:nth-child(2) { animation-delay: -1.0s; height: 40%; }
.wave-bar:nth-child(3) { animation-delay: -0.9s; height: 60%; }
.wave-bar:nth-child(4) { animation-delay: -0.8s; height: 80%; }
.wave-bar:nth-child(5) { animation-delay: -0.7s; height: 100%; }

/* Пульс */
.pulse {
  width: 100%;
  height: 100%;
}

.pulse-circle {
  width: 100%;
  height: 100%;
  background-color: currentColor;
  border-radius: 50%;
  animation: pulse 1.5s ease-in-out infinite;
}

/* Кольцо */
.ring {
  width: 100%;
  height: 100%;
}

.ring-circle {
  width: 100%;
  height: 100%;
  border: 4px solid transparent;
  border-radius: 50%;
  border-top-color: currentColor;
  animation: spin 1s linear infinite;
}

/* Боунс */
.bounce {
  display: flex;
  gap: 0.25rem;
}

.bounce-dot {
  width: 0.5rem;
  height: 0.5rem;
  background-color: currentColor;
  border-radius: 50%;
  animation: bounce 1.4s ease-in-out infinite both;
}

.bounce-dot:nth-child(1) { animation-delay: -0.32s; }
.bounce-dot:nth-child(2) { animation-delay: -0.16s; }
.bounce-dot:nth-child(3) { animation-delay: 0s; }

/* Неоновый спиннер */
.neon-spinner {
  position: relative;
  width: 100%;
  height: 100%;
}

.neon-ring {
  position: absolute;
  width: 100%;
  height: 100%;
  border: 2px solid transparent;
  border-radius: 50%;
  animation: neon-spin 1.5s linear infinite;
}

.neon-ring:nth-child(1) {
  border-top-color: currentColor;
  box-shadow: 0 0 10px currentColor;
}

.neon-ring:nth-child(2) {
  border-right-color: currentColor;
  box-shadow: 0 0 10px currentColor;
  animation-delay: -0.5s;
}

.neon-ring:nth-child(3) {
  border-bottom-color: currentColor;
  box-shadow: 0 0 10px currentColor;
  animation-delay: -1s;
}

/* Прогресс-бар */
.progress-bar {
  width: 8rem;
  height: 0.25rem;
  background-color: #334155;
  border-radius: 9999px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(to right, #00f5ff, #bf00ff);
  border-radius: 9999px;
  animation: progress 2s ease-in-out infinite;
}

/* Анимации */
@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

@keyframes neon-spin {
  0% { transform: rotate(0deg) scale(1); }
  50% { transform: rotate(180deg) scale(1.1); }
  100% { transform: rotate(360deg) scale(1); }
}

@keyframes bounce {
  0%, 80%, 100% {
    transform: scale(0);
  }
  40% {
    transform: scale(1);
  }
}

@keyframes wave {
  0%, 40%, 100% {
    transform: scaleY(0.4);
  }
  20% {
    transform: scaleY(1);
  }
}

@keyframes pulse {
  0% {
    transform: scale(0.95);
    opacity: 0.7;
  }
  70% {
    transform: scale(1);
    opacity: 1;
  }
  100% {
    transform: scale(0.95);
    opacity: 0.7;
  }
}

@keyframes progress {
  0% {
    transform: translateX(-100%);
  }
  100% {
    transform: translateX(100%);
  }
}

/* Адаптивность */
@media (max-width: 640px) {
  .loading-text {
    text-align: center;
    padding-left: 1rem;
    padding-right: 1rem;
  }
}
</style>

