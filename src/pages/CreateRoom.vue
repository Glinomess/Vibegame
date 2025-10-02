<template>
  <section class="page">
    <h2>{{ copy.title }}</h2>
    <p>{{ copy.description }}</p>
    <form class="form" @submit.prevent="handleSubmit">
      <label>
        {{ copy.nameLabel }}
        <input v-model="name" :placeholder="copy.namePlaceholder" data-testid="host-name-input" />
      </label>
      <label>
        Team Name
        <input v-model="teamName" placeholder="Team Name" data-testid="team-name-input" />
      </label>
      <button type="submit" class="btn" :disabled="!name.trim()" data-testid="create-room-submit">{{ copy.submit }}</button>
      <p v-if="createdCode" class="success" data-testid="room-code">{{ copy.codeLabel }}: <strong>{{ createdCode }}</strong></p>
    </form>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useCurrentMessages } from '@/i18n/locale';

const router = useRouter();
const name = ref('');
const teamName = ref('');
const createdCode = ref('');

const messages = useCurrentMessages();
const copy = computed(() => messages.value.createRoom);

function handleSubmit() {
  const code = Math.random().toString(36).slice(2, 7).toUpperCase();
  createdCode.value = code;
  router.push(`/room/${code}/lobby`);
}
</script>

<style scoped>
.page {
  display: grid;
  gap: 1.25rem;
  max-width: 480px;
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
  background: #38bdf8;
  color: #0f172a;
  font-weight: 700;
  cursor: pointer;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.success {
  margin: 0;
  color: #facc15;
}
</style>
