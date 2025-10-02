<template>
  <RoundCard
    :round-id="roundId"
    :title="roundStrings.title"
    :prompt="prompt"
    :remaining-ms="remainingMs"
    test-id="odd-one-out-container"
    @ready="handleReady"
    @submit="handleSubmit"
  >
    <template #form>
      <div class="round-card__options" role="radiogroup">
        <label v-for="option in options" :key="option" class="round-card__option">
          <input
            type="radio"
            :value="option"
            v-model="selection"
            name="odd-option"
            required
          />
          <span>{{ option }}</span>
        </label>
      </div>

      <div class="explain" v-if="payload.reasonRequired">
        <label class="explain__label" for="odd-reason">{{ roundStrings.reasonPlaceholder }}</label>
        <textarea
          id="odd-reason"
          v-model="reason"
          rows="3"
          class="explain__textarea"
          required
        ></textarea>
      </div>
    </template>
  </RoundCard>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import type { OddOneOutPayload } from '@/validators/questionSchemas';
import RoundCard from '@/components/shared/RoundCard.vue';
import { useRoundLogic } from '@/composables/useRoundLogic';

const props = defineProps<{
  roundId: string;
  payload: OddOneOutPayload;
  remainingMs?: number;
}>();

const emit = defineEmits<{
  (e: 'answerSubmit', payload: { choice: string; reason?: string; roundId: string }): void;
  (e: 'ready'): void;
}>();

const { roundStrings, getLocalizedText, getLocalizedArray, handleReady } = useRoundLogic(props, 'odd', emit);

const prompt = computed(() => getLocalizedText(props.payload.prompt));

const options = computed(() => getLocalizedArray(props.payload.options));

const selection = ref('');
const reason = ref('');

function handleSubmit() {
  emit('answerSubmit', {
    choice: selection.value,
    reason: props.payload.reasonRequired ? reason.value : undefined,
    roundId: props.roundId,
  });
}
</script>

<style scoped>
@import '@/styles/rounds.css';
</style>
