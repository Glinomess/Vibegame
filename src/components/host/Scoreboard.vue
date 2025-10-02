<template>
  <section 
    class="w-full rounded-xl border border-slate-200 bg-white/80 p-4 shadow-sm backdrop-blur"
    aria-labelledby="scoreboard-title"
  >
    <header class="mb-3 flex items-center justify-between">
      <h2 id="scoreboard-title" class="text-lg font-semibold text-slate-900">{{ t('scoreboard.title') }}</h2>
      <span class="text-xs uppercase tracking-wide text-slate-600" aria-live="polite">
        {{ teams.length }} / {{ roomStore.room?.teams.length ?? 0 }}
      </span>
    </header>
    <div v-if="teams.length" class="overflow-x-auto">
      <table 
        class="min-w-full divide-y divide-slate-200 text-left text-sm"
        role="table"
        :aria-label="`Таблица результатов: ${teams.length} команд`"
      >
        <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
          <tr role="row">
            <th scope="col" class="px-3 py-2" role="columnheader">#</th>
            <th scope="col" class="px-3 py-2" role="columnheader">{{ t('scoreboard.team') }}</th>
            <th scope="col" class="px-3 py-2 text-right" role="columnheader">{{ t('scoreboard.score') }}</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          <tr 
            v-for="(team, index) in teams" 
            :key="team.id" 
            class="hover:bg-indigo-50/50"
            role="row"
            :aria-label="`Команда ${team.name}, место ${index + 1}, очков ${team.score}`"
          >
            <td class="whitespace-nowrap px-3 py-2 font-semibold text-slate-600" role="cell">{{ index + 1 }}</td>
            <td class="px-3 py-2" role="cell">
              <div class="flex items-center gap-2">
                <span 
                  v-if="team.color" 
                  class="h-2.5 w-2.5 rounded-full" 
                  :style="{ backgroundColor: team.color }" 
                  aria-hidden="true"
                />
                <span class="font-medium text-slate-800">{{ team.name }}</span>
              </div>
            </td>
            <td class="whitespace-nowrap px-3 py-2 text-right font-semibold text-slate-900" role="cell">{{ team.score }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-else class="text-sm text-slate-600" role="status" aria-live="polite">
      {{ t('scoreboard.team') }} · {{ t('scoreboard.score') }}
    </p>
  </section>
</template>
<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoomStore } from '@/stores/room';
import { useScoreStore } from '@/stores/score';

const roomStore = useRoomStore();
const scoreStore = useScoreStore();
const { t } = useI18n();

const teams = computed(() => {
  const roomTeams = roomStore.room?.teams ?? [];
  return roomTeams
    .map((team) => ({
      id: team.id,
      name: team.name,
      color: team.color,
      score: scoreStore.byTeam[team.id] ?? team.score,
    }))
    .sort((a, b) => b.score - a.score);
});
</script>
