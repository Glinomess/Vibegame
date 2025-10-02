<template>
  <section class="round-card" role="form" aria-labelledby="blitz-title" data-testid="blitz-container">
    <header class="round-card__header">
      <h2 id="blitz-title" data-testid="round-title">{{ roundStrings.title }}</h2>
      <span class="round-card__timer" v-if="remainingMs" data-testid="timer-text">{{ Math.ceil(remainingMs / 1000) }}s</span>
    </header>

    <p class="round-card__prompt" data-testid="question-text">{{ prompt }}</p>

    <form @submit.prevent="handleSubmit" class="round-card__form">
      <div v-if="options && options.length" class="round-card__options" role="radiogroup" data-testid="answer-options">
        <label v-for="option in options" :key="option" class="round-card__option">
          <input
            type="radio"
            :value="option"
            v-model="selection"
            name="blitz-option"
            required
            data-testid="answer-option"
          />
          <span>{{ option }}</span>
        </label>
      </div>

      <div v-else>
        <label class="sr-only" for="blitz-answer">{{ roundStrings.optionsLabel }}</label>
        <input
          id="blitz-answer"
          v-model="textAnswer"
          type="text"
          :placeholder="roundStrings.answerPlaceholder"
          class="round-card__input"
          required
          data-testid="answer-input"
        />
      </div>

      <button type="submit" class="round-card__submit" data-testid="submit-button">{{ actions.submit }}</button>
    </form>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useCurrentMessages, useLocaleStore } from '@/i18n/locale';
import type { BlitzPayload } from '@/validators/questionSchemas';
import { resolveLocalizedText } from '@/utils/i18nHelpers';

const props = defineProps<{
  roundId: string;
  payload: BlitzPayload;
  remainingMs?: number;
}>();

const emit = defineEmits<{
  (e: 'answerSubmit', payload: { answer: string; roundId: string }): void;
  (e: 'ready'): void;
}>();

const locale = useLocaleStore();
const messages = useCurrentMessages();

const roundStrings = computed(() => messages.value.round.blitz);
const actions = computed(() => messages.value.actions);

const prompt = computed(() => resolveLocalizedText(props.payload.prompt, locale.locale));
const options = computed(() => props.payload.options ?? []);

const textAnswer = ref('');
const selection = ref('');

onMounted(() => {
  emit('ready');
});

watch(
  () => props.roundId,
  () => {
    textAnswer.value = '';
    selection.value = '';
  },
);

function handleSubmit() {
  const answer = options.value.length ? selection.value : textAnswer.value;
  emit('answerSubmit', {
    answer,
    roundId: props.roundId,
  });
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
  gap: 1rem;
}

.round-card__prompt {
  margin: 0;
  font-size: 1.2rem;
  line-height: 1.6;
}

.round-card__options {
  display: grid;
  gap: 0.5rem;
}

.round-card__option {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem;
  border-radius: 0.75rem;
  background: rgba(30, 64, 175, 0.25);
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
