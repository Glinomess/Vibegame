<template>
  <div class="app-shell">
    <header class="app-header">
      <div class="header-top">
        <h1 class="app-title">{{ appStrings.title }}</h1>
        <div class="locale-toggle" role="group" aria-label="{{ appStrings.toggleLabel }}">
          <span class="toggle-label">{{ appStrings.toggleLabel }}:</span>
          <button
            type="button"
            class="toggle-btn"
            :class="{ active: locale.isEn }"
            @click="locale.setLocale('en')"
          >
            EN · {{ appStrings.locales.en }}
          </button>
          <button
            type="button"
            class="toggle-btn"
            :class="{ active: locale.isRu }"
            @click="locale.setLocale('ru')"
          >
            RU · {{ appStrings.locales.ru }}
          </button>
        </div>
      </div>
      <nav class="app-nav">
        <RouterLink to="/">{{ navLabels.home }}</RouterLink>
        <RouterLink to="/create">{{ navLabels.create }}</RouterLink>
        <RouterLink to="/admin">{{ navLabels.admin }}</RouterLink>
      </nav>
    </header>
    <main class="app-content">
      <RouterView />
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { RouterLink, RouterView } from 'vue-router';
import { useLocaleStore, useCurrentMessages } from '@/i18n/locale';

const locale = useLocaleStore();
const messages = useCurrentMessages();

const appStrings = computed(() => messages.value.app);
const navLabels = computed(() => messages.value.nav);

onMounted(() => {
  locale.initialize();
});
</script>

<style scoped>
.app-shell {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: #0f172a;
  color: #f8fafc;
}

.app-header {
  padding: 1.5rem;
  border-bottom: 1px solid rgba(148, 163, 184, 0.3);
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.header-top {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

@media (min-width: 640px) {
  .header-top {
    flex-direction: row;
    justify-content: space-between;
    align-items: center;
  }
}

.app-title {
  margin: 0;
  font-size: 1.75rem;
  font-weight: 700;
}

.locale-toggle {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.toggle-label {
  font-size: 0.9rem;
  color: rgba(248, 250, 252, 0.75);
}

.toggle-btn {
  border: 1px solid rgba(148, 163, 184, 0.4);
  background: transparent;
  color: inherit;
  padding: 0.4rem 0.75rem;
  border-radius: 999px;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.toggle-btn:hover {
  border-color: rgba(248, 250, 252, 0.7);
}

.toggle-btn.active {
  background: #38bdf8;
  border-color: #38bdf8;
  color: #0f172a;
}

.app-nav {
  display: flex;
  gap: 1rem;
  flex-wrap: wrap;
}

.app-nav a {
  color: #38bdf8;
  text-decoration: none;
  font-weight: 600;
}

.app-nav a.router-link-active {
  color: #facc15;
}

.app-nav a:hover {
  text-decoration: underline;
}

.app-content {
  flex: 1;
  padding: 2rem;
  background: #1e293b;
}
</style>
