<template>
  <div class="rounded-lg bg-white/80 p-4 shadow">
    <h3 class="text-sm font-semibold text-slate-900 mb-3">Прогресс игры</h3>
    <div class="space-y-2">
      <div
        v-for="(step, index) in steps"
        :key="step.id"
        class="flex items-center space-x-3"
      >
        <div
          class="flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold"
          :class="getStepClasses(step.status, index)"
        >
          <svg v-if="step.status === 'completed'" class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
          </svg>
          <svg v-else-if="step.status === 'current'" class="h-3 w-3 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          <span v-else>{{ index + 1 }}</span>
        </div>
        <div class="flex-1">
          <p class="text-sm font-medium" :class="getTextClasses(step.status)">
            {{ step.title }}
          </p>
          <p v-if="step.description" class="text-xs text-slate-500">
            {{ step.description }}
          </p>
        </div>
        <div v-if="step.status === 'completed'" class="text-xs text-green-600 font-medium">
          ✓
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

interface FunnelStep {
  id: string;
  title: string;
  description?: string;
  status: 'pending' | 'current' | 'completed';
}

interface Props {
  currentStep: string;
  roomCreated?: boolean;
  playersJoined?: boolean;
  roundStarted?: boolean;
  roundCompleted?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  roomCreated: false,
  playersJoined: false,
  roundStarted: false,
  roundCompleted: false,
});

const steps = computed<FunnelStep[]>(() => [
  {
    id: 'landing',
    title: 'Начало',
    description: 'Выберите действие',
    status: 'completed'
  },
  {
    id: 'room_created',
    title: 'Комната создана',
    description: 'Игровое пространство готово',
    status: props.roomCreated ? 'completed' : (props.currentStep === 'room_created' ? 'current' : 'pending')
  },
  {
    id: 'players_joined',
    title: 'Игроки присоединились',
    description: 'Команды готовы к игре',
    status: props.playersJoined ? 'completed' : (props.currentStep === 'players_joined' ? 'current' : 'pending')
  },
  {
    id: 'round_started',
    title: 'Раунд начался',
    description: 'Игра в процессе',
    status: props.roundStarted ? 'completed' : (props.currentStep === 'round_started' ? 'current' : 'pending')
  },
  {
    id: 'round_completed',
    title: 'Раунд завершен',
    description: 'Результаты готовы',
    status: props.roundCompleted ? 'completed' : (props.currentStep === 'round_completed' ? 'current' : 'pending')
  }
]);

function getStepClasses(status: string, index: number) {
  switch (status) {
    case 'completed':
      return 'bg-green-100 text-green-700';
    case 'current':
      return 'bg-blue-100 text-blue-700';
    default:
      return 'bg-slate-100 text-slate-500';
  }
}

function getTextClasses(status: string) {
  switch (status) {
    case 'completed':
      return 'text-green-700';
    case 'current':
      return 'text-blue-700';
    default:
      return 'text-slate-500';
  }
}
</script>
