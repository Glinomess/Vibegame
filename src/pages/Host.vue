<template>
  <section class="page">
    <h2>{{ copy.title }}</h2>
    <p>{{ copy.description }}</p>
    <ul class="checklist">
      <li v-for="task in copy.checklist" :key="task">{{ task }}</li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useCurrentMessages } from '@/i18n/locale';

const messages = useCurrentMessages();
const copy = computed(() => messages.value.hostPage);
</script>

<style scoped>
.page {
  display: grid;
  gap: 1.25rem;
  max-width: 560px;
}

.page h2 {
  margin: 0;
  font-size: 1.8rem;
  font-weight: 700;
}

.page p {
  margin: 0;
  line-height: 1.6;
  color: #cbd5f5;
}

.checklist {
  margin: 0;
  padding-left: 1.25rem;
  display: grid;
  gap: 0.5rem;
  color: rgba(248, 250, 252, 0.85);
}

.checklist li::marker {
  color: #38bdf8;
}
</style>
