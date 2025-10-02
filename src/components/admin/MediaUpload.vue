<template>
  <section class="admin-widget">
    <h2>Media Upload</h2>
    <p>Interactive media upload has been removed from the demo bundle. Manage assets via the backend CLI or restore the original component.</p>
    <p class="note">Expected props and events are preserved so surrounding pages continue to mount.</p>
  </section>
</template>

<script setup lang="ts">
const emit = defineEmits<{ (event: 'uploaded', asset: unknown): void }>();
const props = defineProps<Record<string, unknown>>();
void emit;
void props;
</script>

<style scoped>
.admin-widget {
  display: grid;
  gap: 1rem;
  padding: 1.5rem;
  border-radius: 1rem;
  border: 1px dashed rgba(148, 163, 184, 0.4);
  background: rgba(15, 23, 42, 0.05);
  color: #0f172a;
}

.note {
  margin: 0;
  font-size: 0.9rem;
  color: rgba(15, 23, 42, 0.7);
}
</style>
