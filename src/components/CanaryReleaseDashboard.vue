<template>
  <section class="dashboard-placeholder">
    <h2>Canary Release Dashboard</h2>
    <p>
      Аналитика выкатки временно недоступна. Проверьте состояние серверной части или
      обратитесь к DevOps-команде для получения актуальных метрик.
    </p>
  </section>
</template>

<script setup lang="ts">
// Placeholder component. Emits nothing for now but keeps the import stable.
</script>

<style scoped>
.dashboard-placeholder {
  display: grid;
  gap: 1rem;
  padding: 2rem;
  border-radius: 1.5rem;
  border: 1px solid rgba(34, 197, 94, 0.35);
  background: rgba(34, 197, 94, 0.12);
  color: #14532d;
}

.dashboard-placeholder h2 {
  margin: 0;
  font-size: 1.6rem;
  font-weight: 700;
}
</style>
