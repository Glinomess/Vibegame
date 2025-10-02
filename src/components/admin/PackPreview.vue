<template>
  <section class="admin-widget">
    <h2>Pack Preview</h2>
    <p>Question pack previews are not shipped with this trimmed frontend snapshot.</p>
  </section>
</template>

<script setup lang="ts">
const props = defineProps<Record<string, unknown>>();
void props;
</script>

<style scoped>
.admin-widget {
  display: grid;
  gap: 0.75rem;
  padding: 1.25rem;
  border-radius: 1rem;
  border: 1px dashed rgba(14, 165, 233, 0.35);
  background: rgba(14, 165, 233, 0.12);
  color: #0f172a;
}
</style>
