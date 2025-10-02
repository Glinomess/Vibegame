<template>
  <div class="mx-auto max-w-5xl space-y-6 p-4">
    <header class="rounded-xl bg-white/80 p-4 shadow">
      <h1 class="text-2xl font-bold text-slate-900">{{ i18nStore.t('room.host.title') }}</h1>
      <p class="text-sm text-slate-500">{{ i18nStore.t('room.host.roomCode') }}: <span class="font-mono text-base font-semibold text-slate-900">{{ roomStore.room?.code ?? code }}</span></p>
    </header>
    <p v-if="roomStore.error" class="text-sm text-rose-600">{{ roomStore.error }}</p>
    <HostDashboard v-if="roomStore.room" />
  </div>
</template>
<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { useRoomStore } from '@/stores/room';
import { useQuestionStore } from '@/stores/questions';
import { useI18nStore } from '@/stores/i18n';
import HostDashboard from '@/components/host/HostDashboard.vue';

const route = useRoute();
const roomStore = useRoomStore();
const questionStore = useQuestionStore();
const i18nStore = useI18nStore();
const code = computed(() => String(route.params.code ?? '').toUpperCase());

onMounted(async () => {
  await questionStore.ensureTypes(['BLITZ', 'FACT_MYTH', 'TIMELINE', 'MELODY']);
  if (!code.value) return;
  if (!roomStore.room || roomStore.room.code !== code.value) {
    try {
      await roomStore.fetchRoomByCode(code.value);
    } catch (error) {
      return;
    }
  }
  await roomStore.ensureSocket();
});
</script>
