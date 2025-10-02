<template>
  <section class="admin-review">
    <header class="admin-review__header">
      <h2>{{ strings.title }}</h2>
      <p>{{ strings.subtitle }}</p>
    </header>

    <section class="checks">
      <h3>{{ strings.checksTitle }}</h3>
      <ul>
        <li v-for="check in checks" :key="check.key" :class="['checks__item', check.ok ? 'checks__item--ok' : 'checks__item--fail']">
          <span class="checks__label">{{ check.label }}</span>
          <span class="checks__status">{{ check.ok ? strings.passed : strings.failed }}</span>
        </li>
      </ul>
    </section>

    <div class="actions">
      <button type="button" class="actions__primary" @click="approve" :disabled="isApproving || !allChecksOk">
        {{ strings.approve }}
      </button>
      <button type="button" class="actions__secondary" @click="revalidate" :disabled="isValidating">
        {{ strings.revalidate }}
      </button>
    </div>
    <p v-if="message" class="message">{{ message }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { useCurrentMessages } from '@/i18n/locale';

const messages = useCurrentMessages();
const strings = computed(() => messages.value.admin.review);

const checks = reactive([
  { key: 'payloads', label: 'Payload schemas', ok: false },
  { key: 'media', label: 'Media bound', ok: false },
  { key: 'locales', label: 'Localization coverage', ok: false },
]);

const isValidating = ref(false);
const isApproving = ref(false);
const message = ref('');

const allChecksOk = computed(() => checks.every((check) => check.ok));

async function revalidate() {
  isValidating.value = true;
  message.value = '';
  try {
    // TODO: call real validation endpoint
    await new Promise((resolve) => setTimeout(resolve, 500));
    checks.forEach((check) => {
      check.ok = true;
    });
  } finally {
    isValidating.value = false;
  }
}

async function approve() {
  if (!allChecksOk.value) return;
  isApproving.value = true;
  message.value = '';
  try {
    // TODO: call approve endpoint
    await new Promise((resolve) => setTimeout(resolve, 500));
    message.value = 'Pack approved';
  } finally {
    isApproving.value = false;
  }
}
</script>

<style scoped>
.admin-review {
  display: grid;
  gap: 1.5rem;
}

.checks__item {
  display: flex;
  justify-content: space-between;
  padding: 0.75rem 1rem;
  border-radius: 0.75rem;
  background: rgba(148, 163, 184, 0.15);
}

.checks__item--ok {
  background: rgba(34, 197, 94, 0.15);
}

.checks__item--fail {
  background: rgba(248, 113, 113, 0.15);
}

.actions {
  display: flex;
  gap: 1rem;
}

.actions__primary,
.actions__secondary {
  padding: 0.6rem 1.5rem;
  border-radius: 999px;
  border: none;
  cursor: pointer;
  font-weight: 600;
}

.actions__primary {
  background: #38bdf8;
  color: #0f172a;
}

.actions__secondary {
  background: rgba(15, 23, 42, 0.1);
  color: #0f172a;
}

.message {
  color: #166534;
}
</style>
