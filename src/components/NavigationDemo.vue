<template>
  <div class="min-h-screen bg-dark-gradient">
    <!-- Демонстрация модернизированной навигации -->
    <div class="space-y-8 p-8">
      <div class="text-center space-y-4">
        <h1 class="text-4xl font-game font-bold neon-text">
          Модернизированная навигация
        </h1>
        <p class="text-dark-300 text-lg">
          Демонстрация glassmorphism эффектов и анимированного подчеркивания
        </p>
      </div>
      
      <!-- Демонстрация различных состояний навигации -->
      <div class="max-w-4xl mx-auto space-y-6">
        <div class="game-card p-6">
          <h2 class="text-2xl font-bold text-neon-blue mb-4">
            Особенности модернизированной навигации:
          </h2>
          <ul class="space-y-3 text-dark-200">
            <li class="flex items-center space-x-3">
              <div class="w-2 h-2 bg-neon-blue rounded-full"></div>
              <span>Стеклянный эффект (glassmorphism) с размытием фона</span>
            </li>
            <li class="flex items-center space-x-3">
              <div class="w-2 h-2 bg-neon-purple rounded-full"></div>
              <span>Анимированное подчеркивание активных ссылок</span>
            </li>
            <li class="flex items-center space-x-3">
              <div class="w-2 h-2 bg-neon-pink rounded-full"></div>
              <span>Плавающая навигация с тенью и размытием</span>
            </li>
            <li class="flex items-center space-x-3">
              <div class="w-2 h-2 bg-neon-blue rounded-full"></div>
              <span>Анимированные иконки с эффектами свечения</span>
            </li>
            <li class="flex items-center space-x-3">
              <div class="w-2 h-2 bg-neon-purple rounded-full"></div>
              <span>Адаптивный дизайн для мобильных устройств</span>
            </li>
          </ul>
        </div>
        
        <!-- Демонстрация эффектов -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div class="game-card p-6">
            <h3 class="text-xl font-bold text-neon-blue mb-4">
              Glassmorphism эффекты
            </h3>
            <div class="space-y-3">
              <div class="glassmorphism-demo p-4 rounded-xl">
                <p class="text-sm text-dark-200">
                  Полупрозрачный фон с размытием
                </p>
              </div>
              <div class="glassmorphism-demo-2 p-4 rounded-xl">
                <p class="text-sm text-dark-200">
                  Градиентные акценты
                </p>
              </div>
            </div>
          </div>
          
          <div class="game-card p-6">
            <h3 class="text-xl font-bold text-neon-purple mb-4">
              Анимации и переходы
            </h3>
            <div class="space-y-3">
              <div class="nav-demo-item p-4 rounded-xl">
                <p class="text-sm text-dark-200">
                  Плавные переходы при наведении
                </p>
              </div>
              <div class="nav-demo-item-2 p-4 rounded-xl">
                <p class="text-sm text-dark-200">
                  Эффекты масштабирования
                </p>
              </div>
            </div>
          </div>
        </div>
        
        <!-- Интерактивная демонстрация -->
        <div class="game-card p-6">
          <h3 class="text-xl font-bold text-neon-pink mb-4">
            Интерактивная демонстрация
          </h3>
          <p class="text-dark-300 mb-4">
            Наведите курсор на элементы ниже, чтобы увидеть эффекты:
          </p>
          <div class="flex flex-wrap gap-4">
            <button class="demo-nav-button group">
              <svg class="w-5 h-5 demo-icon group-hover:scale-110 transition-transform duration-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
              <span>Главная</span>
            </button>
            
            <button class="demo-nav-button group">
              <svg class="w-5 h-5 demo-icon group-hover:scale-110 transition-transform duration-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              <span>Создать</span>
            </button>
            
            <button class="demo-nav-button group">
              <svg class="w-5 h-5 demo-icon group-hover:scale-110 transition-transform duration-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <span>Админ</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// Демонстрационный компонент для модернизированной навигации
</script>

<style scoped>
.glassmorphism-demo {
  background: rgba(15, 23, 42, 0.6);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.glassmorphism-demo-2 {
  background: linear-gradient(135deg, 
    rgba(0, 245, 255, 0.1) 0%, 
    rgba(147, 51, 234, 0.1) 100%);
  backdrop-filter: blur(15px);
  -webkit-backdrop-filter: blur(15px);
  border: 1px solid rgba(255, 255, 255, 0.2);
}

.nav-demo-item {
  @apply bg-dark-700/50 hover:bg-dark-600/50 transition-all duration-300;
  @apply hover:scale-105 hover:shadow-lg;
}

.nav-demo-item-2 {
  @apply bg-gradient-to-r from-neon-blue/20 to-neon-purple/20;
  @apply hover:from-neon-blue/30 hover:to-neon-purple/30;
  @apply transition-all duration-300 hover:scale-105;
}

.demo-nav-button {
  @apply flex items-center space-x-2 px-4 py-3 rounded-xl;
  @apply bg-dark-700/50 hover:bg-white/5 hover:text-neon-blue;
  @apply transition-all duration-300 hover:scale-105;
  @apply focus:outline-none focus:ring-2 focus:ring-neon-blue/50;
}

.demo-icon {
  @apply transition-all duration-300;
  filter: drop-shadow(0 0 4px rgba(0, 245, 255, 0.3));
}

.demo-nav-button:hover .demo-icon {
  filter: drop-shadow(0 0 8px rgba(0, 245, 255, 0.6));
}
</style>
