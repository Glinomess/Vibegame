<template>
  <div class="theme-switcher">
    <button
      @click="toggleTheme"
      class="theme-toggle-btn"
      :aria-label="`Switch to ${nextTheme} theme`"
      :title="`Switch to ${nextTheme} theme`"
    >
      <div class="theme-icon">
        <Transition name="theme-icon" mode="out-in">
          <component :is="currentThemeIcon" :key="currentTheme" />
        </Transition>
      </div>
      <span class="theme-label">{{ currentThemeName }}</span>
    </button>
    
    <div class="theme-options" v-if="showOptions">
      <button
        v-for="theme in themes"
        :key="theme.value"
        @click="setTheme(theme.value)"
        class="theme-option"
        :class="{ active: currentTheme === theme.value }"
        :aria-label="`Switch to ${theme.name} theme`"
      >
        <component :is="theme.icon" class="theme-option-icon" />
        <span class="theme-option-name">{{ theme.name }}</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, h } from 'vue'

// Theme icons
const DarkIcon = () => h('svg', { 
  class: 'w-5 h-5',
  fill: 'currentColor',
  viewBox: '0 0 20 20'
}, [
  h('path', {
    'fill-rule': 'evenodd',
    d: 'M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z',
    'clip-rule': 'evenodd'
  })
])

const LightIcon = () => h('svg', { 
  class: 'w-5 h-5',
  fill: 'currentColor',
  viewBox: '0 0 20 20'
}, [
  h('path', {
    'fill-rule': 'evenodd',
    d: 'M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z',
    'clip-rule': 'evenodd'
  })
])

const HighContrastIcon = () => h('svg', { 
  class: 'w-5 h-5',
  fill: 'currentColor',
  viewBox: '0 0 20 20'
}, [
  h('path', {
    'fill-rule': 'evenodd',
    d: 'M3 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z',
    'clip-rule': 'evenodd'
  })
])

const NeonIcon = () => h('svg', { 
  class: 'w-5 h-5',
  fill: 'currentColor',
  viewBox: '0 0 20 20'
}, [
  h('path', {
    'fill-rule': 'evenodd',
    d: 'M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z',
    'clip-rule': 'evenodd'
  })
])

// Theme configuration
const themes = [
  { value: 'dark', name: 'Dark', icon: DarkIcon },
  { value: 'light', name: 'Light', icon: LightIcon },
  { value: 'high-contrast', name: 'High Contrast', icon: HighContrastIcon },
  { value: 'neon', name: 'Neon', icon: NeonIcon }
]

const currentTheme = ref('dark')
const showOptions = ref(false)

// Computed properties
const currentThemeName = computed(() => {
  return themes.find(theme => theme.value === currentTheme.value)?.name || 'Dark'
})

const currentThemeIcon = computed(() => {
  return themes.find(theme => theme.value === currentTheme.value)?.icon || DarkIcon
})

const nextTheme = computed(() => {
  const currentIndex = themes.findIndex(theme => theme.value === currentTheme.value)
  const nextIndex = (currentIndex + 1) % themes.length
  return themes[nextIndex].name
})

// Theme management
const setTheme = (theme: string) => {
  currentTheme.value = theme
  document.documentElement.setAttribute('data-theme', theme)
  localStorage.setItem('theme', theme)
  showOptions.value = false
}

const toggleTheme = () => {
  const currentIndex = themes.findIndex(theme => theme.value === currentTheme.value)
  const nextIndex = (currentIndex + 1) % themes.length
  setTheme(themes[nextIndex].value)
}

// Initialize theme on mount
onMounted(() => {
  const savedTheme = localStorage.getItem('theme')
  if (savedTheme && themes.some(theme => theme.value === savedTheme)) {
    setTheme(savedTheme)
  } else {
    setTheme('dark')
  }
})
</script>

<style scoped>
.theme-switcher {
  @apply relative;
}

.theme-toggle-btn {
  @apply flex items-center gap-2 px-3 py-2 rounded-lg;
  @apply bg-dark-800/50 border border-dark-700;
  @apply text-white hover:bg-dark-700/50;
  @apply transition-all duration-300;
  @apply focus:outline-none focus:ring-2 focus:ring-neon-blue/50;
  @apply hover:scale-105 active:scale-95;
}

.theme-toggle-btn:hover {
  @apply shadow-glow;
  box-shadow: 0 0 20px rgba(0, 245, 255, 0.3);
}

.theme-icon {
  @apply w-5 h-5 flex items-center justify-center;
}

.theme-label {
  @apply text-sm font-medium;
}

.theme-options {
  @apply absolute top-full left-0 mt-2 w-48;
  @apply bg-dark-800 border border-dark-700 rounded-lg;
  @apply shadow-2xl z-50;
  @apply overflow-hidden;
}

.theme-option {
  @apply w-full flex items-center gap-3 px-4 py-3;
  @apply text-white hover:bg-dark-700/50;
  @apply transition-all duration-200;
  @apply focus:outline-none focus:bg-dark-700/50;
}

.theme-option.active {
  @apply bg-neon-blue/20 text-neon-blue;
  @apply border-l-2 border-neon-blue;
}

.theme-option-icon {
  @apply w-4 h-4;
}

.theme-option-name {
  @apply text-sm font-medium;
}

/* Theme icon transitions */
.theme-icon-enter-active,
.theme-icon-leave-active {
  transition: all 0.3s ease;
}

.theme-icon-enter-from {
  opacity: 0;
  transform: rotate(180deg) scale(0.8);
}

.theme-icon-leave-to {
  opacity: 0;
  transform: rotate(-180deg) scale(0.8);
}

/* Responsive design */
@media (max-width: 768px) {
  .theme-label {
    @apply hidden;
  }
  
  .theme-toggle-btn {
    @apply px-2 py-2;
  }
  
  .theme-options {
    @apply w-40;
  }
}

/* High contrast mode support */
@media (prefers-contrast: high) {
  .theme-toggle-btn {
    @apply border-2 border-white;
  }
  
  .theme-option {
    @apply border-b border-white/20;
  }
  
  .theme-option.active {
    @apply bg-white text-black;
    @apply border-l-4 border-white;
  }
}

/* Reduced motion support */
@media (prefers-reduced-motion: reduce) {
  .theme-toggle-btn,
  .theme-option {
    @apply transition-none;
  }
  
  .theme-icon-enter-active,
  .theme-icon-leave-active {
    transition: none;
  }
}
</style>
