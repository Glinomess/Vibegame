<template>
  <div class="mx-auto max-w-4xl space-y-6 rounded-xl bg-white/80 p-6 shadow">
    <header class="space-y-4">
      <h1 class="text-2xl font-bold text-slate-900">{{ i18nStore.t('room.lobby.title') }}</h1>
      <RoomCodeDisplay :room-code="roomStore.room?.code ?? code" />
    </header>
    
    <!-- Offline indicator -->
    <div v-if="isOffline" class="rounded-lg bg-amber-50 border border-amber-200 p-4">
      <div class="flex items-center space-x-2">
        <svg class="w-5 h-5 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
        </svg>
        <div>
          <p class="text-sm font-medium text-amber-800">Офлайн режим</p>
          <p class="text-xs text-amber-700">Некоторые функции недоступны. Требуется подключение к интернету.</p>
        </div>
      </div>
    </div>
    
    <!-- Connection status -->
    <div v-if="roomStore.loading && !isOffline" class="rounded-lg bg-blue-50 border border-blue-200 p-4">
      <div class="flex items-center space-x-2">
        <div class="animate-spin rounded-full h-4 w-4 border-2 border-blue-600 border-t-transparent"></div>
        <div>
          <p class="text-sm font-medium text-blue-800">Подключение к комнате...</p>
          <p class="text-xs text-blue-600">Пожалуйста, подождите</p>
        </div>
      </div>
    </div>
    
    <p v-else-if="roomStore.error && !isOffline" class="text-sm text-rose-600">{{ roomStore.error }}</p>
    <div v-else>
      <ul class="space-y-2">
        <li
          v-for="team in roomStore.room?.teams ?? []"
          :key="team.id"
          class="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-2"
        >
          <span class="font-medium text-slate-900">{{ team.name }}</span>
          <span class="text-sm font-semibold text-slate-600">{{ team.score }}</span>
        </li>
      </ul>
      <p v-if="!roomStore.room?.teams.length" class="text-sm text-slate-500">
        {{ isOffline ? 'Нет команд в кэше (офлайн режим)' : i18nStore.t('scoreboard.noTeams') }}
      </p>
    </div>
    
    <!-- Show cached scoreboard in offline mode -->
    <div v-if="isOffline && roomStore.room?.teams?.length" class="rounded-lg bg-blue-50 border border-blue-200 p-4">
      <h3 class="text-sm font-semibold text-blue-900 mb-2">Кэшированные данные</h3>
      <p class="text-xs text-blue-800">Отображаются сохраненные данные. Некоторые функции недоступны без подключения к интернету.</p>
    </div>
    
    <Scoreboard v-if="!isOffline" />
    
    <!-- Funnel Progress -->
    <FunnelProgress
      :current-step="currentFunnelStep"
      :room-created="!!roomStore.room"
      :players-joined="(roomStore.room?.teams?.length ?? 0) > 0"
      :round-started="false"
      :round-completed="false"
    />
    
    <div class="flex gap-3">
      <RouterLink
        :to="`/room/${code}/host`"
        class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-600 hover:border-indigo-400 hover:text-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed"
        :class="{ 'opacity-50 cursor-not-allowed': isOffline }"
      >
        <div class="flex items-center space-x-2">
          <span>{{ i18nStore.t('room.host.title') }}</span>
          <svg v-if="isOffline" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
        </div>
      </RouterLink>
      <RouterLink
        :to="`/room/${code}/play`"
        class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-600 hover:border-indigo-400 hover:text-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed"
        :class="{ 'opacity-50 cursor-not-allowed': isOffline }"
      >
        <div class="flex items-center space-x-2">
          <span>{{ i18nStore.t('room.join.rolePlayer') }}</span>
          <svg v-if="isOffline" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
        </div>
      </RouterLink>
    </div>
  </div>
</template>
<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useRoute, RouterLink } from 'vue-router';
import { useRoomStore } from '@/stores/room';
import { useI18nStore } from '@/stores/i18n';
import { setupOfflineDetection } from '@/utils/offline';
import Scoreboard from '@/components/host/Scoreboard.vue';
import FunnelProgress from '@/components/shared/FunnelProgress.vue';
import RoomCodeDisplay from '@/components/shared/RoomCodeDisplay.vue';

const route = useRoute();
const roomStore = useRoomStore();
const i18nStore = useI18nStore();

// Setup offline detection
const { isOffline } = setupOfflineDetection();

const code = computed(() => String(route.params.code ?? '').toUpperCase());

const currentFunnelStep = computed(() => {
  if (!roomStore.room) return 'room_created';
  if ((roomStore.room.teams?.length ?? 0) === 0) return 'players_joined';
  return 'round_started';
});

onMounted(async () => {
  if (!code.value) return;
  
  // Only fetch data if online
  if (!isOffline.value) {
    if (!roomStore.room || roomStore.room.code !== code.value) {
      try {
        await roomStore.fetchRoomByCode(code.value);
        await roomStore.ensureSocket();
      } catch (error) {
        /* Ошибка подключения к серверу */
      }
    } else {
      await roomStore.ensureSocket();
    }
  }
});
</script>