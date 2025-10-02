<template>
  <section class="round-card" aria-labelledby="melody-title" data-testid="round-melody">
    <header class="round-card__header">
      <h2 id="melody-title" data-testid="round-title">{{ roundStrings.title }}</h2>
      <span class="round-card__timer" v-if="remainingMs" data-testid="timer-text">{{ Math.ceil(remainingMs / 1000) }}s</span>
    </header>

    <p class="round-card__prompt" data-testid="question-text">{{ prompt }}</p>

    <audio ref="player" class="sr-only" preload="auto" data-testid="audio-player"></audio>

    <div class="audio-controls">
      <button type="button" class="audio-button" @click="playClip" :disabled="isPlaying" data-testid="play-button">
        {{ roundStrings.listen }}
      </button>
      <button type="button" class="audio-button" @click="stopClip" v-if="isPlaying" data-testid="pause-button">
        {{ roundStrings.pause || 'Pause' }}
      </button>
    </div>

    <div class="volume-controls" v-if="player">
      <input 
        type="range" 
        min="0" 
        max="100" 
        :value="volume" 
        @input="setVolume"
        data-testid="volume-slider"
        class="volume-slider"
      />
    </div>

    <form @submit.prevent="handleSubmit" class="round-card__form">
      <div class="melody-inputs">
        <label class="sr-only" for="melody-title-input">{{ roundStrings.titleLabel || 'Song Title' }}</label>
        <input
          id="melody-title-input"
          v-model="titleAnswer"
          type="text"
          class="round-card__input"
          :placeholder="roundStrings.titleLabel || 'Song Title'"
          required
          data-testid="melody-title-input"
        />
        <label class="sr-only" for="melody-artist-input">{{ roundStrings.artistLabel || 'Artist' }}</label>
        <input
          id="melody-artist-input"
          v-model="artistAnswer"
          type="text"
          class="round-card__input"
          :placeholder="roundStrings.artistLabel || 'Artist'"
          required
          data-testid="melody-artist-input"
        />
      </div>
      <button type="submit" class="round-card__submit" data-testid="melody-submit-button">{{ actions.submit }}</button>
    </form>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useCurrentMessages, useLocaleStore } from '@/i18n/locale';
import type { MelodyPayload } from '@/validators/questionSchemas';
import { resolveLocalizedText } from '@/utils/i18nHelpers';

const props = defineProps<{
  roundId: string;
  payload: MelodyPayload;
  remainingMs?: number;
}>();

const emit = defineEmits<{
  (e: 'answerSubmit', payload: { answer: string; roundId: string }): void;
  (e: 'ready'): void;
}>();

const locale = useLocaleStore();
const messages = useCurrentMessages();

const roundStrings = computed(() => messages.value.round.melody);
const actions = computed(() => messages.value.actions);

const prompt = computed(() => resolveLocalizedText(props.payload.prompt, locale.locale));

const player = ref<HTMLAudioElement | null>(null);
const isPlaying = ref(false);
const titleAnswer = ref('');
const artistAnswer = ref('');
const volume = ref(50);

onMounted(() => emit('ready'));

watch(
  () => props.roundId,
  () => {
    titleAnswer.value = '';
    artistAnswer.value = '';
    stopClip();
  },
);

function playClip() {
  if (!player.value) return;
  isPlaying.value = true;
  player.value.currentTime = 0;
  player.value.volume = volume.value / 100;
  player.value.play().finally(() => {
    isPlaying.value = false;
  });
}

function stopClip() {
  if (!player.value) return;
  player.value.pause();
  player.value.currentTime = 0;
  isPlaying.value = false;
}

function setVolume(event: Event) {
  const target = event.target as HTMLInputElement;
  volume.value = parseInt(target.value);
  if (player.value) {
    player.value.volume = volume.value / 100;
  }
}

function handleSubmit() {
  const answer = `${titleAnswer.value} - ${artistAnswer.value}`;
  emit('answerSubmit', { answer, roundId: props.roundId });
}
</script>

<style scoped>
.round-card {
  display: grid;
  gap: 1rem;
  padding: 1.5rem;
  border-radius: 1rem;
  background: rgba(15, 23, 42, 0.75);
  color: #f8fafc;
}

.audio-controls {
  display: flex;
  gap: 1rem;
}

.audio-button {
  padding: 0.65rem 1.5rem;
  border-radius: 999px;
  border: none;
  background: #38bdf8;
  color: #0f172a;
  font-weight: 700;
  cursor: pointer;
}

.audio-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.volume-controls {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.volume-slider {
  width: 100px;
  height: 4px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.2);
  outline: none;
  cursor: pointer;
}

.volume-slider::-webkit-slider-thumb {
  appearance: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #38bdf8;
  cursor: pointer;
}

.melody-inputs {
  display: grid;
  gap: 1rem;
}

.round-card__input {
  width: 100%;
  padding: 0.75rem 1rem;
  border-radius: 0.75rem;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(15, 23, 42, 0.9);
  color: inherit;
}

.round-card__submit {
  justify-self: start;
  padding: 0.65rem 1.5rem;
  border-radius: 999px;
  border: none;
  background: #38bdf8;
  color: #0f172a;
  font-weight: 700;
  cursor: pointer;
}

.round-card__timer {
  font-size: 0.9rem;
  color: rgba(248, 250, 252, 0.7);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  border: 0;
}
</style>
