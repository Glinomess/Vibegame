<template>
  <section 
    class="round-card" 
    :role="role" 
    :aria-labelledby="titleId" 
    :data-testid="testId"
  >
    <header class="round-card__header">
      <h2 :id="titleId" :data-testid="titleTestId">{{ title }}</h2>
      <span 
        v-if="remainingMs" 
        class="round-card__timer" 
        :data-testid="timerTestId"
      >
        {{ Math.ceil(remainingMs / 1000) }}s
      </span>
    </header>

    <p class="round-card__prompt" :data-testid="promptTestId">{{ prompt }}</p>

    <slot name="content" />

    <form @submit.prevent="handleSubmit" class="round-card__form">
      <slot name="form" />
      <button type="submit" class="round-card__submit" :data-testid="submitTestId">
        {{ submitText }}
      </button>
    </form>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, watch } from 'vue';
import { useCurrentMessages } from '@/i18n/locale';

interface Props {
  roundId: string;
  title: string;
  prompt: string;
  remainingMs?: number;
  role?: string;
  testId?: string;
  titleTestId?: string;
  timerTestId?: string;
  promptTestId?: string;
  submitTestId?: string;
}

const props = withDefaults(defineProps<Props>(), {
  role: 'form',
  testId: 'round-container',
  titleTestId: 'round-title',
  timerTestId: 'timer-text',
  promptTestId: 'question-text',
  submitTestId: 'submit-button'
});

const emit = defineEmits<{
  (e: 'ready'): void;
  (e: 'submit'): void;
}>();

const messages = useCurrentMessages();
const actions = computed(() => messages.value.actions);
const submitText = computed(() => actions.value.submit);

const titleId = computed(() => `${props.testId}-title`);

onMounted(() => emit('ready'));

watch(
  () => props.roundId,
  () => {
    // Reset form state when round changes
    emit('submit');
  },
);

function handleSubmit() {
  emit('submit');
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
