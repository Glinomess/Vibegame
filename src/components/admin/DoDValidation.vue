<template>
  <section class="admin-widget">
    <h2>Definition of Done</h2>
    <p>This dashboard is temporarily unavailable in the demo build. Please use server-side tools to validate release readiness.</p>
    <button type="button" class="admin-button" @click="$emit('refresh')">Refresh status</button>
  </section>
</template>

<script setup lang="ts">
// Placeholder component – retains the refresh event for compatibility.
</script>

<style scoped>
.admin-widget {
  display: grid;
  gap: 1rem;
  padding: 1.5rem;
  border-radius: 1rem;
  border: 1px solid rgba(148, 163, 184, 0.25);
  background: rgba(15, 23, 42, 0.05);
  color: #0f172a;
}

.admin-button {
  justify-self: start;
  padding: 0.65rem 1.25rem;
  border-radius: 0.75rem;
  border: none;
  background: #2563eb;
  color: #fff;
  font-weight: 600;
  cursor: pointer;
}

.admin-button:hover {
  background: #1d4ed8;
}
</style>
