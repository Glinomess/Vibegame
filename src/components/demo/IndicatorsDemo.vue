<template>
  <main class="min-h-screen bg-dark-gradient py-8 px-4">
    <div class="max-w-6xl mx-auto">
      <!-- Header -->
      <div class="text-center mb-12">
        <h1 class="text-5xl font-game font-black mb-4">
          <span class="neon-text animate-neon-pulse">Индикаторы и Анимации</span>
        </h1>
        <p class="text-xl text-white/70">
          Прогресс-бары, таймеры, загрузка и уведомления с градиентами
        </p>
      </div>

      <!-- Progress Bars Section -->
      <section class="mb-16">
        <h2 class="text-3xl font-game font-bold mb-8 neon-text">Прогресс-бары с градиентами</h2>
        
        <div class="grid gap-8 md:grid-cols-2">
          <!-- Basic Progress Bars -->
          <div class="game-card p-6">
            <h3 class="text-xl font-game font-bold mb-6 text-white">Базовые прогресс-бары</h3>
            <div class="space-y-6">
              <div>
                <ProgressBar 
                  :value="75" 
                  :max="100" 
                  variant="default" 
                  size="md"
                  label="Загрузка"
                  show-text
                />
              </div>
              
              <div>
                <ProgressBar 
                  :value="45" 
                  :max="100" 
                  variant="success" 
                  size="lg"
                  label="Успех"
                  show-text
                />
              </div>
              
              <div>
                <ProgressBar 
                  :value="30" 
                  :max="100" 
                  variant="warning" 
                  size="md"
                  label="Предупреждение"
                  show-text
                />
              </div>
              
              <div>
                <ProgressBar 
                  :value="90" 
                  :max="100" 
                  variant="danger" 
                  size="lg"
                  label="Ошибка"
                  show-text
                />
              </div>
            </div>
          </div>

          <!-- Neon Progress Bars -->
          <div class="game-card p-6">
            <h3 class="text-xl font-game font-bold mb-6 text-white">Неоновые прогресс-бары</h3>
            <div class="space-y-6">
              <div>
                <ProgressBar 
                  :value="85" 
                  :max="100" 
                  variant="neon" 
                  size="lg"
                  label="Неон эффект"
                  show-text
                  show-shimmer
                  show-particles
                  :particle-count="5"
                />
              </div>
              
              <div>
                <ProgressBar 
                  :value="60" 
                  :max="100" 
                  variant="neon" 
                  size="xl"
                  label="С частицами"
                  show-text
                  show-shimmer
                  show-particles
                  :particle-count="8"
                  glow-intensity="high"
                />
              </div>
              
              <div>
                <ProgressBar 
                  :value="25" 
                  :max="100" 
                  variant="neon" 
                  size="md"
                  label="Минимальный"
                  show-text
                  show-shimmer
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Animated Timers Section -->
      <section class="mb-16">
        <h2 class="text-3xl font-game font-bold mb-8 neon-text">Анимированные таймеры</h2>
        
        <div class="grid gap-8 md:grid-cols-3">
          <!-- Basic Timer -->
          <div class="game-card p-6 text-center">
            <h3 class="text-xl font-game font-bold mb-6 text-white">Базовый таймер</h3>
            <AnimatedTimer 
              :duration="60"
              :current-time="timerValue"
              variant="default"
              size="lg"
              label="Время"
              show-milliseconds
              show-status
            />
          </div>

          <!-- Neon Timer -->
          <div class="game-card p-6 text-center">
            <h3 class="text-xl font-game font-bold mb-6 text-white">Неоновый таймер</h3>
            <AnimatedTimer 
              :duration="30"
              :current-time="urgentTimerValue"
              variant="neon"
              size="xl"
              label="Срочно"
              show-milliseconds
              show-particles
              :particle-count="6"
              :urgent-threshold="10"
            />
          </div>

          <!-- Success Timer -->
          <div class="game-card p-6 text-center">
            <h3 class="text-xl font-game font-bold mb-6 text-white">Таймер успеха</h3>
            <AnimatedTimer 
              :duration="45"
              :current-time="successTimerValue"
              variant="success"
              size="lg"
              label="Готово"
              show-status
            />
          </div>
        </div>
      </section>

      <!-- Loading Indicators Section -->
      <section class="mb-16">
        <h2 class="text-3xl font-game font-bold mb-8 neon-text">Индикаторы загрузки</h2>
        
        <div class="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          <!-- Spinner -->
          <div class="game-card p-6 text-center">
            <h3 class="text-xl font-game font-bold mb-6 text-white">Спиннер</h3>
            <LoadingIndicator 
              type="spinner"
              variant="default"
              size="lg"
              message="Загрузка..."
            />
          </div>

          <!-- Dots -->
          <div class="game-card p-6 text-center">
            <h3 class="text-xl font-game font-bold mb-6 text-white">Точки</h3>
            <LoadingIndicator 
              type="dots"
              variant="neon"
              size="lg"
              message="Обработка..."
            />
          </div>

          <!-- Pulse -->
          <div class="game-card p-6 text-center">
            <h3 class="text-xl font-game font-bold mb-6 text-white">Пульс</h3>
            <LoadingIndicator 
              type="pulse"
              variant="success"
              size="lg"
              message="Сохранение..."
            />
          </div>

          <!-- Wave -->
          <div class="game-card p-6 text-center">
            <h3 class="text-xl font-game font-bold mb-6 text-white">Волна</h3>
            <LoadingIndicator 
              type="wave"
              variant="warning"
              size="lg"
              message="Анализ..."
            />
          </div>

          <!-- Orbit -->
          <div class="game-card p-6 text-center">
            <h3 class="text-xl font-game font-bold mb-6 text-white">Орбита</h3>
            <LoadingIndicator 
              type="orbit"
              variant="info"
              size="lg"
              message="Синхронизация..."
            />
          </div>

          <!-- Neon -->
          <div class="game-card p-6 text-center">
            <h3 class="text-xl font-game font-bold mb-6 text-white">Неон</h3>
            <LoadingIndicator 
              type="neon"
              variant="neon"
              size="xl"
              message="Инициализация..."
              :particle-count="12"
            />
          </div>
        </div>
      </section>

      <!-- Notifications Section -->
      <section class="mb-16">
        <h2 class="text-3xl font-game font-bold mb-8 neon-text">Уведомления с анимацией</h2>
        
        <div class="game-card p-6">
          <h3 class="text-xl font-game font-bold mb-6 text-white">Демо уведомлений</h3>
          
          <div class="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <button 
              @click="showSuccessNotification"
              class="neon-button px-4 py-2 text-white font-semibold rounded-xl"
            >
              Успех
            </button>
            
            <button 
              @click="showErrorNotification"
              class="px-4 py-2 bg-red-500 text-white font-semibold rounded-xl hover:bg-red-600 transition-colors"
            >
              Ошибка
            </button>
            
            <button 
              @click="showWarningNotification"
              class="px-4 py-2 bg-yellow-500 text-white font-semibold rounded-xl hover:bg-yellow-600 transition-colors"
            >
              Предупреждение
            </button>
            
            <button 
              @click="showInfoNotification"
              class="px-4 py-2 bg-blue-500 text-white font-semibold rounded-xl hover:bg-blue-600 transition-colors"
            >
              Информация
            </button>
            
            <button 
              @click="showLoadingNotification"
              class="px-4 py-2 bg-purple-500 text-white font-semibold rounded-xl hover:bg-purple-600 transition-colors"
            >
              Загрузка
            </button>
            
            <button 
              @click="showNeonNotification"
              class="px-4 py-2 bg-gradient-to-r from-cyan-400 to-purple-600 text-white font-semibold rounded-xl hover:from-cyan-500 hover:to-purple-700 transition-all"
            >
              Неон
            </button>
          </div>
        </div>
      </section>

      <!-- Interactive Demo Section -->
      <section class="mb-16">
        <h2 class="text-3xl font-game font-bold mb-8 neon-text">Интерактивная демонстрация</h2>
        
        <div class="game-card p-6">
          <h3 class="text-xl font-game font-bold mb-6 text-white">Управление прогрессом</h3>
          
          <div class="space-y-6">
            <!-- Progress Control -->
            <div>
              <label class="block text-sm font-medium text-white/80 mb-2">
                Прогресс: {{ progressValue }}%
              </label>
              <input 
                v-model="progressValue"
                type="range"
                min="0"
                max="100"
                class="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer slider"
              />
            </div>
            
            <!-- Animated Progress Bar -->
            <ProgressBar 
              :value="progressValue"
              :max="100"
              variant="neon"
              size="xl"
              label="Интерактивный прогресс"
              show-text
              show-shimmer
              show-particles
              :particle-count="8"
              glow-intensity="high"
            />
            
            <!-- Timer Control -->
            <div class="grid gap-4 md:grid-cols-2">
              <div>
                <label class="block text-sm font-medium text-white/80 mb-2">
                  Время: {{ timerValue }}с
                </label>
                <input 
                  v-model="timerValue"
                  type="range"
                  min="0"
                  max="60"
                  class="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer slider"
                />
              </div>
              
              <div>
                <label class="block text-sm font-medium text-white/80 mb-2">
                  Срочное время: {{ urgentTimerValue }}с
                </label>
                <input 
                  v-model="urgentTimerValue"
                  type="range"
                  min="0"
                  max="30"
                  class="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer slider"
                />
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>

    <!-- Notification System -->
    <NotificationSystem ref="notificationSystem" />
  </main>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import ProgressBar from '../shared/ProgressBar.vue';
