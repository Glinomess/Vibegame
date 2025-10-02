<template>
  <div class="min-h-screen bg-dark-gradient responsive-padding">
    <div class="max-w-7xl mx-auto">
      <!-- Header -->
      <div class="text-center mb-12">
        <h1 class="responsive-heading font-game font-black mb-4">
          <span class="neon-text animate-neon-pulse">Responsive Design Demo</span>
        </h1>
        <p class="responsive-text text-white/70 mb-8">
          Демонстрация адаптивного дизайна с mobile-first подходом
        </p>
      </div>

      <!-- Responsive Grid Demo -->
      <section class="mb-16">
        <h2 class="responsive-subheading font-game font-bold mb-8 neon-text">
          Адаптивная сетка
        </h2>
        
        <!-- CSS Grid + Flexbox -->
        <div class="responsive-grid mb-8">
          <div 
            v-for="i in 8" 
            :key="i"
            class="responsive-card touch-interactive"
          >
            <div class="text-center p-4">
              <div class="w-12 h-12 bg-gradient-to-r from-neon-blue to-neon-purple rounded-full mx-auto mb-4"></div>
              <h3 class="font-semibold text-white mb-2">Карточка {{ i }}</h3>
              <p class="text-sm text-white/70">Адаптивная сетка с CSS Grid</p>
            </div>
          </div>
        </div>

        <!-- Flexible Grid -->
        <div class="flexible-grid mb-8">
          <div 
            v-for="i in 6" 
            :key="i"
            class="responsive-card touch-interactive"
          >
            <div class="text-center p-4">
              <div class="w-12 h-12 bg-gradient-to-r from-neon-pink to-neon-orange rounded-full mx-auto mb-4"></div>
              <h3 class="font-semibold text-white mb-2">Flexible {{ i }}</h3>
              <p class="text-sm text-white/70">Автоматическая подстройка</p>
            </div>
          </div>
        </div>

        <!-- Touch Grid -->
        <div class="touch-grid">
          <div 
            v-for="i in 4" 
            :key="i"
            class="responsive-card touch-interactive"
          >
            <div class="text-center p-4">
              <div class="w-12 h-12 bg-gradient-to-r from-neon-green to-neon-yellow rounded-full mx-auto mb-4"></div>
              <h3 class="font-semibold text-white mb-2">Touch {{ i }}</h3>
              <p class="text-sm text-white/70">Оптимизировано для touch</p>
            </div>
          </div>
        </div>
      </section>

      <!-- Typography Demo -->
      <section class="mb-16">
        <h2 class="responsive-subheading font-game font-bold mb-8 neon-text">
          Адаптивная типографика
        </h2>
        
        <div class="responsive-card p-8">
          <h1 class="responsive-heading font-game font-bold mb-6 neon-text">
            Заголовок H1
          </h1>
          <h2 class="responsive-subheading font-game font-semibold mb-4 text-white">
            Подзаголовок H2
          </h2>
          <p class="responsive-text text-white/90 mb-4">
            Это пример адаптивного текста, который автоматически масштабируется в зависимости от размера экрана. 
            Используется функция clamp() для плавного перехода между размерами.
          </p>
          <p class="text-fluid-sm text-white/70">
            Мелкий текст с fluid-типографикой для лучшей читаемости на всех устройствах.
          </p>
        </div>
      </section>

      <!-- Touch Optimization Demo -->
      <section class="mb-16">
        <h2 class="responsive-subheading font-game font-bold mb-8 neon-text">
          Оптимизация для touch-устройств
        </h2>
        
        <div class="responsive-card p-8">
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <!-- Touch Buttons -->
            <div class="space-y-4">
              <h3 class="font-semibold text-white mb-4">Touch-кнопки</h3>
              <button class="touch-button responsive-button w-full">
                Основная кнопка
              </button>
              <button class="touch-button responsive-button-secondary w-full">
                Вторичная кнопка
              </button>
              <button class="touch-button bg-game-success text-white w-full">
                Успех
              </button>
            </div>

            <!-- Touch Inputs -->
            <div class="space-y-4">
              <h3 class="font-semibold text-white mb-4">Touch-поля ввода</h3>
              <input 
                type="text" 
                placeholder="Введите текст"
                class="touch-input responsive-form-input"
              >
              <input 
                type="email" 
                placeholder="Email адрес"
                class="touch-input responsive-form-input"
              >
              <textarea 
                placeholder="Сообщение"
                class="touch-input responsive-form-textarea"
              ></textarea>
            </div>

            <!-- Touch Cards -->
            <div class="space-y-4">
              <h3 class="font-semibold text-white mb-4">Touch-карточки</h3>
              <div class="touch-interactive responsive-card p-4 cursor-pointer">
                <div class="flex items-center space-x-3">
                  <div class="w-10 h-10 bg-neon-blue rounded-full"></div>
                  <div>
                    <h4 class="font-medium text-white">Карточка 1</h4>
                    <p class="text-sm text-white/70">Touch-friendly</p>
                  </div>
                </div>
              </div>
              <div class="touch-interactive responsive-card p-4 cursor-pointer">
                <div class="flex items-center space-x-3">
                  <div class="w-10 h-10 bg-neon-purple rounded-full"></div>
                  <div>
                    <h4 class="font-medium text-white">Карточка 2</h4>
                    <p class="text-sm text-white/70">Минимум 44px</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Responsive Forms Demo -->
      <section class="mb-16">
        <h2 class="responsive-subheading font-game font-bold mb-8 neon-text">
          Адаптивные формы
        </h2>
        
        <div class="responsive-card p-8">
          <form class="responsive-form">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div class="responsive-form-group">
                <label class="responsive-form-label">Имя</label>
                <input 
                  type="text" 
                  class="touch-input responsive-form-input"
                  placeholder="Введите ваше имя"
                >
              </div>
              
              <div class="responsive-form-group">
                <label class="responsive-form-label">Email</label>
                <input 
                  type="email" 
                  class="touch-input responsive-form-input"
                  placeholder="your@email.com"
                >
              </div>
              
              <div class="responsive-form-group md:col-span-2">
                <label class="responsive-form-label">Сообщение</label>
                <textarea 
                  class="touch-input responsive-form-textarea"
                  placeholder="Ваше сообщение..."
                  rows="4"
                ></textarea>
              </div>
            </div>
            
            <div class="flex flex-col sm:flex-row gap-4 mt-6">
              <button type="submit" class="touch-button responsive-button flex-1">
                Отправить
              </button>
              <button type="button" class="touch-button responsive-button-secondary flex-1">
                Отмена
              </button>
            </div>
          </form>
        </div>
      </section>

      <!-- Responsive Tables Demo -->
      <section class="mb-16">
        <h2 class="responsive-subheading font-game font-bold mb-8 neon-text">
          Адаптивные таблицы
        </h2>
        
        <div class="responsive-card p-8">
          <div class="responsive-table">
            <table class="w-full">
              <thead>
                <tr class="border-b border-dark-600">
                  <th class="text-left py-3 px-4 text-white font-semibold">ID</th>
                  <th class="text-left py-3 px-4 text-white font-semibold">Название</th>
                  <th class="text-left py-3 px-4 text-white font-semibold">Статус</th>
                  <th class="text-left py-3 px-4 text-white font-semibold">Дата</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="i in 5" :key="i" class="border-b border-dark-700/50">
                  <td class="py-3 px-4 text-white/90">{{ i }}</td>
                  <td class="py-3 px-4 text-white/90">Элемент {{ i }}</td>
                  <td class="py-3 px-4">
                    <span class="px-2 py-1 bg-game-success/20 text-game-success rounded-full text-xs">
                      Активен
                    </span>
                  </td>
                  <td class="py-3 px-4 text-white/70 text-sm">
                    {{ new Date().toLocaleDateString() }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- Responsive Utilities Demo -->
      <section class="mb-16">
        <h2 class="responsive-subheading font-game font-bold mb-8 neon-text">
          Responsive утилиты
        </h2>
        
        <div class="responsive-card p-8">
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div class="text-center p-4 bg-dark-700/50 rounded-lg">
              <div class="mobile-only text-neon-blue font-semibold mb-2">📱 Mobile Only</div>
              <div class="desktop-only text-neon-purple font-semibold mb-2">💻 Desktop Only</div>
              <div class="tablet-only text-neon-pink font-semibold mb-2">📱 Tablet Only</div>
              <p class="text-sm text-white/70">Условное отображение</p>
            </div>
            
            <div class="text-center p-4 bg-dark-700/50 rounded-lg">
              <div class="touch-only text-neon-green font-semibold mb-2">👆 Touch Only</div>
              <div class="no-touch-only text-neon-yellow font-semibold mb-2">🖱️ No Touch</div>
              <p class="text-sm text-white/70">Touch detection</p>
            </div>
            
            <div class="text-center p-4 bg-dark-700/50 rounded-lg">
              <div class="responsive-padding bg-neon-blue/10 rounded">
                <p class="text-sm text-white/90">Responsive Padding</p>
              </div>
            </div>
            
            <div class="text-center p-4 bg-dark-700/50 rounded-lg">
              <div class="responsive-gap flex flex-wrap">
                <div class="w-4 h-4 bg-neon-orange rounded"></div>
                <div class="w-4 h-4 bg-neon-pink rounded"></div>
                <div class="w-4 h-4 bg-neon-green rounded"></div>
              </div>
              <p class="text-sm text-white/70 mt-2">Responsive Gap</p>
            </div>
          </div>
        </div>
      </section>

      <!-- Breakpoint Indicators -->
      <section class="mb-16">
        <h2 class="responsive-subheading font-game font-bold mb-8 neon-text">
          Индикаторы breakpoint'ов
        </h2>
        
        <div class="responsive-card p-8">
          <div class="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
            <div class="text-center p-3 bg-dark-700/50 rounded-lg">
              <div class="text-xs font-mono text-neon-blue">xs: 320px</div>
            </div>
            <div class="text-center p-3 bg-dark-700/50 rounded-lg">
              <div class="text-xs font-mono text-neon-purple">sm: 640px</div>
            </div>
            <div class="text-center p-3 bg-dark-700/50 rounded-lg">
              <div class="text-xs font-mono text-neon-pink">md: 768px</div>
            </div>
            <div class="text-center p-3 bg-dark-700/50 rounded-lg">
              <div class="text-xs font-mono text-neon-green">lg: 1024px</div>
            </div>
            <div class="text-center p-3 bg-dark-700/50 rounded-lg">
              <div class="text-xs font-mono text-neon-yellow">xl: 1280px</div>
            </div>
            <div class="text-center p-3 bg-dark-700/50 rounded-lg">
              <div class="text-xs font-mono text-neon-orange">2xl: 1536px</div>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
// This component demonstrates the responsive design system
</script>

<style scoped>
/* Additional component-specific styles if needed */
</style>
