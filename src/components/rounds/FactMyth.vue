<template>
  <RoundCard
    :round-id="roundId"
    :title="roundStrings.title"
    :prompt="prompt"
    :remaining-ms="remainingMs"
    test-id="fact-myth-container"
    @ready="handleReady"
    @submit="handleSubmit"
  >
    <template #form>
      <fieldset class="switcher" role="radiogroup" data-testid="fact-myth-options">
        <legend class="sr-only">{{ roundStrings.title }}</legend>
        <label class="switcher__option">
          <input type="radio" value="fact" v-model="choice" required data-testid="fact-myth-option" />
          <span>{{ choiceLabels.fact }}</span>
        </label>
        <label class="switcher__option">
          <input type="radio" value="myth" v-model="choice" required data-testid="fact-myth-option" />
          <span>{{ choiceLabels.myth }}</span>
        </label>
      </fieldset>

      <div v-if="payload.explain" class="explain">
        <label class="explain__label" for="fact-explain" data-testid="explanation-label">{{ roundStrings.explainPlaceholder }}</label>
        <textarea
          id="fact-explain"
          v-model="explanation"
          rows="3"
          class="explain__textarea"
          data-testid="explanation-textarea"
        ></textarea>
      </div>
    </template>
  </RoundCard>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import type { FactMythPayload } from '@/validators/questionSchemas';
import RoundCard from '@/components/shared/RoundCard.vue';
import { useRoundLogic } from '@/composables/useRoundLogic';
import { useRoundI18n } from '@/composables/useI18nHelpers';

const props = defineProps<{
  roundId: string;
  payload: FactMythPayload;
  remainingMs?: number;
}>();

const emit = defineEmits<{
  (e: 'answerSubmit', payload: { choice: 'fact' | 'myth'; explanation?: string; roundId: string }): void;
  (e: 'ready'): void;
}>();

const { handleReady } = useRoundLogic(props, 'fact', emit);
const { roundMessages, getLocalizedText } = useRoundI18n('fact', 'FactMyth');

const choiceLabels = computed(() => ({ 
  fact: roundMessages.value.choiceFact, 
  myth: roundMessages.value.choiceMyth 
}));

const prompt = computed(() => getLocalizedText(props.payload.prompt));

const choice = ref<'fact' | 'myth' | ''>('');
const explanation = ref('');

function handleSubmit() {
  emit('answerSubmit', {
    choice: choice.value as 'fact' | 'myth',
    explanation: props.payload.explain ? explanation.value : undefined,
    roundId: props.roundId,
  });
}
</script>

<style scoped>
@import '@/styles/rounds.css';
</style>

