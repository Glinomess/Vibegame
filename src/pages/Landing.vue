<template>
  <section class="landing">
    <h1>{{ copy.title }}</h1>
    <p>{{ copy.description }}</p>
    <div class="actions">
      <RouterLink to="/create" class="btn primary" data-testid="create-room-button">{{ copy.primaryCta }}</RouterLink>
      <RouterLink to="/room/TEST/join" class="btn" data-testid="join-room-button">{{ copy.secondaryCta }}</RouterLink>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { useCurrentMessages } from '@/i18n/locale';

const messages = useCurrentMessages();
const copy = computed(() => messages.value.landing);
</script>

<style scoped>
.landing {
  display: grid;
  gap: 1.5rem;
  max-width: 640px;
  margin: 0 auto;
}

.landing h1 {
  margin: 0;
  font-size: 2.25rem;
  font-weight: 700;
}

.landing p {
  margin: 0;
  line-height: 1.6;
  color: #cbd5f5;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.75rem 1.5rem;
  border-radius: 999px;
  border: 2px solid rgba(148, 163, 184, 0.4);
  color: #e2e8f0;
  text-decoration: none;
  font-weight: 600;
  transition: transform 0.15s ease, border-color 0.15s ease;
}

.btn:hover {
  transform: translateY(-2px);
  border-color: rgba(148, 163, 184, 0.7);
}

.btn.primary {
  background: #38bdf8;
  border-color: #38bdf8;
  color: #0f172a;
}
</style>
