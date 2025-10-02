<template>
  <section class="page">
    <h2>{{ heading }}</h2>
    <p>{{ copy.description }}</p>
    <div class="card">
      <h3>{{ copy.codeHeading }}</h3>
      <p class="code">{{ code }}</p>
      <RouterLink :to="`/room/${code}/host`" class="btn">{{ copy.hostCta }}</RouterLink>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, RouterLink } from 'vue-router';
import { useCurrentMessages } from '@/i18n/locale';

const route = useRoute();
const code = computed(() => String(route.params.code ?? '').toUpperCase());

const messages = useCurrentMessages();
const copy = computed(() => messages.value.lobby);
const heading = computed(() => `${copy.value.title} - ${code.value}`);
</script>

<style scoped>
.page {
  display: grid;
  gap: 1.25rem;
  max-width: 560px;
}

.card {
  display: grid;
  gap: 1rem;
  padding: 1.5rem;
  border-radius: 1rem;
  background: rgba(15, 23, 42, 0.45);
  border: 1px solid rgba(148, 163, 184, 0.35);
}

.code {
  margin: 0;
  font-size: 2.5rem;
  letter-spacing: 0.4rem;
  font-weight: 700;
}

.btn {
  justify-self: start;
  padding: 0.75rem 1.5rem;
  border-radius: 0.75rem;
  border: none;
  background: #22d3ee;
  color: #0f172a;
  font-weight: 700;
  cursor: pointer;
  text-decoration: none;
}
</style>
