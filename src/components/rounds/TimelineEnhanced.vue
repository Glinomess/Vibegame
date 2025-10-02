<template>
  <TimelineRound
    v-bind="props"
    @answerSubmit="(payload) => emit('answerSubmit', payload)"
    @ready="() => emit('ready')"
  />
</template>

<script setup lang="ts">
import TimelineRound from './Timeline.vue';
import type { TimelinePayload } from '@/validators/questionSchemas';

type Props = {
  roundId: string;
  payload: TimelinePayload;
  remainingMs?: number;
};

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'answerSubmit', payload: { order: string[]; roundId: string }): void;
  (e: 'ready'): void;
}>();
</script>
