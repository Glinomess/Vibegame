<template>
  <div class="mx-auto max-w-4xl space-y-6 rounded-xl bg-white/80 p-6 shadow">
    <header class="space-y-1">
      <h1 class="text-2xl font-bold text-slate-900">Игровая комната</h1>
      <p class="text-sm text-slate-600">
        Код комнаты: <span class="font-mono text-base font-semibold text-slate-900" aria-label="Код комнаты">{{ roomStore.room?.code ?? code }}</span>
      </p>
    </header>

    <section 
      class="rounded-lg border border-slate-200 bg-white p-4"
      aria-labelledby="game-section-title"
    >
      <h2 id="game-section-title" class="sr-only">Игровой процесс</h2>
      
      <div v-if="roundStore.active" class="space-y-4">
        <!-- Game state announcement for screen readers -->
        <div 
          v-if="gameStateAnnouncement" 
          class="sr-only" 
          aria-live="polite" 
          aria-atomic="true"
        >
          {{ gameStateAnnouncement }}
        </div>
        <component
          v-if="currentRoundComponent"
          :is="currentRoundComponent"
          :round-id="roundStore.active.id"
          :payload="roundStore.active.payload"
          :end-at-ms="roundStore.active?.endAtMs ?? null"
          :total-ms="roundStore.active.totalMs ?? undefined"
          :disabled="roundStore.isSubmitting || Boolean(roundStore.results)"
          @answer-submit="handleAnswer"
        />

        <div v-else-if="roundStore.active.type === 'MELODY'" class="space-y-3">
          <p class="text-sm text-slate-600">Прослушайте клип и отправьте ответ.</p>
          
          <!-- Synchronization status indicator -->
          <div 
            v-if="mediaStore.isSynchronized" 
            class="rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-800"
            role="status"
            aria-live="polite"
          >
            <div class="flex items-center gap-2">
              <div 
                class="h-2 w-2 rounded-full bg-blue-500 animate-pulse" 
                aria-hidden="true"
              ></div>
              <span>Синхронизированное воспроизведение</span>
            </div>
            <div v-if="mediaStore.scheduledPlayTime" class="mt-1 text-blue-700">
              Запуск в {{ Math.max(0, Math.round((mediaStore.scheduledPlayTime - getServerTime()) / 1000)) }}с
            </div>
          </div>
          
          <AudioPlayer 
            v-if="currentMedia" 
            :src="currentMedia.src" 
            :playing="mediaStore.playing"
            :aria-label="`Аудиофайл: мелодия`"
          />
          
          <form 
            class="flex flex-col gap-3 sm:flex-row" 
            @submit.prevent="submitTextAnswer"
            role="form"
            aria-label="Форма ответа"
          >
            <label for="text-answer" class="sr-only">Введите ваш ответ</label>
            <input
              id="text-answer"
              v-model="textAnswer"
              type="text"
              class="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="Введите ответ"
              :disabled="roundStore.isSubmitting"
              :aria-describedby="roundStore.isSubmitting ? 'submit-status' : undefined"
              aria-required="true"
            />
            <button
              type="submit"
              class="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow transition hover:bg-indigo-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
              :disabled="roundStore.isSubmitting || !textAnswer.trim()"
              :aria-describedby="roundStore.isSubmitting ? 'submit-status' : undefined"
            >
              {{ roundStore.isSubmitting ? 'Отправка…' : 'Ответить' }}
            </button>
            <div id="submit-status" class="sr-only" aria-live="polite">
              {{ roundStore.isSubmitting ? 'Отправка ответа...' : 'Ответ готов к отправке' }}
            </div>
          </form>
        </div>

        <div v-else class="text-sm text-slate-600">
          Режим пока не поддерживает интерактив — дождитесь завершения раунда.
        </div>

        <div 
          v-if="roundStore.submitError" 
          class="text-sm text-red-700 bg-red-50 px-3 py-2 rounded-lg border border-red-200"
          role="alert"
          aria-live="assertive"
        >
          {{ roundStore.submitError }}
        </div>

        <div 
          v-if="resultSummary" 
          class="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700"
          role="region"
          aria-labelledby="results-title"
        >
          <h3 id="results-title" class="font-semibold text-slate-900">Результаты раунда</h3>
          <p class="mt-1">{{ resultSummary.headline }}</p>
          <ul v-if="resultSummary.timeline" class="mt-2 space-y-1 text-xs text-slate-600">
            <li v-for="item in resultSummary.timeline" :key="item.id">
              {{ item.label }} — {{ item.year }}
            </li>
          </ul>
          <p v-if="resultSummary.explanation" class="mt-2 text-xs text-slate-600">
            {{ resultSummary.explanation }}
          </p>
        </div>
      </div>
      <div v-else class="text-sm text-slate-600" role="status" aria-live="polite">
        Ждём начала раунда ведущим.
      </div>
    </section>

    <Scoreboard />
  </div>
</template>
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useRoomStore } from '@/stores/room';
import { useRoundStore } from '@/stores/round';
import { useMediaStore } from '@/stores/media';
import { getServerTime } from '@/utils/time';
import { defineAsyncComponent } from 'vue';
import { componentCache, smartPrefetcher } from '@/utils/lazy-loading';

// Lazy load heavy components
const AudioPlayer = defineAsyncComponent(() => import('@/components/shared/AudioPlayer.vue'));
const Scoreboard = defineAsyncComponent(() => import('@/components/host/Scoreboard.vue'));

// Lazy load round components with caching
const RoundBlitz = defineAsyncComponent({
  loader: () => componentCache.get('BLITZ'),
  loadingComponent: { template: '<div class="animate-pulse bg-gray-200 h-32 rounded"></div>' },
  errorComponent: { template: '<div class="text-red-500">Failed to load round component</div>' },
  delay: 200,
  timeout: 5000
});

