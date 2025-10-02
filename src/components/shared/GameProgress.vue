<template>
  <div class="game-card p-6 relative overflow-hidden">
    <!-- Анимированный фон -->
    <div class="absolute inset-0 bg-gradient-to-r from-neon-blue/5 via-neon-purple/5 to-neon-pink/5 opacity-50"></div>
    
    <div class="relative z-10">
      <div class="flex items-center justify-between mb-4">
        <h3 class="text-lg font-semibold text-white neon-text-sm">Прогресс игры</h3>
        <div class="text-sm text-white/70 font-medium">
          {{ currentRound }} из {{ totalRounds }}
        </div>
      </div>
      
      <!-- Неоновый прогресс-бар -->
      <div class="progress-bar mb-6 relative">
        <div class="absolute inset-0 bg-dark-700 rounded-full"></div>
        <div 
          class="progress-fill h-full transition-all duration-500 ease-out relative rounded-full"
          :style="{ width: `${progressPercentage}%` }"
        >
          <!-- Неоновое свечение прогресса -->
          <div class="absolute inset-0 bg-gradient-to-r from-neon-blue to-neon-purple rounded-full"></div>
          <div class="absolute inset-0 bg-gradient-to-r from-neon-blue/50 to-neon-purple/50 rounded-full animate-pulse"></div>
        </div>
        <!-- Анимированная полоса -->
        <div 
          class="absolute top-0 left-0 h-full w-2 bg-white/30 rounded-full animate-pulse"
          :style="{ left: `${Math.max(0, progressPercentage - 2)}%` }"
        ></div>
      </div>
      
      <!-- Индикаторы раундов с неоновыми эффектами -->
      <div class="flex justify-between">
        <div 
          v-for="(round, index) in rounds" 
          :key="index"
          class="flex flex-col items-center space-y-2 group"
        >
          <div 
            class="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-300 relative"
            :class="getRoundStatusClass(index)"
          >
            <!-- Неоновое свечение для активного раунда -->
            <div 
              v-if="round?.active"
              class="absolute inset-0 rounded-full bg-neon-blue/30 animate-ping"
            ></div>
            <span class="relative z-10">{{ index + 1 }}</span>
          </div>
          <span class="text-xs text-white/60 text-center max-w-16 group-hover:text-white transition-colors duration-300">
            {{ round.name }}
          </span>
        </div>
      </div>
      
      <!-- Дополнительная информация с неоновыми акцентами -->
      <div v-if="showDetails" class="mt-6 pt-4 border-t border-dark-700">
        <div class="grid grid-cols-2 gap-4 text-sm">
          <div class="flex items-center space-x-2">
            <div class="w-2 h-2 bg-neon-blue rounded-full animate-pulse"></div>
            <span class="text-white/60">Время игры:</span>
            <span class="text-white font-semibold">{{ gameTime }}</span>
          </div>
          <div class="flex items-center space-x-2">
            <div class="w-2 h-2 bg-neon-purple rounded-full animate-pulse"></div>
            <span class="text-white/60">Следующий раунд:</span>
            <span class="text-neon-blue font-semibold neon-text-sm">{{ nextRoundName }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

interface Round {
  name: string;
  completed: boolean;
  active: boolean;
}

interface Props {
  currentRound: number;
  totalRounds: number;
  rounds: Round[];
  gameTime?: string;
  showDetails?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  gameTime: '00:00',
  showDetails: false
});

const progressPercentage = computed(() => {
  return (props.currentRound / props.totalRounds) * 100;
});

const nextRoundName = computed(() => {
  const nextRound = props.rounds.find((_, index) => index === props.currentRound);
  return nextRound?.name || 'Завершение';
});

const getRoundStatusClass = (index: number) => {
  const round = props.rounds[index];
  
  if (round?.completed) {
    return 'bg-game-success text-dark-900 shadow-glow';
  } else if (round?.active) {
    return 'bg-neon-blue text-dark-900 animate-pulse shadow-glow';
  } else {
    return 'bg-dark-700 text-white/60 border border-dark-600';
  }
};
</script>
