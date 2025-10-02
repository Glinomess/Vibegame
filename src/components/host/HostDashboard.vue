<template>
  <div class="space-y-6" role="main" aria-labelledby="dashboard-title">
    <!-- Header -->
    <header class="flex items-center justify-between">
      <div>
        <h1 id="dashboard-title" class="text-2xl font-bold text-gray-900">{{ t('host.dashboard.title') }}</h1>
        <p class="text-gray-600">{{ t('host.dashboard.description') }}</p>
      </div>
      <div class="flex items-center space-x-4">
        <div class="text-sm text-gray-500" aria-live="polite">
          {{ t('host.dashboard.playersCount') }}: <span class="font-semibold text-gray-900">{{ playerCount }}</span>
        </div>
        <ConnectionStatus 
          :status="connectionStatus"
          :show-details="true"
        />
      </div>
    </header>

    <!-- Game Controls -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <!-- Round Management -->
      <section class="lg:col-span-2 bg-white rounded-lg border p-6" aria-labelledby="round-management-title">
        <h2 id="round-management-title" class="text-lg font-medium text-gray-900 mb-4">{{ t('host.dashboard.roundManagement') }}</h2>
        
        <!-- Pack Selection -->
        <div class="mb-6">
          <label for="pack-select" class="block text-sm font-medium text-gray-700 mb-2">
            {{ t('host.dashboard.selectPack') }}
          </label>
          <select
            id="pack-select"
            v-model="selectedPackId"
            @change="handlePackChange"
            class="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
            :aria-describedby="selectedPackId ? 'pack-info' : undefined"
          >
            <option value="">{{ t('host.dashboard.selectPackPlaceholder') }}</option>
            <option
              v-for="pack in availablePacks"
              :key="pack.packId"
              :value="pack.packId"
            >
              {{ pack.name }} ({{ pack.questionCount || 0 }} {{ t('host.dashboard.question') }})
            </option>
          </select>
          <div v-if="selectedPackId" id="pack-info" class="mt-1 text-sm text-gray-600" aria-live="polite">
            {{ selectedPack?.name }} - {{ selectedPack?.questionCount || 0 }} {{ t('host.dashboard.question') }}
          </div>
        </div>

        <!-- Round Selection -->
        <div v-if="selectedPack && selectedPack.rounds && selectedPack.rounds.length > 0" class="mb-6">
          <label for="round-select" class="block text-sm font-medium text-gray-700 mb-2">
            {{ t('host.dashboard.selectRound') }}
          </label>
          <select
            id="round-select"
            v-model="selectedRoundId"
            @change="handleRoundChange"
            class="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
            data-testid="round-type-select"
          >
            <option value="">{{ t('host.dashboard.selectRoundPlaceholder') }}</option>
            <option
              v-for="round in selectedPack.rounds"
              :key="round.id"
              :value="round.id"
            >
              {{ getRoundTypeLabel(round.type) }} - {{ round.name }}
            </option>
          </select>
        </div>

        <!-- Load Questions Button -->
        <div class="mb-6">
          <button
            @click="loadQuestions"
            :disabled="!selectedPackId || isLoadingQuestions"
            class="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
            :aria-describedby="isLoadingQuestions ? 'loading-status' : undefined"
          >
            <svg v-if="isLoadingQuestions" class="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24" aria-hidden="true">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <span>{{ isLoadingQuestions ? t('host.dashboard.loading') : t('host.dashboard.loadQuestions') }}</span>
          </button>
          <div v-if="isLoadingQuestions" id="loading-status" class="sr-only" aria-live="polite">
            {{ t('accessibility.loading') }}
          </div>
        </div>

        <!-- Round Controls -->
        <div v-if="loadedQuestions.length > 0" class="space-y-4">
          <div class="flex items-center justify-between p-4 bg-gray-50 rounded-lg" role="region" aria-labelledby="current-round-title">
            <div>
              <h3 id="current-round-title" class="font-medium text-gray-900">{{ t('host.dashboard.currentRound') }}</h3>
              <p class="text-sm text-gray-600" aria-live="polite">{{ currentRound?.type || t('host.dashboard.notSelected') }}</p>
            </div>
            <div class="flex space-x-2" role="group" aria-label="Round controls">
              <button
                @click="startRound"
                :disabled="!canStartRound"
                class="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
                :aria-describedby="!canStartRound ? 'start-round-help' : undefined"
                data-testid="start-round-button"
              >
                {{ roundStore.isStarting ? t('host.dashboard.starting') : t('host.dashboard.startRound') }}
              </button>
              <button
                @click="endRound"
                :disabled="!canEndRound"
                class="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
                :aria-describedby="!canEndRound ? 'end-round-help' : undefined"
                data-testid="finish-round-button"
              >
                {{ t('host.dashboard.endRound') }}
              </button>
            </div>
            <div id="start-round-help" class="sr-only" v-if="!canStartRound">
              {{ t('accessibility.info') }}: {{ t('host.dashboard.notSelected') }}
            </div>
            <div id="end-round-help" class="sr-only" v-if="!canEndRound">
              {{ t('accessibility.info') }}: {{ t('host.dashboard.notSelected') }}
            </div>
          </div>

          <!-- Round Timer -->
          <RoundTimer
            v-if="isRoundActive"
            :remaining-ms="timeRemaining"
            :progress="roundProgress"
            :round-type="currentRoundData?.type"
            :sync-status="isConnected ? 'synced' : 'error'"
          />
        </div>

        <!-- Error Display -->
        <div v-if="error" class="mt-4 p-4 bg-red-50 border border-red-200 rounded-md" role="alert" aria-live="assertive">
          <div class="flex">
            <div class="flex-shrink-0">
              <svg class="h-5 w-5 text-red-400" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clip-rule="evenodd" />
              </svg>
            </div>
            <div class="ml-3">
              <h3 class="text-sm font-medium text-red-800">{{ t('host.dashboard.error') }}</h3>
              <div class="mt-2 text-sm text-red-700">
                <p>{{ error }}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Game Status -->
      <aside class="space-y-6">
        <!-- Teams -->
        <section class="bg-white rounded-lg border p-6" aria-labelledby="teams-title">
          <h2 id="teams-title" class="text-lg font-medium text-gray-900 mb-4">{{ t('host.dashboard.teams') }}</h2>
          <div class="space-y-3" role="list" aria-label="Team scores">
            <div
              v-for="team in roomTeams"
              :key="team.id"
              class="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
              role="listitem"
              :aria-label="`${team.name}, ${team.playerCount} players, ${team.score} points`"
            >
              <div class="flex items-center gap-2">
                <span 
                  v-if="team.color" 
                  class="h-3 w-3 rounded-full" 
                  :style="{ backgroundColor: team.color }"
                  aria-hidden="true"
                ></span>
                <div>
                  <p class="font-medium text-gray-900">{{ team.name }}</p>
                  <p class="text-sm text-gray-600">{{ team.playerCount }} {{ t('host.dashboard.playersCount') }}</p>
                </div>
              </div>
              <div class="text-2xl font-bold text-blue-600" aria-label="Score">
                {{ team.score }}
              </div>
            </div>
          </div>
        </section>

        <!-- Game Statistics -->
        <section class="bg-white rounded-lg border p-6" aria-labelledby="statistics-title">
          <h2 id="statistics-title" class="text-lg font-medium text-gray-900 mb-4">{{ t('host.dashboard.statistics') }}</h2>
          <dl class="space-y-3">
            <div class="flex justify-between">
              <dt class="text-sm text-gray-600">{{ t('host.dashboard.totalQuestions') }}:</dt>
              <dd class="font-medium text-gray-900">{{ loadedQuestions.length }}</dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-sm text-gray-600">{{ t('host.dashboard.completedRounds') }}:</dt>
              <dd class="font-medium text-gray-900">{{ completedRounds }}</dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-sm text-gray-600">{{ t('host.dashboard.gameTime') }}:</dt>
              <dd class="font-medium text-gray-900">{{ formatTime(gameTime) }}</dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-sm text-gray-600">{{ t('host.dashboard.serverTime') }}:</dt>
              <dd class="font-medium text-gray-900">{{ new Date(serverTime).toLocaleTimeString() }}</dd>
            </div>
          </dl>
        </section>
      </aside>
    </div>

    <!-- Questions List -->
    <section v-if="loadedQuestions.length > 0" class="bg-white rounded-lg border" aria-labelledby="questions-list-title">
      <header class="px-6 py-4 border-b border-gray-200">
        <h2 id="questions-list-title" class="text-lg font-medium text-gray-900">{{ t('host.dashboard.loadedQuestions') }}</h2>
      </header>
      <div class="p-6">
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" role="list" aria-label="Questions">
          <button
            v-for="(question, index) in loadedQuestions"
            :key="question.id"
            class="p-4 border rounded-lg hover:bg-gray-50 cursor-pointer text-left transition-colors"
            :class="{
              'border-blue-200 bg-blue-50': currentRound?.id === question.id,
              'border-gray-200': currentRound?.id !== question.id
            }"
            @click="selectQuestion(question)"
            role="listitem"
            :aria-current="currentRound?.id === question.id ? 'true' : undefined"
            :aria-label="`${t('host.dashboard.question')} ${index + 1}: ${getRoundTypeLabel(question.type)}, ${question.payload.prompt || t('host.dashboard.noDescription')}`"
          >
            <div class="flex items-center justify-between mb-2">
              <span class="text-sm font-medium text-gray-900">{{ t('host.dashboard.question') }} {{ index + 1 }}</span>
              <span class="text-xs px-2 py-1 bg-gray-100 text-gray-600 rounded" aria-hidden="true">
                {{ getRoundTypeLabel(question.type) }}
              </span>
            </div>
            <p class="text-sm text-gray-600 line-clamp-2">
              {{ question.payload.prompt || t('host.dashboard.noDescription') }}
            </p>
          </button>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { usePackStore } from '@/stores/pack'
