<template>
  <main class="min-h-screen bg-dark-gradient py-8 px-4">
    <div class="max-w-6xl mx-auto">
      <!-- Header -->
      <div class="text-center mb-12">
        <h1 class="text-5xl font-game font-black mb-4">
          <span class="neon-text animate-neon-pulse">Interactivity Demo</span>
        </h1>
        <p class="text-xl text-white/70">
          Демонстрация интерактивных элементов и анимаций
        </p>
      </div>

      <!-- Interactive Buttons -->
      <section class="mb-16">
        <h2 class="text-3xl font-game font-bold mb-8 neon-text">Интерактивные кнопки</h2>
        
        <div class="grid gap-8 md:grid-cols-2">
          <!-- Hover Effects -->
          <div class="game-card p-6">
            <h3 class="text-xl font-game font-bold mb-6 text-white">Hover эффекты</h3>
            <div class="space-y-4">
              <button class="interactive-button px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 hover:scale-105 transition-all duration-300 w-full">
                Scale on Hover
              </button>
              <button class="interactive-button px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 hover:shadow-lg hover:shadow-purple-500/50 transition-all duration-300 w-full">
                Glow on Hover
              </button>
              <button class="interactive-button px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 hover:-translate-y-1 transition-all duration-300 w-full">
                Lift on Hover
              </button>
              <button class="interactive-button px-6 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 hover:rotate-1 transition-all duration-300 w-full">
                Rotate on Hover
              </button>
            </div>
          </div>

          <!-- Click Effects -->
          <div class="game-card p-6">
            <h3 class="text-xl font-game font-bold mb-6 text-white">Click эффекты</h3>
            <div class="space-y-4">
              <button 
                @click="handleClick('ripple')"
                class="ripple-button px-6 py-3 bg-cyan-600 text-white rounded-lg hover:bg-cyan-700 transition-colors w-full relative overflow-hidden"
              >
                Ripple Effect
              </button>
              <button 
                @click="handleClick('bounce')"
                class="bounce-button px-6 py-3 bg-pink-600 text-white rounded-lg hover:bg-pink-700 transition-colors w-full"
                :class="{ 'animate-bounce': isBouncing }"
              >
                Bounce Effect
              </button>
              <button 
                @click="handleClick('pulse')"
                class="pulse-button px-6 py-3 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 transition-colors w-full"
                :class="{ 'animate-pulse': isPulsing }"
              >
                Pulse Effect
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- Interactive Cards -->
      <section class="mb-16">
        <h2 class="text-3xl font-game font-bold mb-8 neon-text">Интерактивные карточки</h2>
        
        <div class="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          <div
            v-for="(card, index) in interactiveCards"
            :key="index"
            class="interactive-card game-card p-6 cursor-pointer transform transition-all duration-300 hover:scale-105 hover:rotate-1"
            @click="selectCard(index)"
            :class="{ 'selected': selectedCard === index }"
          >
            <div class="text-center">
              <div class="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center text-2xl"
                   :class="card.color">
                {{ card.icon }}
              </div>
              <h3 class="text-xl font-bold text-white mb-2">{{ card.title }}</h3>
              <p class="text-white/70 text-sm">{{ card.description }}</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  </main>
</template>

<script setup lang="ts">
import { ref } from 'vue'

// Interactive state
const selectedCard = ref<number | null>(null)
const isBouncing = ref(false)
const isPulsing = ref(false)

// Interactive cards data
const interactiveCards = ref([
  {
    icon: '🎮',
    title: 'Игровой режим',
    description: 'Активировать игровые функции',
    color: 'bg-blue-500'
  },
  {
    icon: '🎵',
    title: 'Музыка',
    description: 'Управление звуком',
    color: 'bg-purple-500'
  },
  {
    icon: '🎨',
    title: 'Дизайн',
    description: 'Настройка интерфейса',
    color: 'bg-pink-500'
  },
  {
    icon: '⚙️',
    title: 'Настройки',
    description: 'Конфигурация системы',
    color: 'bg-green-500'
  },
  {
    icon: '📊',
    title: 'Аналитика',
    description: 'Статистика и отчеты',
    color: 'bg-yellow-500'
  },
  {
    icon: '🔒',
    title: 'Безопасность',
    description: 'Защита данных',
    color: 'bg-red-500'
  }
])

// Methods
const handleClick = (type: string) => {
  switch (type) {
    case 'ripple':
      // Ripple effect is handled by CSS
      break
    case 'bounce':
      isBouncing.value = true
      setTimeout(() => {
        isBouncing.value = false
      }, 1000)
      break
    case 'pulse':
      isPulsing.value = true
      setTimeout(() => {
        isPulsing.value = false
      }, 1000)
      break
  }
}

const selectCard = (index: number) => {
  selectedCard.value = selectedCard.value === index ? null : index
}
</script>

<style scoped>
/* Game card styles */
.game-card {
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0.05));
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 1rem;
  backdrop-filter: blur(10px);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
}

/* Interactive card selection */
.interactive-card.selected {
  border-color: #00f5ff;
  box-shadow: 0 0 20px rgba(0, 245, 255, 0.3);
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

/* Ripple effect */
.ripple-button {
  position: relative;
  overflow: hidden;
}

.ripple-button::before {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  width: 0;
  height: 0;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.3);
  transform: translate(-50%, -50%);
  transition: width 0.6s, height 0.6s;
}

.ripple-button:active::before {
  width: 300px;
  height: 300px;
}

/* Responsive adjustments */
@media (max-width: 768px) {
  .text-5xl {
    font-size: 2.5rem;
  }
  
  .text-3xl {
    font-size: 1.875rem;
  }
}
</style>