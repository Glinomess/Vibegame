<template>
  <section class="page">
    <h2>{{ copy.title }}</h2>
    <p>{{ copy.description }}</p>
    <RouterLink to="/" class="btn">{{ copy.backCta }}</RouterLink>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { useCurrentMessages } from '@/i18n/locale';

const messages = useCurrentMessages();
const copy = computed(() => messages.value.notFound);
</script>

<style scoped>
.page {
  display: grid;
  gap: 1rem;
  text-align: center;
}

.btn {
  justify-self: center;
  padding: 0.75rem 1.5rem;
  border-radius: 0.75rem;
  border: none;
  background: #f87171;
  color: #0f172a;
  font-weight: 700;
  cursor: pointer;
  text-decoration: none;
}
</style>
