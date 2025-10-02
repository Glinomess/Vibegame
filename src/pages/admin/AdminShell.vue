<template>
  <section class="admin-shell">
    <header class="admin-shell__header">
      <h1>{{ adminStrings.title }}</h1>
      <p>{{ adminStrings.description }}</p>
    </header>

    <nav class="admin-shell__nav" aria-label="Admin sections">
      <RouterLink
        v-for="item in navItems"
        :key="item.to"
        :to="item.to"
        class="admin-shell__link"
      >
        {{ item.label }}
      </RouterLink>
    </nav>

    <main class="admin-shell__content">
      <RouterView />
    </main>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink, RouterView } from 'vue-router';
import { useCurrentMessages } from '@/i18n/locale';

const messages = useCurrentMessages();

const adminStrings = computed(() => messages.value.adminPage);
const navStrings = computed(() => messages.value.admin.nav);

const navItems = computed(() => [
  { to: '/admin/import', label: navStrings.value.import },
  { to: '/admin/packs', label: navStrings.value.packs },
  { to: '/admin/media', label: navStrings.value.media },
  { to: '/admin/review', label: navStrings.value.review },
]);
</script>

<style scoped>
.admin-shell {
  display: grid;
  gap: 1.5rem;
  padding: 1.5rem;
}

.admin-shell__header h1 {
  margin: 0;
  font-size: 2rem;
  font-weight: 700;
}

.admin-shell__header p {
  margin: 0.5rem 0 0;
  color: #334155;
}

.admin-shell__nav {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
}

.admin-shell__link {
  padding: 0.5rem 1rem;
  border-radius: 999px;
  text-decoration: none;
  font-weight: 600;
  color: #1e293b;
  background: rgba(14, 165, 233, 0.1);
}

.admin-shell__link.router-link-active {
  background: #38bdf8;
  color: #0f172a;
}

.admin-shell__content {
  background: rgba(15, 23, 42, 0.04);
  border-radius: 1rem;
  padding: 1.5rem;
}
</style>
