<template>
  <RoundCard
    :round-id="roundId"
    :title="roundStrings.title"
    :prompt="prompt"
    :remaining-ms="remainingMs"
    test-id="scene-container"
    @ready="handleReady"
    @submit="handleSubmit"
  >
    <template #content>
      <video
        v-if="payload.clipId"
        ref="video"
        class="media-player"
        preload="auto"
        playsinline
        muted
      ></video>
      <div v-else-if="payload.stillId" class="media-still">Still: {{ payload.stillId }}</div>
    </template>

    <template #form>
      <label class="sr-only" for="scene-answer">{{ roundStrings.answerLabel }}</label>
      <input
        id="scene-answer"
        v-model="answer"
        type="text"
        class="round-card__input"
        :placeholder="roundStrings.answerLabel"
        required
      />
    </template>
  </RoundCard>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { ScenePayload } from '@/validators/questionSchemas';
import RoundCard from '@/components/shared/RoundCard.vue';
import { useRoundLogic } from '@/composables/useRoundLogic';

const props = defineProps<{
  roundId: string;
  payload: ScenePayload;
  remainingMs?: number;
}>();

const emit = defineEmits<{
  (e: 'answerSubmit', payload: { answer: string; roundId: string }): void;
  (e: 'ready'): void;
}>();

const { roundStrings, getLocalizedText, handleReady } = useRoundLogic(props, 'scene', emit);

const prompt = computed(() => getLocalizedText(props.payload.prompt));

const video = ref<HTMLVideoElement | null>(null);
const answer = ref('');

watch(
  () => props.roundId,
  () => {
    stopPlayback();
    answer.value = '';
  },
);

function stopPlayback() {
  if (!video.value) return;
  video.value.pause();
  video.value.removeAttribute('src');
  video.value.load();
}

function handleSubmit() {
  emit('answerSubmit', { answer: answer.value, roundId: props.roundId });
}
</script>

<style scoped>
@import '@/styles/rounds.css';
</style>
