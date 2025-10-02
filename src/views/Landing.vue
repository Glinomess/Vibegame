<template>
  <main class="min-h-screen bg-dark-gradient">
    <!-- Временный тестовый компонент -->
    <TestComponent />
    
    <!-- Оригинальный контент скрыт для отладки -->
    <div style="display: none;">
    <!-- Hero Section с анимированным фоном и параллакс эффектами -->
    <section class="relative overflow-hidden py-20 px-4 min-h-screen flex items-center">
      <!-- Параллакс слои фона -->
      <div class="absolute inset-0">
        <!-- Слой 1: Статичные частицы -->
        <div class="absolute top-20 left-10 w-32 h-32 bg-neon-blue/20 rounded-full blur-xl animate-float"></div>
        <div class="absolute top-40 right-20 w-24 h-24 bg-neon-purple/20 rounded-full blur-lg animate-float" style="animation-delay: 1s;"></div>
        <div class="absolute bottom-20 left-1/4 w-40 h-40 bg-neon-pink/20 rounded-full blur-2xl animate-float" style="animation-delay: 2s;"></div>
        
        <!-- Слой 2: Параллакс частицы -->
        <div class="parallax-layer-1 absolute top-32 right-1/4 w-16 h-16 bg-neon-green/30 rounded-full blur-md animate-float" style="animation-delay: 0.5s;"></div>
        <div class="parallax-layer-1 absolute bottom-32 left-1/3 w-20 h-20 bg-neon-yellow/25 rounded-full blur-lg animate-float" style="animation-delay: 1.5s;"></div>
        
        <!-- Слой 3: Глубокий параллакс -->
        <div class="parallax-layer-2 absolute top-1/2 left-1/2 w-48 h-48 bg-neon-blue/10 rounded-full blur-3xl animate-float" style="animation-delay: 3s;"></div>
        <div class="parallax-layer-2 absolute top-1/3 right-1/3 w-36 h-36 bg-neon-purple/15 rounded-full blur-2xl animate-float" style="animation-delay: 2.5s;"></div>
        
        <!-- Анимированные линии -->
        <div class="absolute inset-0 overflow-hidden">
          <div class="parallax-line absolute top-1/4 left-0 w-full h-px bg-gradient-to-r from-transparent via-neon-blue/50 to-transparent transform -skew-y-12"></div>
          <div class="parallax-line absolute top-3/4 right-0 w-full h-px bg-gradient-to-l from-transparent via-neon-purple/50 to-transparent transform skew-y-12"></div>
        </div>
      </div>
      
      <div class="relative mx-auto max-w-6xl">
        <!-- Главный заголовок с неоновым эффектом -->
        <div class="text-center mb-16">
          <h1 class="text-6xl md:text-8xl font-game font-black mb-6">
            <span class="neon-text animate-neon-pulse">Эрудит</span>
            <span class="block text-4xl md:text-6xl text-white/80 mt-2">Баттл</span>
          </h1>
          <p class="text-xl md:text-2xl text-white/70 font-light max-w-3xl mx-auto leading-relaxed">
            Интеллектуальная игра нового поколения с современным дизайном и захватывающими раундами
          </p>
        </div>
        
        <!-- Offline indicator -->
        <div v-if="isOffline" class="game-card p-6 mb-8 border-game-warning/50">
          <div class="flex items-center space-x-3">
            <div class="w-6 h-6 bg-game-warning rounded-full animate-pulse"></div>
            <p class="text-game-warning font-medium">
              <strong>Офлайн режим:</strong> Некоторые функции могут быть недоступны без подключения к интернету.
            </p>
          </div>
        </div>
        
        <!-- Основные действия с улучшенными карточками -->
        <div class="grid gap-8 md:grid-cols-2 lg:grid-cols-3 max-w-6xl mx-auto mb-16">
          <!-- Создать комнату -->
          <AnimatedCard
            animation="appear"
            :delay="1"
            hover="combo"
            ripple
            morph
            class="group relative overflow-hidden px-8 py-8 text-center text-white font-bold text-lg"
            :class="{ 'opacity-50 cursor-not-allowed': isOffline }"
          >
            <RouterLink
              to="/create"
              class="block w-full h-full"
              :class="{ 'pointer-events-none': isOffline }"
            >
            <div class="relative z-10">
              <div class="mb-4">
                <div class="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-neon-blue to-neon-purple flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                  <svg class="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                  </svg>
                </div>
                <h3 class="text-xl font-semibold mb-2">Создать комнату</h3>
                <p class="text-white/70 text-sm">Создайте новую игровую комнату и пригласите друзей</p>
              </div>
              <div class="absolute inset-0 bg-gradient-to-br from-neon-blue/10 to-neon-purple/10 opacity-0 group-hover:opacity-100 transition-all duration-300"></div>
              <div class="absolute inset-0 border border-neon-blue/30 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
            </div>
            </RouterLink>
          </AnimatedCard>
          
          <!-- Присоединиться по коду -->
          <AnimatedCard
            animation="appear"
            :delay="2"
            hover="combo"
            ripple
            morph
            class="group relative overflow-hidden px-8 py-8 text-center text-white font-bold text-lg"
            :class="{ 'opacity-50 cursor-not-allowed': isOffline }"
          >
            <button
              type="button"
              class="block w-full h-full"
              :disabled="isOffline"
              @click="askJoinCode"
            >
            <div class="relative z-10">
              <div class="mb-4">
                <div class="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-neon-purple to-neon-pink flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                  <svg class="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                  </svg>
                </div>
                <h3 class="text-xl font-semibold mb-2">Присоединиться</h3>
                <p class="text-white/70 text-sm">Введите код комнаты для быстрого присоединения</p>
              </div>
              <div class="absolute inset-0 bg-gradient-to-br from-neon-purple/10 to-neon-pink/10 opacity-0 group-hover:opacity-100 transition-all duration-300"></div>
              <div class="absolute inset-0 border border-neon-purple/30 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
            </div>
            </button>
          </AnimatedCard>
          
          <!-- Демо режим -->
          <AnimatedCard
            animation="appear"
            :delay="3"
            hover="combo"
            ripple
            morph
            class="group relative overflow-hidden px-8 py-8 text-center text-white font-bold text-lg"
          >
            <button
              type="button"
              class="block w-full h-full"
              @click="startDemo"
            >
            <div class="relative z-10">
              <div class="mb-4">
                <div class="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-neon-green to-neon-yellow flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                  <svg class="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14.828 14.828a4 4 0 01-5.656 0M9 10h1m4 0h1m-6 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <h3 class="text-xl font-semibold mb-2">Демо режим</h3>
                <p class="text-white/70 text-sm">Попробуйте игру в демо-режиме без регистрации</p>
              </div>
              <div class="absolute inset-0 bg-gradient-to-br from-neon-green/10 to-neon-yellow/10 opacity-0 group-hover:opacity-100 transition-all duration-300"></div>
              <div class="absolute inset-0 border border-neon-green/30 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
            </div>
            </button>
          </AnimatedCard>
        </div>
        
        <!-- Анимированная статистика -->
        <div class="parallax-stats relative mb-16">
          <div class="game-card p-8 max-w-6xl mx-auto">
            <h2 class="text-3xl font-game font-bold text-center mb-12 neon-text">Статистика платформы</h2>
            
            <div class="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
              <AnimatedCard animation="appear" :delay="1" hover="scale" class="text-center group">
                <div class="relative mb-4">
                  <div class="w-20 h-20 mx-auto rounded-2xl bg-gradient-to-br from-neon-blue to-neon-purple flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                    <svg class="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                  </div>
                  <div class="absolute inset-0 rounded-2xl bg-neon-blue/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                </div>
                <div class="text-4xl font-game font-bold text-neon-blue mb-2">
                  <AnimatedCounter :target="12500" :duration="2000" />
                </div>
                <p class="text-white/70 text-sm">Активных игроков</p>
              </AnimatedCard>
              
              <AnimatedCard animation="appear" :delay="2" hover="scale" class="text-center group">
                <div class="relative mb-4">
                  <div class="w-20 h-20 mx-auto rounded-2xl bg-gradient-to-br from-neon-purple to-neon-pink flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                    <svg class="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                    </svg>
                  </div>
                  <div class="absolute inset-0 rounded-2xl bg-neon-purple/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                </div>
                <div class="text-4xl font-game font-bold text-neon-purple mb-2">
                  <AnimatedCounter :target="850" :duration="2000" />
                </div>
                <p class="text-white/70 text-sm">Игровых комнат</p>
              </AnimatedCard>
              
              <AnimatedCard animation="appear" :delay="3" hover="scale" class="text-center group">
                <div class="relative mb-4">
                  <div class="w-20 h-20 mx-auto rounded-2xl bg-gradient-to-br from-neon-green to-neon-yellow flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                    <svg class="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                  </div>
                  <div class="absolute inset-0 rounded-2xl bg-neon-green/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                </div>
                <div class="text-4xl font-game font-bold text-neon-green mb-2">
                  <AnimatedCounter :target="2500" :duration="2000" />
                </div>
                <p class="text-white/70 text-sm">Вопросов в базе</p>
              </AnimatedCard>
              
              <AnimatedCard animation="appear" :delay="4" hover="scale" class="text-center group">
                <div class="relative mb-4">
                  <div class="w-20 h-20 mx-auto rounded-2xl bg-gradient-to-br from-neon-pink to-neon-orange flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                    <svg class="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                  </div>
                  <div class="absolute inset-0 rounded-2xl bg-neon-pink/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                </div>
                <div class="text-4xl font-game font-bold text-neon-pink mb-2">
                  <AnimatedCounter :target="98" :duration="2000" suffix="%" />
                </div>
                <p class="text-white/70 text-sm">Удовлетворенность</p>
              </AnimatedCard>
            </div>
          </div>
        </div>
        
        <!-- Информационная карточка -->
        <div class="game-card p-8 max-w-4xl mx-auto">
          <h2 class="text-3xl font-game font-bold text-center mb-8 neon-text">Как это работает</h2>
          
          <div class="grid gap-6 md:grid-cols-3 mb-8">
            <div class="text-center group">
              <div class="round-indicator mx-auto mb-4 group-hover:scale-110 transition-transform duration-300">1</div>
              <h3 class="text-lg font-semibold text-white mb-2">Создание комнаты</h3>
              <p class="text-white/70 text-sm">Ведущий создаёт комнату и делится кодом с участниками</p>
            </div>
            
            <div class="text-center group">
              <div class="round-indicator mx-auto mb-4 group-hover:scale-110 transition-transform duration-300">2</div>
              <h3 class="text-lg font-semibold text-white mb-2">Присоединение команд</h3>
              <p class="text-white/70 text-sm">Команды заходят по ссылке или коду, указывают имя и команду</p>
            </div>
            
            <div class="text-center group">
              <div class="round-indicator mx-auto mb-4 group-hover:scale-110 transition-transform duration-300">3</div>
              <h3 class="text-lg font-semibold text-white mb-2">Игровой процесс</h3>
              <p class="text-white/70 text-sm">Ведущий запускает раунды, система автоматически считает очки</p>
            </div>
          </div>
          
          <!-- Offline-specific instructions -->
          <div v-if="isOffline" class="game-card p-6 border-game-info/30 bg-dark-800/50">
            <h3 class="text-lg font-semibold text-game-info mb-4 flex items-center space-x-2">
              <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>В офлайн режиме:</span>
            </h3>
            <ul class="text-game-info/80 space-y-2">
              <li class="flex items-center space-x-2">
                <div class="w-2 h-2 bg-game-info rounded-full"></div>
                <span>Вы можете просматривать правила игры</span>
              </li>
              <li class="flex items-center space-x-2">
                <div class="w-2 h-2 bg-game-info rounded-full"></div>
                <span>Создание и присоединение к комнатам недоступно</span>
              </li>
              <li class="flex items-center space-x-2">
                <div class="w-2 h-2 bg-game-info rounded-full"></div>
                <span>При восстановлении соединения все функции станут доступны</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>
    
    <!-- Join Room Modal -->
    <Transition name="modal-fade">
      <div v-if="showJoinModal" class="modal-overlay" @click.self="cancelJoin">
        <div class="modal-content">
        <h3 class="text-2xl font-game font-bold text-center mb-6 neon-text">Присоединиться к комнате</h3>
        <div class="space-y-6">
          <div>
            <label class="block text-sm font-medium text-white/80 mb-3" for="join-code">
              Код комнаты
            </label>
            <input
              id="join-code"
              v-model="joinCode"
              type="text"
              placeholder="Введите код комнаты"
              class="game-input w-full"
              @keyup.enter="handleJoinSubmit"
            />
            <p v-if="joinError" class="mt-2 text-sm text-game-error">{{ joinError }}</p>
          </div>
          <div class="flex gap-4">
            <button
              type="button"
              @click="handleJoinSubmit"
              class="flex-1 neon-button px-6 py-3 text-white font-semibold"
            >
              Присоединиться
            </button>
            <button
              type="button"
              @click="cancelJoin"
              class="flex-1 px-6 py-3 border border-dark-600 text-white/80 font-semibold rounded-xl hover:border-neon-blue/50 hover:text-neon-blue transition-all duration-300"
            >
              Отмена
            </button>
          </div>
        </div>
      </div>
    </Transition>
    </div> <!-- Закрываем div для скрытого контента -->
  </main>
