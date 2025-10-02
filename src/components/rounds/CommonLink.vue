<template>
  <RoundCard
    :round-id="roundId"
    :title="roundStrings.title"
    :prompt="prompt"
    :remaining-ms="remainingMs"
    test-id="common-link-container"
    @ready="handleReady"
    @submit="handleSubmit"
  >
    <template #content>
      <ul class="item-list" data-testid="items-container">
        <li v-for="item in items" :key="item" class="item-list__item">{{ item }}</li>
      </ul>

      <div class="actions-row">
        <button
          type="button"
          class="hint-button"
          v-if="hint"
          @click="toggleHint"
          data-testid="hint-button"
        >
          {{ roundStrings.askHint }}
        </button>
        <span v-if="showHint && hint" class="hint-text" data-testid="hint-display">
          <span data-testid="hint-content">{{ hint }}</span>
        </span>
      </div>
    </template>

    <template #form>
      <label class="sr-only" for="common-answer">{{ roundStrings.answerPlaceholder }}</label>
      <input
        id="common-answer"
        v-model="answer"
        type="text"
        class="round-card__input"
        :placeholder="roundStrings.answerPlaceholder"
        required
        data-testid="answer-input"
      />
    </template>
  </RoundCard>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import type { CommonLinkPayload } from '@/validators/questionSchemas';
import RoundCard from '@/components/shared/RoundCard.vue';
import { useRoundLogic } from '@/composables/useRoundLogic';

const props = defineProps<{
  roundId: string;
  payload: CommonLinkPayload;
  remainingMs?: number;
}>();

const emit = defineEmits<{
  (e: 'answerSubmit', payload: { answer: string; usedHint: boolean; roundId: string }): void;
  (e: 'ready'): void;
}>();

const { roundStrings, getLocalizedText, getLocalizedArray, handleReady } = useRoundLogic(props, 'common', emit);

const prompt = computed(() => getLocalizedText(props.payload.prompt));

const items = computed(() => getLocalizedArray(props.payload.items));

const hint = computed(() => getLocalizedText(props.payload.hint));

const answer = ref('');
const showHint = ref(false);

function toggleHint() {
  showHint.value = true;
}

function handleSubmit() {
  emit('answerSubmit', {
    answer: answer.value,
    usedHint: showHint.value,
    roundId: props.roundId,
  });
}
</script>

<style scoped>
@import '@/styles/rounds.css';
</style>