import { useRoundOrchestratedStore } from '@/stores/round-orchestrated'
import { useRoomStore } from '@/stores/room'
import { useScoreStore } from '@/stores/score'
import { initWSOrchestration, addEventListener, isConnectionHealthy } from '@/utils/ws-orchestration'
import { startTimeSync, serverNow } from '@/utils/ws'
import { apiFetch } from '@/utils/api'
import type { RoundStartEvent, RoundTickEvent, RoundResultEvent, ConnectionStateEvent } from '@/types/ws-events'
import { EventPriority } from '@/types/ws-events'
import ConnectionStatus from './ConnectionStatus.vue'
import RoundTimer from './RoundTimer.vue'

const { t } = useI18n()


interface Question {
  id: string
  type: string
  payload: {
    prompt: string
  }
}

interface Team {
  id: string
  name: string
  score: number
  playerCount: number
}

// Reactive state
const selectedPackId = ref('')
const selectedRoundId = ref('')
const loadedQuestions = ref<Question[]>([])
const currentRound = ref<Question | null>(null)
const isRoundActive = ref(false)
const remainingTime = ref(0)
const gameTime = ref(0)
const completedRounds = ref(0)
const playerCount = ref(0)
const teams = ref<Team[]>([])
const isLoadingQuestions = ref(false)
const error = ref('')
const connectionStatus = ref<'connecting' | 'connected' | 'disconnected'>('disconnected')
const serverTime = ref(0)