import AnimatedTimer from '../shared/AnimatedTimer.vue';
import LoadingIndicator from '../shared/LoadingIndicator.vue';
import NotificationSystem from '../shared/NotificationSystem.vue';

// Reactive values
const progressValue = ref(75);
const timerValue = ref(30);
const urgentTimerValue = ref(15);
const successTimerValue = ref(45);

// Notification system reference
const notificationSystem = ref<InstanceType<typeof NotificationSystem>>();

// Notification methods
const showSuccessNotification = () => {
  notificationSystem.value?.success('Операция выполнена успешно!', {
    title: 'Успех',
    variant: 'default',
    showEffects: true
  });
};

const showErrorNotification = () => {
  notificationSystem.value?.error('Произошла ошибка при выполнении операции', {
    title: 'Ошибка',
    variant: 'default',
    showRetry: true,
    showEffects: true
  });
};

const showWarningNotification = () => {
  notificationSystem.value?.warning('Внимание! Проверьте введенные данные', {
    title: 'Предупреждение',
    variant: 'default',
    showEffects: true
  });
};

const showInfoNotification = () => {
  notificationSystem.value?.info('Новая информация доступна', {
    title: 'Информация',
    variant: 'default',
    showEffects: true
  });
};

const showLoadingNotification = () => {
  notificationSystem.value?.loading('Загрузка данных...', {
    title: 'Загрузка',
    variant: 'default',
    autoDismiss: false
  });
  
  // Auto dismiss after 3 seconds
  setTimeout(() => {
    notificationSystem.value?.success('Данные загружены!', {
      title: 'Готово',
      variant: 'default'
    });
  }, 3000);
};

