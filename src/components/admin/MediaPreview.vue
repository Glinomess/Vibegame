<template>
  <section class="admin-widget">
    <h2>Media Preview</h2>
    <p>Preview rendering was stripped from this demo build. Restore the original component to display thumbnails and metadata.</p>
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
  border: 1px dashed rgba(59, 130, 246, 0.4);
  background: rgba(59, 130, 246, 0.08);
  color: #0f172a;
}
</style>