// Stores
const packStore = usePackStore()
const roundStore = useRoundOrchestratedStore()
const roomStore = useRoomStore()
const scoreStore = useScoreStore()

// Computed
const availablePacks = computed(() => packStore.availablePacks)
const selectedPack = computed(() => packStore.selectedPack)

// WebSocket computed properties
const isConnected = computed(() => connectionStatus.value === 'connected')
const currentRoundData = computed(() => roundStore.active)
const roundProgress = computed(() => roundStore.roundProgress)
const timeRemaining = computed(() => roundStore.timeRemaining)
const canStartRound = computed(() => !isRoundActive.value && !!currentRound.value && isConnected.value)
const canEndRound = computed(() => isRoundActive.value && isConnected.value)

// Teams from room store
const roomTeams = computed(() => {
  if (!roomStore.room?.teams) return []
  return roomStore.room.teams.map(team => ({
    id: team.id,
    name: team.name,
    score: scoreStore.byTeam[team.id] ?? team.score,
    playerCount: team.participants?.length ?? 0,
    color: team.color
  }))
})

// Methods
const handlePackChange = async () => {
  if (selectedPackId.value) {
    try {
      packStore.selectPack(selectedPackId.value)
      selectedRoundId.value = ''
    } catch (err: any) {
      error.value = err.message || 'Ошибка при загрузке пака'
    }
  }
}

