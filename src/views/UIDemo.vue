<template>
  <main class="min-h-screen bg-dark-gradient py-8 px-4">
    <div class="max-w-6xl mx-auto">
      <!-- Заголовок -->
      <div class="text-center mb-12">
        <h1 class="text-5xl font-game font-black mb-4">
          <span class="neon-text animate-neon-pulse">UI Демо</span>
        </h1>
        <p class="text-xl text-white/70">
          Демонстрация современного игрового дизайна
        </p>
      </div>

      <!-- Компоненты -->
      <div class="grid gap-8 md:grid-cols-2">
        <!-- Кнопки -->
        <div class="game-card p-6">
          <h2 class="text-2xl font-game font-bold mb-6 neon-text">Кнопки</h2>
          <div class="space-y-4">
            <button class="neon-button px-6 py-3 text-white font-semibold w-full">
              Основная кнопка
            </button>
            <button class="px-6 py-3 border border-neon-blue text-neon-blue font-semibold rounded-xl hover:bg-neon-blue/10 transition-all duration-300 w-full">
              Вторичная кнопка
            </button>
            <button class="px-6 py-3 bg-game-success text-dark-900 font-semibold rounded-xl hover:bg-game-success/80 transition-all duration-300 w-full">
              Успех
            </button>
            <button class="px-6 py-3 bg-game-error text-white font-semibold rounded-xl hover:bg-game-error/80 transition-all duration-300 w-full">
              Ошибка
            </button>
          </div>
        </div>

        <!-- Поля ввода -->
        <div class="game-card p-6">
          <h2 class="text-2xl font-game font-bold mb-6 neon-text">Поля ввода</h2>
          <div class="space-y-4">
            <div>
              <label class="block text-sm font-medium text-white/80 mb-2">Обычное поле</label>
              <input 
                type="text" 
                placeholder="Введите текст"
                class="game-input w-full"
              />
            </div>
            <div>
              <label class="block text-sm font-medium text-white/80 mb-2">Поле с ошибкой</label>
              <input 
                type="text" 
                placeholder="Поле с ошибкой"
                class="game-input w-full border-game-error focus:border-game-error"
              />
              <p class="mt-1 text-sm text-game-error">Обязательное поле</p>
            </div>
            <div>
              <label class="block text-sm font-medium text-white/80 mb-2">Селект</label>
              <select class="game-input w-full">
                <option>Выберите опцию</option>
                <option>Опция 1</option>
                <option>Опция 2</option>
              </select>
            </div>
          </div>
        </div>

        <!-- Таймер -->
        <div class="game-card p-6">
          <h2 class="text-2xl font-game font-bold mb-6 neon-text">Таймер</h2>
          <div class="text-center">
            <Timer :endAtMs="Date.now() + 30000" />
            <p class="text-white/60 mt-4">Демо таймер на 30 секунд</p>
          </div>
        </div>

        <!-- Прогресс -->
        <div class="game-card p-6">
          <h2 class="text-2xl font-game font-bold mb-6 neon-text">Прогресс игры</h2>
          <GameProgress 
            :currentRound="2"
            :totalRounds="5"
            :rounds="demoRounds"
            :gameTime="'15:30'"
            :showDetails="true"
          />
        </div>

        <!-- Уведомления -->
        <div class="game-card p-6">
          <h2 class="text-2xl font-game font-bold mb-6 neon-text">Уведомления</h2>
          <div class="space-y-4">
            <button 
              @click="showNotification('success')"
              class="w-full px-4 py-2 bg-game-success text-dark-900 font-semibold rounded-lg hover:bg-game-success/80 transition-all duration-300"
            >
              Показать успех
            </button>
            <button 
              @click="showNotification('error')"
              class="w-full px-4 py-2 bg-game-error text-white font-semibold rounded-lg hover:bg-game-error/80 transition-all duration-300"
            >
              Показать ошибку
            </button>
            <button 
              @click="showNotification('warning')"
              class="w-full px-4 py-2 bg-game-warning text-dark-900 font-semibold rounded-lg hover:bg-game-warning/80 transition-all duration-300"
            >
              Показать предупреждение
            </button>
            <button 
              @click="showNotification('info')"
              class="w-full px-4 py-2 bg-game-info text-white font-semibold rounded-lg hover:bg-game-info/80 transition-all duration-300"
            >
              Показать информацию
            </button>
          </div>
        </div>

        <!-- Карточки команд -->
        <div class="game-card p-6">
          <h2 class="text-2xl font-game font-bold mb-6 neon-text">Карточки команд</h2>
          <div class="space-y-4">
            <TeamScore>
              <div class="text-center">
                <h3 class="text-lg font-semibold text-white">Команда А</h3>
                <div class="score-display">1250</div>
                <p class="text-white/60">очков</p>
              </div>
            </TeamScore>
            <TeamScore>
              <div class="text-center">
                <h3 class="text-lg font-semibold text-white">Команда Б</h3>
                <div class="score-display">980</div>
                <p class="text-white/60">очков</p>
              </div>
            </TeamScore>
          </div>
        </div>
      </div>

      <!-- Дополнительные эффекты -->
      <div class="mt-12 game-card p-8">
        <h2 class="text-3xl font-game font-bold text-center mb-8 neon-text">Дополнительные эффекты</h2>
        
        <div class="grid gap-6 md:grid-cols-3">
          <div class="text-center group">
            <div class="w-16 h-16 bg-gradient-to-r from-neon-blue to-neon-purple rounded-full mx-auto mb-4 group-hover:scale-110 transition-transform duration-300 animate-float"></div>
            <h3 class="text-lg font-semibold text-white mb-2">Плавающий эффект</h3>
            <p class="text-white/60 text-sm">Анимированные элементы</p>
          </div>
          
          <div class="text-center group">
            <div class="w-16 h-16 bg-neon-pink rounded-full mx-auto mb-4 group-hover:scale-110 transition-transform duration-300 animate-pulse"></div>
            <h3 class="text-lg font-semibold text-white mb-2">Пульсация</h3>
            <p class="text-white/60 text-sm">Ритмичные анимации</p>
          </div>
          
          <div class="text-center group">
            <div class="w-16 h-16 bg-gradient-to-r from-neon-green to-neon-yellow rounded-full mx-auto mb-4 group-hover:scale-110 transition-transform duration-300 animate-spin-slow"></div>
            <h3 class="text-lg font-semibold text-white mb-2">Вращение</h3>
            <p class="text-white/60 text-sm">Медленное вращение</p>
          </div>
        </div>
      </div>
    </div>

    <!-- Уведомления -->
    <GameNotification
      v-for="notification in notifications"
      :key="notification.id"
      :type="notification.type"
      :title="notification.title"
      :message="notification.message"
      :duration="3000"
      @close="removeNotification(notification.id)"
    />
  </main>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import Timer from '@/components/shared/Timer.vue';
