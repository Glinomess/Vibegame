<template>
  <main class="min-h-screen bg-dark-gradient py-8 px-4">
    <div class="max-w-6xl mx-auto">
      <!-- Header -->
      <div class="text-center mb-12">
        <h1 class="text-5xl font-game font-black mb-4">
          <span class="neon-text animate-neon-pulse">CSS Framework Demo</span>
        </h1>
        <p class="text-xl text-white/70">
          Демонстрация возможностей Tailwind CSS в игровом интерфейсе
        </p>
      </div>

      <!-- Color Palette -->
      <section class="mb-16">
        <h2 class="text-3xl font-game font-bold mb-8 neon-text">Цветовая палитра</h2>
        
        <div class="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          <!-- Primary Colors -->
          <div class="game-card p-6">
            <h3 class="text-xl font-game font-bold mb-6 text-white">Основные цвета</h3>
            <div class="space-y-4">
              <div class="flex items-center space-x-3">
                <div class="w-12 h-12 bg-neon-blue rounded-lg"></div>
                <div>
                  <p class="text-white font-medium">Neon Blue</p>
                  <p class="text-white/60 text-sm">#00f5ff</p>
                </div>
              </div>
              <div class="flex items-center space-x-3">
                <div class="w-12 h-12 bg-neon-purple rounded-lg"></div>
                <div>
                  <p class="text-white font-medium">Neon Purple</p>
                  <p class="text-white/60 text-sm">#bf00ff</p>
                </div>
              </div>
              <div class="flex items-center space-x-3">
                <div class="w-12 h-12 bg-neon-pink rounded-lg"></div>
                <div>
                  <p class="text-white font-medium">Neon Pink</p>
                  <p class="text-white/60 text-sm">#ff0080</p>
                </div>
              </div>
            </div>
          </div>

          <!-- Game Colors -->
          <div class="game-card p-6">
            <h3 class="text-xl font-game font-bold mb-6 text-white">Игровые цвета</h3>
            <div class="space-y-4">
              <div class="flex items-center space-x-3">
                <div class="w-12 h-12 bg-game-success rounded-lg"></div>
                <div>
                  <p class="text-white font-medium">Success</p>
                  <p class="text-white/60 text-sm">#10b981</p>
                </div>
              </div>
              <div class="flex items-center space-x-3">
                <div class="w-12 h-12 bg-game-warning rounded-lg"></div>
                <div>
                  <p class="text-white font-medium">Warning</p>
                  <p class="text-white/60 text-sm">#f59e0b</p>
                </div>
              </div>
              <div class="flex items-center space-x-3">
                <div class="w-12 h-12 bg-game-error rounded-lg"></div>
                <div>
                  <p class="text-white font-medium">Error</p>
                  <p class="text-white/60 text-sm">#ef4444</p>
                </div>
              </div>
            </div>
          </div>

          <!-- Dark Colors -->
          <div class="game-card p-6">
            <h3 class="text-xl font-game font-bold mb-6 text-white">Темные цвета</h3>
            <div class="space-y-4">
              <div class="flex items-center space-x-3">
                <div class="w-12 h-12 bg-dark-900 rounded-lg"></div>
                <div>
                  <p class="text-white font-medium">Dark 900</p>
                  <p class="text-white/60 text-sm">#0f172a</p>
                </div>
              </div>
              <div class="flex items-center space-x-3">
                <div class="w-12 h-12 bg-dark-800 rounded-lg"></div>
                <div>
                  <p class="text-white font-medium">Dark 800</p>
                  <p class="text-white/60 text-sm">#1e293b</p>
                </div>
              </div>
              <div class="flex items-center space-x-3">
                <div class="w-12 h-12 bg-dark-700 rounded-lg"></div>
                <div>
                  <p class="text-white font-medium">Dark 700</p>
                  <p class="text-white/60 text-sm">#334155</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Buttons -->
      <section class="mb-16">
        <h2 class="text-3xl font-game font-bold mb-8 neon-text">Кнопки</h2>
        
        <div class="grid gap-8 md:grid-cols-2">
          <!-- Primary Buttons -->
          <div class="game-card p-6">
            <h3 class="text-xl font-game font-bold mb-6 text-white">Основные кнопки</h3>
            <div class="space-y-4">
              <button class="neon-button px-6 py-3 text-white font-semibold rounded-xl w-full">
                Neon Button
              </button>
              <button class="px-6 py-3 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 transition-colors w-full">
                Primary Button
              </button>
              <button class="px-6 py-3 border border-blue-600 text-blue-600 font-semibold rounded-xl hover:bg-blue-600 hover:text-white transition-colors w-full">
                Secondary Button
              </button>
            </div>
          </div>

          <!-- Game Buttons -->
          <div class="game-card p-6">
            <h3 class="text-xl font-game font-bold mb-6 text-white">Игровые кнопки</h3>
            <div class="space-y-4">
              <button class="px-6 py-3 bg-game-success text-white font-semibold rounded-xl hover:bg-game-success/80 transition-colors w-full">
                Success Button
              </button>
              <button class="px-6 py-3 bg-game-warning text-white font-semibold rounded-xl hover:bg-game-warning/80 transition-colors w-full">
                Warning Button
              </button>
              <button class="px-6 py-3 bg-game-error text-white font-semibold rounded-xl hover:bg-game-error/80 transition-colors w-full">
                Error Button
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  </main>
</template>

<script setup lang="ts">
// This component demonstrates the CSS framework capabilities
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
  .text-5xl {
    font-size: 2.5rem;
  }
  
  .text-3xl {
    font-size: 1.875rem;
  }
}
</style>