const handleRoundChange = () => {
  // Round selection logic
}

const loadQuestions = async () => {
  if (!selectedPackId.value) return
  
  isLoadingQuestions.value = true
  error.value = ''
  
  try {
    const params = new URLSearchParams({
      packId: selectedPackId.value,
      locale: 'ru'
    })
    
    if (selectedRoundId.value) {
      params.append('roundId', selectedRoundId.value)
    }
    
    const result = await apiFetch(`/api/questions?${params}`) as {
      questions: Question[]
    }
    
    loadedQuestions.value = result.questions
  } catch (err: any) {
    error.value = err.message || 'Ошибка при загрузке вопросов'
  } finally {
    isLoadingQuestions.value = false
  }
}

const selectQuestion = (question: Question) => {
  currentRound.value = question
}

const startRound = async () => {
  if (!currentRound.value || !isConnected.value) return
  
  try {
    await roundStore.startRound({
      type: currentRound.value.type,
      payload: currentRound.value.payload,
      durationMs: 30000, // 30 seconds
      questionId: currentRound.value.id
    })
    
    isRoundActive.value = true
    completedRounds.value++
  } catch (err: any) {
    error.value = err.message || 'Ошибка при запуске раунда'
  }
}

const endRound = async () => {
  if (!isConnected.value) return
  
  try {
    await roundStore.finishRound()
    isRoundActive.value = false
  } catch (err: any) {
    error.value = err.message || 'Ошибка при завершении раунда'
  }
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

const formatTime = (seconds: number): string => {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

// WebSocket initialization and event handlers
const initializeWebSocket = async () => {
  try {
    // Initialize WebSocket orchestration
    initWSOrchestration()
    
    // Start time synchronization
    startTimeSync()
    
    // Initialize round store
    await roundStore.initialize()
    
    // Bind event handlers
    bindWebSocketHandlers()
    
    connectionStatus.value = 'connected'
    console.log('✅ WebSocket orchestration initialized for host dashboard')
  } catch (err: any) {
    console.error('❌ Failed to initialize WebSocket:', err)
    connectionStatus.value = 'disconnected'
    error.value = 'Ошибка подключения к серверу'
  }
}

const bindWebSocketHandlers = () => {
  // Round start event
  addEventListener('round:start', (event: RoundStartEvent) => {
    console.log('🎯 Round started:', event.data)
    isRoundActive.value = true
    currentRound.value = {
      id: event.data.roundId,
      type: event.data.roundType,
      payload: event.data.payload
    }
  }, { priority: EventPriority.HIGH })

  // Round tick event
  addEventListener('round:tick', (event: RoundTickEvent) => {
    remainingTime.value = Math.max(0, event.data.remainingMs)
    serverTime.value = event.data.serverTime
  }, { priority: EventPriority.HIGH })

  // Round result event
  addEventListener('round:result', (event: RoundResultEvent) => {
    console.log('🏁 Round finished:', event.data)
    isRoundActive.value = false
    remainingTime.value = 0
    
    // Update teams scores
    event.data.teams.forEach(team => {
      scoreStore.apply(team.id, team.score - (scoreStore.byTeam[team.id] || 0))
    })
  }, { priority: EventPriority.HIGH })

  // Connection state event
  addEventListener('connection:state', (event: ConnectionStateEvent) => {
    connectionStatus.value = event.data.state === 'connected' ? 'connected' : 'disconnected'
    console.log('🔌 Connection state:', event.data.state)
  }, { priority: EventPriority.CRITICAL })
}

const updateServerTime = () => {
  serverTime.value = serverNow()
}

// Lifecycle
onMounted(async () => {
  try {
    await packStore.loadPacks()
    await initializeWebSocket()
  } catch (err: any) {
    error.value = err.message || 'Ошибка при загрузке паков'
  }
  
  // Start game timer
  const gameTimer = setInterval(() => {
    gameTime.value++
  }, 1000)
  
  // Update server time every second
  const timeInterval = setInterval(updateServerTime, 1000)
  
  onUnmounted(() => {
    clearInterval(gameTimer)
    clearInterval(timeInterval)
  })
})
</script>

<style scoped>
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border-width: 0;
}

.line-clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>