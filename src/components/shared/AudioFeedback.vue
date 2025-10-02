<template>
  <!-- This component provides audio and haptic feedback for game events -->
  <div class="sr-only" aria-live="polite">
    <span v-if="announcement">{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted } from 'vue';
import { useRoundStore } from '@/stores/round';
import { useRoomStore } from '@/stores/room';

const roundStore = useRoundStore();
const roomStore = useRoomStore();

const announcement = ref('');
let audioContext: AudioContext | null = null;
let oscillator: OscillatorNode | null = null;

// Audio feedback configuration
const audioConfig = {
  enabled: true,
  volume: 0.3,
  frequencies: {
    roundStart: 800,
    roundEnd: 400,
    correctAnswer: 1000,
    wrongAnswer: 200,
    notification: 600
  }
};

// Check if audio is supported and user preferences
const isAudioSupported = ref(false);
const userPrefersAudio = ref(true);

onMounted(() => {
  // Check if Web Audio API is supported
  if (typeof window !== 'undefined' && window.AudioContext) {
    isAudioSupported.value = true;
    
    // Check user's audio preferences
    const savedPreference = localStorage.getItem('audio-feedback-enabled');
    if (savedPreference !== null) {
      userPrefersAudio.value = savedPreference === 'true';
    }
    
    // Check if user has reduced motion preference
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      userPrefersAudio.value = false;
    }
  }
});

onUnmounted(() => {
  cleanupAudio();
});

// Watch for round state changes
watch(
  () => roundStore.active,
  (newRound, oldRound) => {
    if (newRound && !oldRound) {
      // Round started
      playAudioFeedback('roundStart');
      vibrate([200, 100, 200]);
      announcement.value = 'Раунд начался';
    }
  }
);

watch(
  () => roundStore.results,
  (newResults, oldResults) => {
    if (newResults && !oldResults) {
      // Round ended
      playAudioFeedback('roundEnd');
      vibrate([300, 100, 300]);
      announcement.value = 'Раунд завершен';
    }
  }
);

watch(
  () => roundStore.submitError,
  (newError) => {
    if (newError) {
      playAudioFeedback('wrongAnswer');
      vibrate([100, 50, 100]);
      announcement.value = 'Ошибка отправки ответа';
    }
  }
);

// Audio feedback functions
function playAudioFeedback(type: keyof typeof audioConfig.frequencies) {
  if (!isAudioSupported.value || !userPrefersAudio.value) return;
  
  try {
    if (!audioContext) {
      audioContext = new AudioContext();
    }
    
    if (audioContext.state === 'suspended') {
      audioContext.resume();
    }
    
    // Clean up previous oscillator
    cleanupAudio();
    
    oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator.frequency.setValueAtTime(audioConfig.frequencies[type], audioContext.currentTime);
    oscillator.type = 'sine';
    
    gainNode.gain.setValueAtTime(0, audioContext.currentTime);
    gainNode.gain.linearRampToValueAtTime(audioConfig.volume, audioContext.currentTime + 0.01);
    gainNode.gain.linearRampToValueAtTime(0, audioContext.currentTime + 0.2);
    
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.2);
    
  } catch (error) {
    console.warn('Audio feedback failed:', error);
  }
}

function cleanupAudio() {
  if (oscillator) {
    try {
      oscillator.stop();
    } catch (e) {
      // Oscillator might already be stopped
    }
    oscillator = null;
  }
}

// Haptic feedback function
function vibrate(pattern: number[]) {
  if (typeof window !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(pattern);
    } catch (error) {
      console.warn('Vibration failed:', error);
    }
  }
}

// Expose methods for external use
defineExpose({
  playAudioFeedback,
  vibrate,
  setAudioEnabled: (enabled: boolean) => {
    userPrefersAudio.value = enabled;
    localStorage.setItem('audio-feedback-enabled', enabled.toString());
  },
  isAudioSupported: () => isAudioSupported.value,
  isAudioEnabled: () => userPrefersAudio.value
});
</script>
