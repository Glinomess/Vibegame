<template>
  <main class="min-h-screen bg-dark-gradient py-8 px-4">
    <div class="max-w-6xl mx-auto">
      <!-- Header -->
      <div class="text-center mb-12">
        <h1 class="text-5xl font-game font-black mb-4">
          <span class="neon-text animate-neon-pulse">Icon System Demo</span>
        </h1>
        <p class="text-xl text-white/70">
          Демонстрация системы иконок и их использования в интерфейсе
        </p>
      </div>

      <!-- Basic Icons -->
      <section class="mb-16">
        <h2 class="text-3xl font-game font-bold mb-8 neon-text">Базовые иконки</h2>
        
        <div class="game-card p-8">
          <div class="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-6">
            <div
              v-for="icon in basicIcons"
              :key="icon.name"
              class="flex flex-col items-center space-y-2 p-4 rounded-lg hover:bg-white/5 transition-colors"
            >
              <div class="w-12 h-12 flex items-center justify-center text-2xl">
                <component :is="icon.component" />
              </div>
              <span class="text-sm text-white/70 text-center">{{ icon.name }}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- Game Icons -->
      <section class="mb-16">
        <h2 class="text-3xl font-game font-bold mb-8 neon-text">Игровые иконки</h2>
        
        <div class="game-card p-8">
          <div class="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-6">
            <div
              v-for="icon in gameIcons"
              :key="icon.name"
              class="flex flex-col items-center space-y-2 p-4 rounded-lg hover:bg-white/5 transition-colors"
            >
              <div class="w-12 h-12 flex items-center justify-center text-2xl">
                <component :is="icon.component" />
              </div>
              <span class="text-sm text-white/70 text-center">{{ icon.name }}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- Icon Sizes -->
      <section class="mb-16">
        <h2 class="text-3xl font-game font-bold mb-8 neon-text">Размеры иконок</h2>
        
        <div class="game-card p-8">
          <div class="flex items-center justify-center space-x-8">
            <div class="flex flex-col items-center space-y-2">
              <div class="w-4 h-4 text-white">
                <svg fill="currentColor" viewBox="0 0 20 20">
                  <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
                </svg>
              </div>
              <span class="text-xs text-white/70">4x4</span>
            </div>
            
            <div class="flex flex-col items-center space-y-2">
              <div class="w-6 h-6 text-white">
                <svg fill="currentColor" viewBox="0 0 20 20">
                  <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
                </svg>
              </div>
              <span class="text-xs text-white/70">6x6</span>
            </div>
            
            <div class="flex flex-col items-center space-y-2">
              <div class="w-8 h-8 text-white">
                <svg fill="currentColor" viewBox="0 0 20 20">
                  <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
                </svg>
              </div>
              <span class="text-xs text-white/70">8x8</span>
            </div>
            
            <div class="flex flex-col items-center space-y-2">
              <div class="w-12 h-12 text-white">
                <svg fill="currentColor" viewBox="0 0 20 20">
                  <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
                </svg>
              </div>
              <span class="text-xs text-white/70">12x12</span>
            </div>
            
            <div class="flex flex-col items-center space-y-2">
              <div class="w-16 h-16 text-white">
                <svg fill="currentColor" viewBox="0 0 20 20">
                  <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
                </svg>
              </div>
              <span class="text-xs text-white/70">16x16</span>
            </div>
          </div>
        </div>
      </section>

      <!-- Icon Colors -->
      <section class="mb-16">
        <h2 class="text-3xl font-game font-bold mb-8 neon-text">Цвета иконок</h2>
        
        <div class="game-card p-8">
          <div class="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-6">
            <div class="flex flex-col items-center space-y-2">
              <div class="w-12 h-12 text-white flex items-center justify-center">
                <svg fill="currentColor" viewBox="0 0 20 20">
                  <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
                </svg>
              </div>
              <span class="text-xs text-white/70">White</span>
            </div>
            
            <div class="flex flex-col items-center space-y-2">
              <div class="w-12 h-12 text-neon-blue flex items-center justify-center">
                <svg fill="currentColor" viewBox="0 0 20 20">
                  <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
                </svg>
              </div>
              <span class="text-xs text-white/70">Neon Blue</span>
            </div>
            
            <div class="flex flex-col items-center space-y-2">
              <div class="w-12 h-12 text-neon-purple flex items-center justify-center">
                <svg fill="currentColor" viewBox="0 0 20 20">
                  <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
                </svg>
              </div>
              <span class="text-xs text-white/70">Neon Purple</span>
            </div>
            
            <div class="flex flex-col items-center space-y-2">
              <div class="w-12 h-12 text-game-success flex items-center justify-center">
                <svg fill="currentColor" viewBox="0 0 20 20">
                  <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
                </svg>
              </div>
              <span class="text-xs text-white/70">Success</span>
            </div>
            
            <div class="flex flex-col items-center space-y-2">
              <div class="w-12 h-12 text-game-warning flex items-center justify-center">
                <svg fill="currentColor" viewBox="0 0 20 20">
                  <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
                </svg>
              </div>
              <span class="text-xs text-white/70">Warning</span>
            </div>
            
            <div class="flex flex-col items-center space-y-2">
              <div class="w-12 h-12 text-game-error flex items-center justify-center">
                <svg fill="currentColor" viewBox="0 0 20 20">
                  <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
                </svg>
              </div>
              <span class="text-xs text-white/70">Error</span>
            </div>
          </div>
        </div>
      </section>

      <!-- Interactive Icons -->
      <section class="mb-16">
        <h2 class="text-3xl font-game font-bold mb-8 neon-text">Интерактивные иконки</h2>
        
        <div class="game-card p-8">
          <div class="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-6">
            <div
              v-for="icon in interactiveIcons"
              :key="icon.name"
              class="flex flex-col items-center space-y-2 p-4 rounded-lg hover:bg-white/10 transition-colors cursor-pointer group"
            >
              <div class="w-12 h-12 flex items-center justify-center text-2xl group-hover:scale-110 transition-transform">
                <component :is="icon.component" />
              </div>
              <span class="text-sm text-white/70 text-center group-hover:text-white transition-colors">{{ icon.name }}</span>
            </div>
          </div>
        </div>
  </section>
    </div>
  </main>
