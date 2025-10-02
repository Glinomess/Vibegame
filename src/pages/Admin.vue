<template>
  <section class="page">
    <h2>{{ copy.title }}</h2>
    <p>{{ copy.description }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useCurrentMessages } from '@/i18n/locale';

const messages = useCurrentMessages();
const copy = computed(() => messages.value.adminPage);
</script>

<style scoped>
.page {
  display: grid;
  gap: 1.25rem;
  max-width: 640px;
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
</style>
