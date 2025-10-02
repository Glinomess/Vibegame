<template>
  <section class="bg-blue-50 border border-blue-200 rounded-lg p-4" role="region" aria-labelledby="round-timer-title" aria-live="polite">
    <div class="flex items-center justify-between mb-3">
      <div>
        <h3 id="round-timer-title" class="font-medium text-blue-900">{{ t('host.roundTimer.roundActive') }}</h3>
        <p class="text-sm text-blue-700" aria-live="polite">
          {{ roundType ? getRoundTypeLabel(roundType) : t('host.roundTimer.unknownType') }}
        </p>
      </div>
      <div class="text-right">
        <div class="text-2xl font-bold text-blue-900" aria-label="Time remaining">
          {{ formatTime(Math.floor(remainingMs / 1000)) }}
        </div>
        <div class="text-xs text-blue-600" aria-label="Progress">
          {{ Math.floor(progress * 100) }}% {{ t('host.roundTimer.completed') }}
        </div>
      </div>
    </div>
    
    <!-- Progress bar -->
    <div class="w-full bg-blue-200 rounded-full h-2 mb-2" role="progressbar" :aria-valuenow="Math.floor(progress * 100)" aria-valuemin="0" aria-valuemax="100" :aria-label="`Round progress: ${Math.floor(progress * 100)}%`">
      <div 
        class="bg-blue-600 h-2 rounded-full transition-all duration-1000"
        :style="{ width: `${progress * 100}%` }"
        aria-hidden="true"
      ></div>
    </div>
    
    <!-- Server time sync indicator -->
    <div class="flex items-center justify-between text-xs text-blue-600">
      <span>{{ t('host.roundTimer.serverSync') }}</span>
      <div class="flex items-center gap-1" role="status" aria-live="polite">
        <div 
          class="h-1.5 w-1.5 rounded-full"
          :class="syncStatus === 'synced' ? 'bg-green-500' : 'bg-yellow-500'"
          aria-hidden="true"
        ></div>
        <span>{{ syncStatus === 'synced' ? t('host.roundTimer.synced') : t('host.roundTimer.syncing') }}</span>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

interface Props {
  remainingMs: number
  progress: number
  roundType?: string
  syncStatus?: 'synced' | 'syncing' | 'error'
}

const props = withDefaults(defineProps<Props>(), {
  syncStatus: 'synced'
})

const formatTime = (seconds: number): string => {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

const getRoundTypeLabel = (type: string): string => {
  const labels: Record<string, string> = {
    'BLITZ': 'Блиц',
    'FACT_MYTH': 'Факт/Миф',
    'TIMELINE': 'Временная линия',
    'ODD_ONE_OUT': 'Лишнее',
    'COMMON_LINK': 'Общая связь',
    'GEOMAP': 'Геокарта',
    'FINAL': 'Финал',
    'MELODY': 'Мелодия',
    'SCENE': 'Сцена'
  }
  return labels[type] || type
}
</script>