</template>

<script setup lang="ts">
import { defineComponent } from 'vue'

// Basic Icons
const CheckIcon = defineComponent({
  template: `
    <svg fill="currentColor" viewBox="0 0 20 20">
      <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
    </svg>
  `
})

const XIcon = defineComponent({
  template: `
    <svg fill="currentColor" viewBox="0 0 20 20">
      <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clip-rule="evenodd" />
    </svg>
  `
})

const PlusIcon = defineComponent({
  template: `
    <svg fill="currentColor" viewBox="0 0 20 20">
      <path fill-rule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clip-rule="evenodd" />
    </svg>
  `
})

const MinusIcon = defineComponent({
  template: `
    <svg fill="currentColor" viewBox="0 0 20 20">
      <path fill-rule="evenodd" d="M3 10a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z" clip-rule="evenodd" />
    </svg>
  `
})

const StarIcon = defineComponent({
  template: `
    <svg fill="currentColor" viewBox="0 0 20 20">
      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
    </svg>
  `
})

const HeartIcon = defineComponent({
  template: `
    <svg fill="currentColor" viewBox="0 0 20 20">
      <path fill-rule="evenodd" d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z" clip-rule="evenodd" />
    </svg>
  `
})

// Game Icons
const PlayIcon = defineComponent({
  template: `
    <svg fill="currentColor" viewBox="0 0 20 20">
      <path d="M8 5v10l8-5-8-5z" />
    </svg>
  `
})

const PauseIcon = defineComponent({
  template: `
    <svg fill="currentColor" viewBox="0 0 20 20">
      <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clip-rule="evenodd" />
    </svg>
  `
})

const StopIcon = defineComponent({
  template: `
    <svg fill="currentColor" viewBox="0 0 20 20">
      <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8 7a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1zm4 0a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clip-rule="evenodd" />
    </svg>
  `
})

const VolumeIcon = defineComponent({
  template: `
    <svg fill="currentColor" viewBox="0 0 20 20">
      <path fill-rule="evenodd" d="M9.383 3.076A1 1 0 0110 4v12a1 1 0 01-1.617.816L4.617 13H2a1 1 0 01-1-1V8a1 1 0 011-1h2.617l3.766-3.816A1 1 0 019.383 3.076zM14.657 2.929a1 1 0 011.414 0A9.972 9.972 0 0119 10a9.972 9.972 0 01-2.929 7.071 1 1 0 01-1.414-1.414A7.971 7.971 0 0017 10c0-2.21-.894-4.208-2.343-5.657a1 1 0 010-1.414zm-2.829 2.828a1 1 0 011.415 0A5.983 5.983 0 0115 10a5.984 5.984 0 01-1.757 4.243 1 1 0 01-1.415-1.415A3.984 3.984 0 0013 10a3.983 3.983 0 00-1.172-2.828 1 1 0 010-1.415z" clip-rule="evenodd" />
    </svg>
  `
})

