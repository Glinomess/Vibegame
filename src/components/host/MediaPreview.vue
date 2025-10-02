<template>
  <div class="rounded-xl border border-slate-200 bg-white/70 p-4 shadow-inner">
    <div v-if="asset" class="space-y-3">
      <div v-if="asset.kind === 'audio'">
        <AudioPlayer :src="asset.src" :playing="playing" />
      </div>
      <div v-else-if="asset.kind === 'video'">
        <VideoPlayer :src="asset.src" :poster="asset.poster ?? undefined" :playing="playing" />
      </div>
      <LazyImage
        v-else-if="asset.kind === 'image'"
        :src="asset.src"
        :lazy="true"
        :quality="80"
        :format="'webp'"
        image-class="max-h-64 w-full rounded-lg object-cover"
        alt="preview"
      />
      <div class="text-sm text-slate-600 space-y-1">
        <p v-if="asset.metadata?.title">Название: {{ toText(asset.metadata.title) }}</p>
        <p v-if="asset.metadata?.artist">Исполнитель: {{ toText(asset.metadata.artist) }}</p>
        <p v-if="asset.durationMs">Длительность: {{ Math.round(asset.durationMs / 1000) }} сек</p>
      </div>
    </div>
    <p v-else class="text-sm text-slate-500">Медиа не выбрано.</p>
  </div>
</template>
<script setup lang="ts">
import { computed } from 'vue';
import AudioPlayer from '@/components/shared/AudioPlayer.vue';
import VideoPlayer from '@/components/shared/VideoPlayer.vue';
import LazyImage from '@/components/shared/LazyImage.vue';

const props = defineProps<{
  asset?: {
    id: string;
    kind: 'audio' | 'video' | 'image';
    src: string;
    poster?: string | null;
    durationMs?: number | null;
    metadata?: Record<string, unknown> | null;
    playing?: boolean;
  } | null;
}>();

const playing = computed(() => Boolean(props.asset?.playing));

function toText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return String(record.ru ?? record.en ?? '');
  }
  return '';
}
</script>