import TeamScore from '@/components/shared/TeamScore.vue';
import GameProgress from '@/components/shared/GameProgress.vue';
import GameNotification from '@/components/shared/GameNotification.vue';

// Демо данные для прогресса
const demoRounds = ref([
  { name: 'Blitz', completed: true, active: false },
  { name: 'Melody', completed: true, active: false },
  { name: 'GeoMap', completed: false, active: true },
  { name: 'Timeline', completed: false, active: false },
  { name: 'Final', completed: false, active: false }
]);

// Уведомления
const notifications = ref<Array<{
  id: number;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message: string;
}>>([]);

let notificationId = 0;

const showNotification = (type: 'success' | 'error' | 'warning' | 'info') => {
  const messages = {
    success: { title: 'Успех!', message: 'Операция выполнена успешно' },
    error: { title: 'Ошибка!', message: 'Произошла ошибка при выполнении операции' },
    warning: { title: 'Предупреждение!', message: 'Обратите внимание на это сообщение' },
    info: { title: 'Информация', message: 'Полезная информация для пользователя' }
  };

  notifications.value.push({
    id: ++notificationId,
    type,
    ...messages[type]
  });
};

const removeNotification = (id: number) => {
  const index = notifications.value.findIndex(n => n.id === id);
  if (index > -1) {
    notifications.value.splice(index, 1);
  }
};
</script>