const SettingsIcon = defineComponent({
  template: `
    <svg fill="currentColor" viewBox="0 0 20 20">
      <path fill-rule="evenodd" d="M11.49 3.17c-.38-1.56-2.6-1.56-2.98 0a1.532 1.532 0 01-2.286.948c-1.372-.836-2.942.734-2.106 2.106.54.886.061 2.042-.947 2.287-1.561.379-1.561 2.6 0 2.978a1.532 1.532 0 01.947 2.287c-.836 1.372.734 2.942 2.106 2.106a1.532 1.532 0 012.287.947c.379 1.561 2.6 1.561 2.978 0a1.533 1.533 0 012.287-.947c1.372.836 2.942-.734 2.106-2.106a1.533 1.533 0 01.947-2.287c1.561-.379 1.561-2.6 0-2.978a1.532 1.532 0 01-.947-2.287c.836-1.372-.734-2.942-2.106-2.106a1.532 1.532 0 01-2.287-.947zM10 13a3 3 0 100-6 3 3 0 000 6z" clip-rule="evenodd" />
    </svg>
  `
})

const TrophyIcon = defineComponent({
  template: `
    <svg fill="currentColor" viewBox="0 0 20 20">
      <path fill-rule="evenodd" d="M10 2a1 1 0 011 1v1a3 3 0 013 3v6a3 3 0 01-3 3H9a3 3 0 01-3-3V6a3 3 0 013-3V3a1 1 0 011-1zm0 2a1 1 0 00-1 1v1h2V5a1 1 0 00-1-1zM8 7a1 1 0 012 0v6a1 1 0 11-2 0V7zm4 0a1 1 0 012 0v6a1 1 0 11-2 0V7z" clip-rule="evenodd" />
    </svg>
  `
})

// Interactive Icons
const RefreshIcon = defineComponent({
  template: `
    <svg fill="currentColor" viewBox="0 0 20 20">
      <path fill-rule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clip-rule="evenodd" />
    </svg>
  `
})

const DownloadIcon = defineComponent({
  template: `
    <svg fill="currentColor" viewBox="0 0 20 20">
      <path fill-rule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clip-rule="evenodd" />
    </svg>
  `
})

const UploadIcon = defineComponent({
  template: `
    <svg fill="currentColor" viewBox="0 0 20 20">
      <path fill-rule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zM6.293 6.707a1 1 0 010-1.414l3-3a1 1 0 011.414 0l3 3a1 1 0 01-1.414 1.414L11 5.414V13a1 1 0 11-2 0V5.414L7.707 6.707a1 1 0 01-1.414 0z" clip-rule="evenodd" />
    </svg>
  `
})

const ShareIcon = defineComponent({
  template: `
    <svg fill="currentColor" viewBox="0 0 20 20">
      <path d="M15 8a3 3 0 10-2.977-2.63l-4.94 2.47a3 3 0 100 4.319l4.94 2.47a3 3 0 10.895-1.789l-4.94-2.47a3.027 3.027 0 000-.74l4.94-2.47C13.456 7.68 14.19 8 15 8z" />
    </svg>
  `
})

const CopyIcon = defineComponent({
  template: `
    <svg fill="currentColor" viewBox="0 0 20 20">
      <path d="M8 3a1 1 0 011-1h2a1 1 0 110 2H9a1 1 0 01-1-1z" />
      <path d="M6 3a2 2 0 00-2 2v11a2 2 0 002 2h8a2 2 0 002-2V5a2 2 0 00-2-2 3 3 0 01-3 3H9a3 3 0 01-3-3z" />
    </svg>
  `
})

const TrashIcon = defineComponent({
  template: `
    <svg fill="currentColor" viewBox="0 0 20 20">
      <path fill-rule="evenodd" d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z" clip-rule="evenodd" />
      <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clip-rule="evenodd" />
    </svg>
  `
})

// Icon data
const basicIcons = [
  { name: 'Check', component: CheckIcon },
  { name: 'X', component: XIcon },
  { name: 'Plus', component: PlusIcon },
  { name: 'Minus', component: MinusIcon },
  { name: 'Star', component: StarIcon },
  { name: 'Heart', component: HeartIcon }
]

const gameIcons = [
  { name: 'Play', component: PlayIcon },
  { name: 'Pause', component: PauseIcon },
  { name: 'Stop', component: StopIcon },
  { name: 'Volume', component: VolumeIcon },
  { name: 'Settings', component: SettingsIcon },
  { name: 'Trophy', component: TrophyIcon }
]

const interactiveIcons = [
  { name: 'Refresh', component: RefreshIcon },
  { name: 'Download', component: DownloadIcon },
  { name: 'Upload', component: UploadIcon },
  { name: 'Share', component: ShareIcon },
  { name: 'Copy', component: CopyIcon },
  { name: 'Trash', component: TrashIcon }
]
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