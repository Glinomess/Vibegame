<template>
  <section class="admin-widget">
    <h2>Media Library</h2>
    <p>Media browsing is disabled in this trimmed build. Re-enable the full component to pick assets from the catalogue.</p>
  </section>
</template>

<script setup lang="ts">
const emit = defineEmits<{ (event: 'select', asset: unknown): void }>();
const props = defineProps<Record<string, unknown>>();
void emit;
void props;
</script>

<style scoped>
.admin-widget {
  display: grid;
  gap: 0.75rem;
  padding: 1.25rem;
  border-radius: 1rem;
  border: 1px dashed rgba(148, 163, 184, 0.35);
  background: rgba(148, 163, 184, 0.08);
  color: #0f172a;
}
</style>