</template>
<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import { useRouter, RouterLink } from 'vue-router';
// import LanguageSwitch from '@/components/shared/LanguageSwitch.vue';
import { toRoomCode } from '@/utils/api';
import { setupOfflineDetection } from '@/utils/offline';
import AnimatedCounter from '@/components/shared/AnimatedCounter.vue';
import AnimatedCard from '@/components/shared/AnimatedCard.vue';
import TestComponent from '@/components/TestComponent.vue';

const router = useRouter();

// Setup offline detection
const { isOffline } = setupOfflineDetection();

const showJoinModal = ref(false);
const joinCode = ref('');
const joinError = ref('');

// Параллакс эффекты
let parallaxElements: HTMLElement[] = [];

function askJoinCode() {
  if (isOffline.value) {
    alert('Присоединение к комнате недоступно в офлайн режиме');
    return;
  }
  
  showJoinModal.value = true;
  joinCode.value = '';
  joinError.value = '';
}

function handleJoinSubmit() {
  if (!joinCode.value.trim()) {
    joinError.value = 'Введите код комнаты';
    return;
  }
  
  const code = toRoomCode(joinCode.value.trim());
  if (!code) {
    joinError.value = 'Неверный формат кода комнаты';
    return;
  }
  
  showJoinModal.value = false;
  router.push(`/room/${code}/join`);
}

function cancelJoin() {
  showJoinModal.value = false;
  joinCode.value = '';
  joinError.value = '';
}

function startDemo() {
  // Переход к демо режиму
  router.push('/demo');
}

// Параллакс эффект
function handleParallax() {
  const scrolled = window.pageYOffset;
  
  parallaxElements.forEach((element, index) => {
    const speed = (index + 1) * 0.5;
    const yPos = -(scrolled * speed);
    element.style.transform = `translateY(${yPos}px)`;
  });
}

onMounted(() => {
  // Инициализация параллакс элементов
  parallaxElements = [
    ...document.querySelectorAll('.parallax-layer-1'),
    ...document.querySelectorAll('.parallax-layer-2'),
    ...document.querySelectorAll('.parallax-line'),
    ...document.querySelectorAll('.parallax-stats')
  ] as HTMLElement[];
  
  window.addEventListener('scroll', handleParallax);
});

onUnmounted(() => {
  window.removeEventListener('scroll', handleParallax);
});
</script>
