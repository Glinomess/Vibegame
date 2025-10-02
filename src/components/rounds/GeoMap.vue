<template>
  <section class="round-card" aria-labelledby="geomap-title" data-testid="geomap-container">
    <header class="round-card__header">
      <h2 id="geomap-title" data-testid="round-title">{{ roundStrings.title }}</h2>
      <span class="round-card__timer" v-if="remainingMs" data-testid="timer-text">{{ Math.ceil(remainingMs / 1000) }}s</span>
    </header>

    <p class="round-card__prompt" data-testid="question-text">{{ prompt }}</p>

    <div class="map-placeholder" role="img" aria-label="{{ roundStrings.instruction }}" data-testid="map-area">
      {{ roundStrings.instruction }}
    </div>

    <form @submit.prevent="handleSubmit" class="coordinate-form">
      <label class="coordinate-form__field">
        <span>Lat</span>
        <input type="number" step="0.0001" v-model.number="lat" required data-testid="lat-input" />
      </label>
      <label class="coordinate-form__field">
        <span>Lng</span>
        <input type="number" step="0.0001" v-model.number="lng" required data-testid="lng-input" />
      </label>
      <button type="submit" class="round-card__submit" data-testid="geomap-submit-button">{{ actions.submit }}</button>
    </form>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useCurrentMessages, useLocaleStore } from '@/i18n/locale';
import type { GeoMapPayload } from '@/validators/questionSchemas';
import { resolveLocalizedText } from '@/utils/i18nHelpers';

const props = defineProps<{
  roundId: string;
  payload: GeoMapPayload;
  remainingMs?: number;
}>();

const emit = defineEmits<{
  (e: 'answerSubmit', payload: { lat: number; lng: number; roundId: string }): void;
  (e: 'ready'): void;
}>();

const locale = useLocaleStore();
const messages = useCurrentMessages();

const roundStrings = computed(() => messages.value.round.geomap);
const actions = computed(() => messages.value.actions);

const prompt = computed(() => resolveLocalizedText(props.payload.prompt, locale.locale));

const lat = ref<number | null>(null);
const lng = ref<number | null>(null);

onMounted(() => emit('ready'));

watch(
  () => props.roundId,
  () => {
    lat.value = null;
    lng.value = null;
  },
);

function handleSubmit() {
  if (lat.value == null || lng.value == null) return;
  emit('answerSubmit', {
    lat: lat.value,
    lng: lng.value,
    roundId: props.roundId,
  });
}
</script>

<style scoped>
.round-card {
  display: grid;
  gap: 1rem;
  padding: 1.5rem;
  border-radius: 1rem;
  background: rgba(15, 23, 42, 0.75);
  color: #f8fafc;
}

.map-placeholder {
  display: grid;
  place-items: center;
  height: 220px;
  border-radius: 1rem;
  background: rgba(59, 130, 246, 0.2);
  color: rgba(248, 250, 252, 0.8);
  font-size: 0.95rem;
  text-align: center;
  padding: 0 1rem;
}

.coordinate-form {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  align-items: center;
}

.coordinate-form__field {
  display: grid;
  gap: 0.25rem;
  font-size: 0.9rem;
}

.coordinate-form__field input {
  padding: 0.5rem 0.75rem;
  border-radius: 0.5rem;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(15, 23, 42, 0.9);
  color: inherit;
}

.round-card__submit {
  padding: 0.65rem 1.5rem;
  border-radius: 999px;
  border: none;
  background: #38bdf8;
  color: #0f172a;
  font-weight: 700;
  cursor: pointer;
}
</style>
