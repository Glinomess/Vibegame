<template>
  <div class="rounded-lg bg-white/80 p-4 shadow">
    <h3 class="text-sm font-semibold text-slate-900 mb-3">Статистика конверсии</h3>
    <div class="space-y-3">
      <div
        v-for="(step, index) in conversionSteps"
        :key="step.id"
        class="space-y-1"
      >
        <div class="flex items-center justify-between">
          <span class="text-sm font-medium text-slate-700">{{ step.title }}</span>
          <span class="text-sm font-semibold" :class="getConversionClass(step.conversion)">
            {{ step.conversion }}%
          </span>
        </div>
        <div class="w-full bg-slate-200 rounded-full h-2">
          <div
            class="h-2 rounded-full transition-all duration-500"
            :class="getBarClass(step.conversion)"
            :style="{ width: `${step.conversion}%` }"
          ></div>
        </div>
        <div class="flex justify-between text-xs text-slate-500">
          <span>{{ step.visitors }} посетителей</span>
          <span v-if="step.drop > 0" class="text-rose-600">
            -{{ step.drop }}% от предыдущего шага
          </span>
        </div>
      </div>
    </div>
    
    <!-- Overall conversion -->
    <div class="mt-4 pt-3 border-t border-slate-200">
      <div class="flex items-center justify-between">
        <span class="text-sm font-semibold text-slate-900">Общая конверсия</span>
        <span class="text-lg font-bold" :class="getOverallConversionClass()">
          {{ overallConversion }}%
        </span>
      </div>
      <div class="w-full bg-slate-200 rounded-full h-3 mt-2">
        <div
          class="h-3 rounded-full transition-all duration-500"
          :class="getOverallBarClass()"
          :style="{ width: `${overallConversion}%` }"
        ></div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

interface ConversionStep {
  id: string;
  title: string;
  visitors: number;
  conversion: number;
  drop: number;
}

interface Props {
  landingVisitors?: number;
  roomsCreated?: number;
  playersJoined?: number;
  roundsStarted?: number;
  roundsCompleted?: number;
}

const props = withDefaults(defineProps<Props>(), {
  landingVisitors: 100,
  roomsCreated: 85,
  playersJoined: 70,
  roundsStarted: 60,
  roundsCompleted: 50,
});

const conversionSteps = computed<ConversionStep[]>(() => {
  const steps = [
    {
      id: 'landing',
      title: 'Посетители',
      visitors: props.landingVisitors,
      conversion: 100,
      drop: 0
    },
    {
      id: 'room_created',
      title: 'Создали комнату',
      visitors: props.roomsCreated,
      conversion: Math.round((props.roomsCreated / props.landingVisitors) * 100),
      drop: Math.round(((props.landingVisitors - props.roomsCreated) / props.landingVisitors) * 100)
    },
    {
      id: 'players_joined',
      title: 'Присоединились',
      visitors: props.playersJoined,
      conversion: Math.round((props.playersJoined / props.landingVisitors) * 100),
      drop: Math.round(((props.roomsCreated - props.playersJoined) / props.roomsCreated) * 100)
    },
    {
      id: 'round_started',
      title: 'Начали игру',
      visitors: props.roundsStarted,
      conversion: Math.round((props.roundsStarted / props.landingVisitors) * 100),
      drop: Math.round(((props.playersJoined - props.roundsStarted) / props.playersJoined) * 100)
    },
    {
      id: 'round_completed',
      title: 'Завершили игру',
      visitors: props.roundsCompleted,
      conversion: Math.round((props.roundsCompleted / props.landingVisitors) * 100),
      drop: Math.round(((props.roundsStarted - props.roundsCompleted) / props.roundsStarted) * 100)
    }
  ];
  
  return steps;
});

const overallConversion = computed(() => {
  return Math.round((props.roundsCompleted / props.landingVisitors) * 100);
});

function getConversionClass(conversion: number) {
  if (conversion >= 80) return 'text-green-600';
  if (conversion >= 60) return 'text-yellow-600';
  return 'text-red-600';
}

function getBarClass(conversion: number) {
  if (conversion >= 80) return 'bg-green-500';
  if (conversion >= 60) return 'bg-yellow-500';
  return 'bg-red-500';
}

function getOverallConversionClass() {
  if (overallConversion.value >= 50) return 'text-green-600';
  if (overallConversion.value >= 30) return 'text-yellow-600';
  return 'text-red-600';
}

function getOverallBarClass() {
  if (overallConversion.value >= 50) return 'bg-green-500';
  if (overallConversion.value >= 30) return 'bg-yellow-500';
  return 'bg-red-500';
}
</script>
