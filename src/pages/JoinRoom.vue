<template>
  <section class="page">
    <h2>{{ copy.title }}</h2>
    <form class="form" @submit.prevent="handleSubmit">
      <label>
        {{ copy.codeLabel }}
        <input v-model="code" :placeholder="copy.codePlaceholder" maxlength="5" />
      </label>
      <button type="submit" class="btn" :disabled="code.trim().length < 3">{{ copy.submit }}</button>
    </form>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useCurrentMessages } from '@/i18n/locale';

const router = useRouter();
const route = useRoute();
const code = ref(String(route.params.code ?? ''));

const messages = useCurrentMessages();
const copy = computed(() => messages.value.join);

function handleSubmit() {
  const normalized = code.value.trim().toUpperCase();
  if (!normalized) return;
  router.push(`/room/${normalized}/lobby`);
}
</script>

<style scoped>
.page {
  display: grid;
  gap: 1.25rem;
  max-width: 420px;
}

.form {
  display: grid;
  gap: 1rem;
}

label {
  display: grid;
  gap: 0.5rem;
  font-weight: 600;
}

input {
  padding: 0.75rem 1rem;
  border-radius: 0.75rem;
  border: 1px solid rgba(148, 163, 184, 0.5);
  background: rgba(15, 23, 42, 0.4);
  color: #f8fafc;
}

.btn {
  justify-self: start;
  padding: 0.75rem 1.5rem;
  border-radius: 0.75rem;
  border: none;
  background: #34d399;
  color: #0f172a;
  font-weight: 700;
  cursor: pointer;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
