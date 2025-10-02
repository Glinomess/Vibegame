<template>
  <div class="mx-auto max-w-xl space-y-6 rounded-xl bg-white/80 p-6 shadow">
    <h1 class="text-2xl font-bold text-slate-900">{{ i18nStore.t('room.create.title') }}</h1>
    <form class="space-y-4" @submit.prevent="onSubmit">
      <div>
        <label class="block text-sm font-medium text-slate-700" for="host-name">{{ i18nStore.t('room.create.hostName') }}</label>
        <input
          id="host-name"
          v-model="hostName"
          type="text"
          required
          :placeholder="i18nStore.t('room.create.hostNamePlaceholder')"
          class="mt-1 w-full rounded-lg border border-slate-300 px-4 py-2 text-base shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>
      <div>
        <label class="block text-sm font-medium text-slate-700" for="team-name">{{ i18nStore.t('room.create.teamName') }}</label>
        <input
          id="team-name"
          v-model="teamName"
          type="text"
          :placeholder="i18nStore.t('room.create.teamNamePlaceholder')"
          class="mt-1 w-full rounded-lg border border-slate-300 px-4 py-2 text-base shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>
      <div>
        <label class="block text-sm font-medium text-slate-700" for="locale">{{ i18nStore.t('room.create.locale') }}</label>
        <select
          id="locale"
          v-model="locale"
          class="mt-1 w-full rounded-lg border border-slate-300 px-4 py-2 text-base shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="ru">🇷🇺 Русский</option>
          <option value="en">🇺🇸 English</option>
        </select>
      </div>
      <p v-if="roomStore.error" class="text-sm text-rose-600">{{ roomStore.error }}</p>
      
      <!-- Loading indicator -->
      <div v-if="roomStore.loading" class="rounded-lg bg-blue-50 border border-blue-200 p-4">
        <div class="flex items-center space-x-2">
          <div class="animate-spin rounded-full h-4 w-4 border-2 border-blue-600 border-t-transparent"></div>
          <div>
            <p class="text-sm font-medium text-blue-800">Создание комнаты...</p>
            <p class="text-xs text-blue-600">Настраиваем игровое пространство</p>
          </div>
        </div>
      </div>
      
      <div class="flex items-center gap-3">
        <button
          type="submit"
          class="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow transition hover:bg-emerald-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed"
          :disabled="roomStore.loading"
        >
          <svg v-if="roomStore.loading" class="w-4 h-4 mr-2 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          {{ roomStore.loading ? i18nStore.t('room.create.creating') : i18nStore.t('room.create.createButton') }}
        </button>
        <RouterLink to="/" class="text-sm text-slate-500 underline">{{ i18nStore.t('common.back') }}</RouterLink>
      </div>
    </form>
    <div v-if="roomStore.room" class="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
      <p>
        {{ i18nStore.t('room.create.success', { code: roomStore.room.code }) }}
      </p>
      <p class="mt-1">{{ i18nStore.t('room.create.redirecting') }}</p>
    </div>
  </div>
</template>
<script setup lang="ts">
import { ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useRoomStore } from '@/stores/room';
import { useI18nStore } from '@/stores/i18n';

const router = useRouter();
const roomStore = useRoomStore();
const i18nStore = useI18nStore();
const hostName = ref('');
const teamName = ref('');
const locale = ref('ru');

async function onSubmit() {
  if (!hostName.value.trim()) return;
  try {
    await roomStore.createRoom({ 
      name: hostName.value.trim(), 
      teamName: teamName.value.trim() || undefined,
      locale: locale.value
    });
    if (roomStore.room) {
      await roomStore.ensureSocket();
      router.push(`/room/${roomStore.room.code}/host`);
    }
  } catch (error) {
    /* ошибка уже показана в сторе */
  }
}

watch(
  () => roomStore.room?.code,
  (code) => {
    if (code && router.currentRoute.value.path !== `/room/${code}/host`) {
      router.push(`/room/${code}/host`);
    }
  },
);
</script>

