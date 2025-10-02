<template>
  <section class="round-card" aria-labelledby="final-title">
    <header class="round-card__header">
      <h2 id="final-title">{{ roundStrings.title }}</h2>
      <span class="round-card__timer" v-if="remainingMs">{{ Math.ceil(remainingMs / 1000) }}s</span>
    </header>

    <p class="round-card__prompt">{{ prompt }}</p>

    <form @submit.prevent="handleSubmit" class="round-card__form">
      <label class="stake-field">
        <span>{{ roundStrings.stakeLabel }}</span>
        <input
          type="range"
          :min="payload.minStakePct"
          :max="payload.maxStakePct"
          step="5"
          v-model.number="stake"
        />
        <span class="stake-value">{{ stake }}%</span>
      </label>

      <label class="sr-only" for="final-answer">{{ roundStrings.answerPlaceholder }}</label>
      <input
        id="final-answer"
        v-model="answer"
        type="text"
        class="round-card__input"
        :placeholder="roundStrings.answerPlaceholder"
        required
      />

      <button type="submit" class="round-card__submit">{{ actions.submit }}</button>
    </form>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useCurrentMessages, useLocaleStore } from '@/i18n/locale';
import type { FinalPayload } from '@/validators/questionSchemas';
import { resolveLocalizedText } from '@/utils/i18nHelpers';

const props = defineProps<{
  roundId: string;
  payload: FinalPayload;
  remainingMs?: number;
}>();

const emit = defineEmits<{
  (e: 'answerSubmit', payload: { stakePct: number; answer: string; roundId: string }): void;
  (e: 'ready'): void;
}>();

const locale = useLocaleStore();
const messages = useCurrentMessages();

const roundStrings = computed(() => messages.value.round.final);
const actions = computed(() => messages.value.actions);

const prompt = computed(() => resolveLocalizedText(props.payload.prompt, locale.locale));

const stake = ref(props.payload.minStakePct);
const answer = ref('');

onMounted(() => emit('ready'));

watch(
  () => props.roundId,
  () => {
    stake.value = props.payload.minStakePct;
    answer.value = '';
  },
);

function handleSubmit() {
  emit('answerSubmit', {
    stakePct: stake.value,
    answer: answer.value,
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
}

.round-card__prompt {
  margin: 0;
  font-size: 1.2rem;
  line-height: 1.6;
}

.stake-field {
  display: grid;
  gap: 0.35rem;
  font-size: 0.9rem;
}

.stake-field input[type='range'] {
  width: 100%;
}

.stake-value {
  font-weight: 600;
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