const showNeonNotification = () => {
  notificationSystem.value?.neon('Неоновое уведомление с эффектами!', {
    title: 'Неон',
    variant: 'neon',
    showGlow: true,
    showParticles: true,
    particleCount: 10,
    showEffects: true
  });
};

// Animation loop for timers
let animationId: number | null = null;

const animateTimers = () => {
  // Animate timer values for demo
  timerValue.value = (timerValue.value + 0.1) % 60;
  urgentTimerValue.value = (urgentTimerValue.value + 0.1) % 30;
  successTimerValue.value = (successTimerValue.value + 0.1) % 45;
  
  animationId = requestAnimationFrame(animateTimers);
};

onMounted(() => {
  animateTimers();
});

onUnmounted(() => {
  if (animationId) {
    cancelAnimationFrame(animationId);
  }
});
</script>

<style scoped>
/* Slider styles */
.slider {
  background: linear-gradient(to right, #00f5ff, #bf00ff);
}

.slider::-webkit-slider-thumb {
  appearance: none;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #00f5ff;
  cursor: pointer;
  box-shadow: 0 0 10px rgba(0, 245, 255, 0.5);
}

.slider::-moz-range-thumb {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #00f5ff;
  cursor: pointer;
  border: none;
  box-shadow: 0 0 10px rgba(0, 245, 255, 0.5);
}

/* Game card styles */
.game-card {
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0.05));
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 1rem;
  backdrop-filter: blur(10px);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
}

/* Neon text animation */
.neon-text {
  background: linear-gradient(45deg, #00f5ff, #bf00ff, #ff0080);
  background-size: 200% 200%;
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  animation: neon-gradient 3s ease-in-out infinite;
}

@keyframes neon-gradient {
  0%, 100% {
    background-position: 0% 50%;
  }
  50% {
    background-position: 100% 50%;
  }
}

.animate-neon-pulse {
  animation: neon-pulse 2s ease-in-out infinite;
}

@keyframes neon-pulse {
  0%, 100% {
    text-shadow: 0 0 5px currentColor, 0 0 10px currentColor, 0 0 15px currentColor;
  }
  50% {
    text-shadow: 0 0 10px currentColor, 0 0 20px currentColor, 0 0 30px currentColor;
  }
}

/* Neon button */
.neon-button {
  background: linear-gradient(45deg, #00f5ff, #bf00ff);
  border: 2px solid transparent;
  background-clip: padding-box;
  position: relative;
  overflow: hidden;
}

.neon-button::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: linear-gradient(45deg, #00f5ff, #bf00ff);
  border-radius: inherit;
  padding: 2px;
  mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
  mask-composite: exclude;
  -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
  -webkit-mask-composite: xor;
}

/* Responsive adjustments */
@media (max-width: 768px) {
  .grid {
    grid-template-columns: 1fr;
  }
  
  .text-5xl {
    font-size: 2.5rem;
  }
  
  .text-3xl {
    font-size: 1.875rem;
  }
}

/* High contrast mode support */
@media (prefers-contrast: high) {
  .game-card {
    border: 2px solid currentColor;
  }
  
  .slider {
    background: currentColor;
  }
}

/* Reduced motion support */
@media (prefers-reduced-motion: reduce) {
  .neon-text,
  .animate-neon-pulse {
    animation: none;
  }
  
  .neon-button::before {
    display: none;
  }
}
</style>
