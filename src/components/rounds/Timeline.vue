<template>
  <section class="round-card" aria-labelledby="timeline-title">
    <header class="round-card__header">
      <h2 id="timeline-title">{{ roundStrings.title }}</h2>
      <span class="round-card__timer" v-if="remainingMs">{{ Math.ceil(remainingMs / 1000) }}s</span>
    </header>

    <p class="round-card__prompt">{{ prompt }}</p>

    <div class="instruction">{{ roundStrings.instruction }}</div>

    <ol class="timeline-list">
      <li v-for="(step, index) in orderedSteps" :key="step" class="timeline-list__item">
        <span class="timeline-list__label">{{ index + 1 }}.</span>
        <span class="timeline-list__text">{{ step }}</span>
        <span class="timeline-list__actions">
          <button
            type="button"
            class="timeline-list__button"
            @click="move(index, index - 1)"
            :disabled="index === 0"
            aria-label="Move up"
          >▲</button>
          <button
            type="button"
            class="timeline-list__button"
            @click="move(index, index + 1)"
            :disabled="index === orderedSteps.length - 1"
            aria-label="Move down"
          >▼</button>
        </span>
      </li>
    </ol>

    <button type="button" class="round-card__submit" @click="handleSubmit">{{ actions.submit }}</button>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useCurrentMessages, useLocaleStore } from '@/i18n/locale';
import type { TimelinePayload } from '@/validators/questionSchemas';
import { resolveLocalizedText } from '@/utils/i18nHelpers';

const props = defineProps<{
  roundId: string;
  payload: TimelinePayload;
  remainingMs?: number;
}>();

const emit = defineEmits<{
  (e: 'answerSubmit', payload: { order: string[]; roundId: string }): void;
  (e: 'ready'): void;
}>();

const locale = useLocaleStore();
const messages = useCurrentMessages();

const roundStrings = computed(() => messages.value.round.timeline);
const actions = computed(() => messages.value.actions);

const prompt = computed(() => resolveLocalizedText(props.payload.prompt, locale.locale));

const localizedSteps = computed(() => {
  const langSteps = props.payload.steps[locale.locale];
  if (langSteps && langSteps.length) return langSteps;
  const fallback = locale.locale === 'ru' ? props.payload.steps.en : props.payload.steps.ru;
  return fallback ?? [];
});

const orderedSteps = ref<string[]>(localizedSteps.value.slice());

onMounted(() => emit('ready'));

watch(localizedSteps, (steps) => {
  orderedSteps.value = steps.slice();
});

watch(
  () => props.roundId,
  () => {
    orderedSteps.value = localizedSteps.value.slice();
  },
);

function move(from: number, to: number) {
  if (to < 0 || to >= orderedSteps.value.length) return;
  const next = orderedSteps.value.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  orderedSteps.value = next;
}

function handleSubmit() {
  emit('answerSubmit', { order: orderedSteps.value, roundId: props.roundId });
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

.round-card__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.round-card__prompt {
  margin: 0;
  font-size: 1.2rem;
  line-height: 1.6;
}

.instruction {
  color: rgba(248, 250, 252, 0.75);
  font-size: 0.95rem;
}

.timeline-list {
  display: grid;
  gap: 0.75rem;
  list-style: none;
  padding: 0;
  margin: 0;
}

.timeline-list__item {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem 1rem;
  border-radius: 0.75rem;
  background: rgba(37, 99, 235, 0.2);
}

.timeline-list__button {
  background: rgba(248, 250, 252, 0.2);
  border: none;
  border-radius: 0.5rem;
  color: inherit;
  padding: 0.25rem 0.5rem;
  cursor: pointer;
}

.timeline-list__button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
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
</style>
