<template>
  <Transition
    enter-active-class="transition-all duration-300 ease-out"
    enter-from-class="transform translate-y-full opacity-0"
    enter-to-class="transform translate-y-0 opacity-100"
    leave-active-class="transition-all duration-300 ease-in"
    leave-from-class="transform translate-y-0 opacity-100"
    leave-to-class="transform translate-y-full opacity-0"
  >
    <div
      v-if="showInstallPrompt"
      class="fixed bottom-4 left-4 right-4 z-50 bg-white border border-gray-200 rounded-lg shadow-lg p-4"
    >
      <div class="flex items-start space-x-3">
        <!-- PWA Icon -->
        <div class="flex-shrink-0">
          <div class="w-12 h-12 bg-gradient-to-br from-sky-500 to-blue-600 rounded-lg flex items-center justify-center">
            <span class="text-white font-bold text-xl">E</span>
          </div>
        </div>
        
        <!-- Content -->
        <div class="flex-1 min-w-0">
          <h3 class="text-sm font-semibold text-gray-900">Установить приложение</h3>
          <p class="text-xs text-gray-600 mt-1">
            Добавьте Эрудит-баттл на главный экран для быстрого доступа
          </p>
        </div>
        
        <!-- Actions -->
        <div class="flex-shrink-0 flex space-x-2">
          <button
            @click="installApp"
            :disabled="isInstalling"
            class="bg-sky-600 hover:bg-sky-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-medium px-3 py-1.5 rounded transition-colors"
          >
            {{ isInstalling ? 'Установка...' : 'Установить' }}
          </button>
          <button
            @click="dismissPrompt"
            class="text-gray-400 hover:text-gray-600 text-xs font-medium px-2 py-1.5 rounded transition-colors"
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';

const showInstallPrompt = ref(false);
const isInstalling = ref(false);
const deferredPrompt = ref<any>(null);

onMounted(() => {
  // Listen for the beforeinstallprompt event
  window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  
  // Check if app is already installed
  if (window.matchMedia('(display-mode: standalone)').matches) {
    // App is already installed
    return;
  }
  
  // Check if user has previously dismissed the prompt
  const dismissed = localStorage.getItem('pwa-install-dismissed');
  if (dismissed) {
    const dismissTime = parseInt(dismissed);
    const daysSinceDismiss = (Date.now() - dismissTime) / (1000 * 60 * 60 * 24);
    
    // Show prompt again after 7 days
    if (daysSinceDismiss < 7) {
      return;
    }
  }
});

onUnmounted(() => {
  window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
});

function handleBeforeInstallPrompt(event: Event) {
  // Prevent the mini-infobar from appearing on mobile
  event.preventDefault();
  
  // Stash the event so it can be triggered later
  deferredPrompt.value = event;
  
  // Show the install prompt
  showInstallPrompt.value = true;
}

async function installApp() {
  if (!deferredPrompt.value) return;
  
  isInstalling.value = true;
  
  try {
    // Show the install prompt
    deferredPrompt.value.prompt();
    
    // Wait for the user to respond to the prompt
    const { outcome } = await deferredPrompt.value.userChoice;
    
    if (outcome === 'accepted') {
      console.log('User accepted the install prompt');
    } else {
      console.log('User dismissed the install prompt');
    }
    
    // Clear the deferred prompt
    deferredPrompt.value = null;
    showInstallPrompt.value = false;
  } catch (error) {
    console.error('Error during PWA installation:', error);
  } finally {
    isInstalling.value = false;
  }
}

function dismissPrompt() {
  showInstallPrompt.value = false;
  
  // Remember that user dismissed the prompt
  localStorage.setItem('pwa-install-dismissed', Date.now().toString());
  
  // Clear the deferred prompt
  deferredPrompt.value = null;
}

// Listen for app installed event
window.addEventListener('appinstalled', () => {
  console.log('PWA was installed');
  showInstallPrompt.value = false;
  deferredPrompt.value = null;
});
</script>