const RoundFactMyth = defineAsyncComponent({
  loader: () => componentCache.get('FACT_MYTH'),
  loadingComponent: { template: '<div class="animate-pulse bg-gray-200 h-32 rounded"></div>' },
  errorComponent: { template: '<div class="text-red-500">Failed to load round component</div>' },
  delay: 200,
  timeout: 5000
});

const RoundTimeline = defineAsyncComponent({
  loader: () => componentCache.get('TIMELINE'),
  loadingComponent: { template: '<div class="animate-pulse bg-gray-200 h-32 rounded"></div>' },
  errorComponent: { template: '<div class="text-red-500">Failed to load round component</div>' },
  delay: 200,
  timeout: 5000
});

const RoundOddOneOut = defineAsyncComponent({
  loader: () => componentCache.get('ODD_ONE_OUT'),
  loadingComponent: { template: '<div class="animate-pulse bg-gray-200 h-32 rounded"></div>' },
  errorComponent: { template: '<div class="text-red-500">Failed to load round component</div>' },
  delay: 200,
  timeout: 5000
});

const RoundCommonLink = defineAsyncComponent({
  loader: () => componentCache.get('COMMON_LINK'),
  loadingComponent: { template: '<div class="animate-pulse bg-gray-200 h-32 rounded"></div>' },
  errorComponent: { template: '<div class="text-red-500">Failed to load round component</div>' },
  delay: 200,
  timeout: 5000
});

const RoundGeoMap = defineAsyncComponent({
  loader: () => componentCache.get('GEOMAP'),
  loadingComponent: { template: '<div class="animate-pulse bg-gray-200 h-32 rounded"></div>' },
  errorComponent: { template: '<div class="text-red-500">Failed to load round component</div>' },
  delay: 200,
  timeout: 5000
});

const route = useRoute();
const roomStore = useRoomStore();
const roundStore = useRoundStore();
const mediaStore = useMediaStore();

const code = computed(() => String(route.params.code ?? '').toUpperCase());
const textAnswer = ref('');

const currentMedia = computed(() => mediaStore.current);

const roundComponentMap: Record<string, any> = {
  BLITZ: RoundBlitz,
  FACT_MYTH: RoundFactMyth,
  TIMELINE: RoundTimeline,
  ODD_ONE_OUT: RoundOddOneOut,
  COMMON_LINK: RoundCommonLink,
  GEOMAP: RoundGeoMap,
};

const currentRoundComponent = computed(() => {
  const type = roundStore.active?.type ?? '';
  return roundComponentMap[type] ?? null;
});

// Game state announcement for screen readers
const gameStateAnnouncement = computed(() => {
  if (!roundStore.active) return 'Ожидание начала раунда';
  if (roundStore.isSubmitting) return 'Отправка ответа';
  if (roundStore.results) return 'Раунд завершен, показаны результаты';
  return 'Раунд активен, можно отвечать';
});

const resultSummary = computed(() => {
  if (!roundStore.results?.details) return null;
  const details = roundStore.results.details as Record<string, any>;
  const type = roundStore.active?.type ?? '';
  if (type === 'BLITZ') {
    return {
      headline: 'Правильный ответ:',
      explanation: details.explanation ?? null,
      timeline: null,
    };
  }
  if (type === 'FACT_MYTH') {
    const label = details.isFact ? (details.factLabel ?? 'Факт') : (details.mythLabel ?? 'Миф');
    return {
      headline: `Верный вариант: ${label}`,
      explanation: details.explanation ?? null,
      timeline: null,
    };
  }
  if (type === 'TIMELINE') {
    const timeline = Array.isArray(details.ordered)
      ? details.ordered.map((item: any) => ({ id: String(item.id ?? ''), label: String(item.label ?? ''), year: Number(item.year ?? 0) }))
      : [];
    return {
      headline: 'Правильный порядок событий:',
      explanation: null,
      timeline,
    };
  }
  if (type === 'ODD_ONE_OUT') {
    const items = Array.isArray(details.items) ? details.items : [];
    const oddIndex = Number(details.oddIndex ?? 0);
    const oddItem = items[oddIndex] ? String(items[oddIndex]) : '';
    return {
      headline: `Лишнее слово: ${oddItem}`,
      explanation: details.explanation ?? null,
      timeline: null,
    };
  }
  if (type === 'COMMON_LINK') {
    const answer = String(details.answer ?? '');
    return {
      headline: `Правильный ответ: ${answer}`,
      explanation: details.explanation ?? null,
      timeline: null,
    };
  }
  if (type === 'GEOMAP') {
    const answer = details.answer ? `${details.answer.lat}, ${details.answer.lng}` : '';
    return {
      headline: `Правильное местоположение: ${answer}`,
      explanation: details.explanation ?? null,
      timeline: null,
    };
  }
  return null;
});

onMounted(async () => {
  if (!code.value) return;
  if (!roomStore.room || roomStore.room.code !== code.value) {
    try {
      await roomStore.fetchRoomByCode(code.value);
      await roomStore.ensureSocket();
    } catch (error) {
      /* handled */
    }
  } else {
    await roomStore.ensureSocket();
  }

  // Prefetch next round components
  if (roundStore.active?.type) {
    smartPrefetcher.recordRoundType(roundStore.active.type);
  }
});

async function handleAnswer(payload: Record<string, unknown>) {
  try {
    await roundStore.submitAnswer(payload);
  } catch (error) {
    /* handled in store */
  }
}

async function submitTextAnswer() {
  if (!textAnswer.value.trim()) return;
  try {
    await roundStore.submitAnswer({ answer: textAnswer.value.trim() });
    textAnswer.value = '';
  } catch (error) {
    /* handled */
  }
}
</script>

