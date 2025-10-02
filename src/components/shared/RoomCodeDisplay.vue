<template>
  <div class="rounded-lg bg-gradient-to-r from-indigo-50 to-blue-50 border border-indigo-200 p-4">
    <div class="flex items-center justify-between">
      <div>
        <h3 class="text-sm font-semibold text-indigo-900 mb-1">Код комнаты</h3>
        <div class="flex items-center gap-2">
          <span class="font-mono text-2xl font-bold text-indigo-700">{{ roomCode }}</span>
          <button
            @click="copyCode"
            class="inline-flex items-center gap-1 rounded-md bg-indigo-100 px-2 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-200 transition-colors"
            :class="{ 'bg-green-100 text-green-700': copied }"
          >
            <svg v-if="!copied" class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
            <svg v-else class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
            </svg>
            {{ copied ? 'Скопировано!' : 'Копировать' }}
          </button>
        </div>
        <p class="text-xs text-indigo-600 mt-1">Поделитесь этим кодом с участниками</p>
      </div>
      <div class="text-right">
        <button
          @click="showQR = !showQR"
          class="inline-flex items-center gap-1 rounded-md bg-white px-3 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-50 transition-colors border border-indigo-200"
        >
          <svg class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
          </svg>
          QR-код
        </button>
      </div>
    </div>
    
    <!-- QR Code Modal -->
    <div v-if="showQR" class="mt-4 p-4 bg-white rounded-lg border border-indigo-200">
      <div class="text-center">
        <h4 class="text-sm font-semibold text-gray-900 mb-2">QR-код для присоединения</h4>
        <div class="inline-block p-4 bg-white border-2 border-gray-200 rounded-lg">
          <!-- Placeholder for QR code - in real implementation, use a QR code library -->
          <div class="w-32 h-32 bg-gray-100 border-2 border-dashed border-gray-300 rounded flex items-center justify-center">
            <div class="text-center">
              <svg class="w-8 h-8 mx-auto text-gray-400 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
              </svg>
              <p class="text-xs text-gray-500">QR-код</p>
              <p class="text-xs text-gray-400">{{ joinUrl }}</p>
            </div>
          </div>
        </div>
        <p class="text-xs text-gray-500 mt-2">Отсканируйте для быстрого присоединения</p>
        <button
          @click="showQR = false"
          class="mt-2 text-xs text-indigo-600 hover:text-indigo-800"
        >
          Закрыть
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';

interface Props {
  roomCode: string;
}

const props = defineProps<Props>();

const copied = ref(false);
const showQR = ref(false);

const joinUrl = computed(() => {
  return `${window.location.origin}/room/${props.roomCode}/join`;
});

async function copyCode() {
  try {
    await navigator.clipboard.writeText(props.roomCode);
    copied.value = true;
    setTimeout(() => {
      copied.value = false;
    }, 2000);
  } catch (error) {
    console.warn('Failed to copy room code:', error);
    // Fallback for older browsers
    const textArea = document.createElement('textarea');
    textArea.value = props.roomCode;
    document.body.appendChild(textArea);
    textArea.select();
    document.execCommand('copy');
    document.body.removeChild(textArea);
    copied.value = true;
    setTimeout(() => {
      copied.value = false;
    }, 2000);
  }
}
</script>
