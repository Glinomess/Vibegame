<template>
  <div class="mx-auto max-w-xl space-y-6 rounded-xl bg-white/80 p-6 shadow">
    <h1 class="text-2xl font-bold text-slate-900">{{ i18nStore.t('room.join.title') }}</h1>
    <p class="text-sm text-slate-500">{{ i18nStore.t('room.join.code') }}: <span class="font-mono text-base font-semibold text-slate-900">{{ code }}</span></p>
    
    <!-- Offline indicator -->
    <div v-if="isOffline" class="rounded-lg bg-amber-50 border border-amber-200 p-4">
      <div class="flex items-center space-x-2">
        <svg class="w-5 h-5 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
        </svg>
        <div>
          <p class="text-sm font-medium text-amber-800">Офлайн режим</p>
          <p class="text-xs text-amber-700">Присоединение к комнате недоступно без подключения к интернету</p>
        </div>
      </div>
    </div>
    
    <form class="space-y-4" @submit.prevent="onSubmit">
      <div>
        <label class="block text-sm font-medium text-slate-700" for="player-name">{{ i18nStore.t('room.join.playerName') }}</label>
        <input
          id="player-name"
          v-model="playerName"
          type="text"
          required
          :disabled="isOffline"
          :placeholder="i18nStore.t('room.join.playerNamePlaceholder')"
          class="mt-1 w-full rounded-lg border border-slate-300 px-4 py-2 text-base shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
        />
      </div>
      <div>
        <label class="block text-sm font-medium text-slate-700" for="role">{{ i18nStore.t('room.join.role') }}</label>
        <select
          id="role"
          v-model="role"
          :disabled="isOffline"
          class="mt-1 w-full rounded-lg border border-slate-300 px-4 py-2 text-base shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
        >
          <option value="player">{{ i18nStore.t('room.join.rolePlayer') }}</option>
          <option value="spectator">{{ i18nStore.t('room.join.roleSpectator') }}</option>
        </select>
      </div>
      <div>
        <label class="block text-sm font-medium text-slate-700" for="team">{{ i18nStore.t('room.join.team') }}</label>
        <input
          id="team"
          v-model="teamName"
          type="text"
          :disabled="isOffline"
          :placeholder="i18nStore.t('room.join.teamPlaceholder')"
          class="mt-1 w-full rounded-lg border border-slate-300 px-4 py-2 text-base shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
        />
      </div>
      <p v-if="roomStore.error" class="text-sm text-rose-600">{{ roomStore.error }}</p>
      
      <!-- Connection status indicator -->
      <div v-if="roomStore.isJoining" class="rounded-lg bg-blue-50 border border-blue-200 p-4">
        <div class="flex items-center space-x-2">
          <div class="animate-spin rounded-full h-4 w-4 border-2 border-blue-600 border-t-transparent"></div>
          <div>
            <p class="text-sm font-medium text-blue-800">Подключение к комнате...</p>
            <p class="text-xs text-blue-600">Устанавливаем соединение с сервером</p>
          </div>
        </div>
      </div>
      
      <div class="flex items-center gap-3">
        <button
          type="submit"
          class="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow transition hover:bg-indigo-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
          :disabled="roomStore.isJoining || isOffline"
        >
          <svg v-if="isOffline" class="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
          <svg v-else-if="roomStore.isJoining" class="w-4 h-4 mr-2 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          {{ isOffline ? 'Недоступно офлайн' : (roomStore.isJoining ? i18nStore.t('room.join.joining') : i18nStore.t('room.join.joinButton')) }}
        </button>
        <RouterLink to="/" class="text-sm text-slate-500 underline">{{ i18nStore.t('common.back') }}</RouterLink>
      </div>
    </form>
  </div>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter, RouterLink } from 'vue-router';
import { useRoomStore } from '@/stores/room';
import { useI18nStore } from '@/stores/i18n';
import { setupOfflineDetection } from '@/utils/offline';

const route = useRoute();
const router = useRouter();
const roomStore = useRoomStore();
const i18nStore = useI18nStore();

// Setup offline detection
const { isOffline } = setupOfflineDetection();

const code = computed(() => String(route.params.code ?? '').toUpperCase());
const playerName = ref('');
const teamName = ref('');
const role = ref<'player' | 'spectator'>('player');

async function onSubmit() {
  if (!code.value || !playerName.value.trim() || isOffline.value) return;
  try {
    await roomStore.joinByCode({
      code: code.value,
      name: playerName.value.trim(),
      role: role.value,
      teamName: teamName.value.trim() || undefined,
    });
    if (route.query.redirect === 'host') {
      router.push(`/room/${code.value}/host`);
    } else {
      router.push(`/room/${code.value}/lobby`);
    }
  } catch (error) {
    /* ошибка уже показана в сторе */
  }
}

watch(
  () => roomStore.room?.code,
  (newCode) => {
    if (newCode && newCode === code.value && router.currentRoute.value.path !== `/room/${newCode}/lobby`) {
      router.push(`/room/${newCode}/lobby`);
    }
  },
);
</script>
