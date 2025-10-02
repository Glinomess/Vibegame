<template>
  <section class="admin-packs">
    <header class="admin-packs__header">
      <div class="header-content">
        <h2>{{ strings.title }}</h2>
        <button type="button" class="btn-primary" @click="createNewPack">{{ strings.createNew }}</button>
      </div>
      <div class="filters">
        <label>
          <span>{{ strings.filters.locale }}</span>
          <select v-model="filters.locale">
            <option value="">—</option>
            <option value="ru">RU</option>
            <option value="en">EN</option>
          </select>
        </label>
        <label>
          <span>{{ strings.filters.status }}</span>
          <select v-model="filters.status">
            <option value="">—</option>
            <option value="draft">{{ statusStrings.draft }}</option>
            <option value="approved">{{ statusStrings.approved }}</option>
            <option value="archived">{{ statusStrings.archived }}</option>
          </select>
        </label>
        <label>
          <span>{{ strings.filters.type }}</span>
          <input v-model="filters.type" type="text" placeholder="BLITZ" />
        </label>
        <label class="filters__search">
          <span class="sr-only">{{ strings.filters.search }}</span>
          <input v-model="filters.search" type="search" :placeholder="strings.filters.search" />
        </label>
        <button type="button" class="filters__refresh" @click="loadPacks" :disabled="loading">
          {{ actions.refresh }}
        </button>
      </div>
    </header>

    <div v-if="error" class="error">{{ error }}</div>

    <table v-if="packs.length" class="packs-table">
      <thead>
        <tr>
          <th>{{ strings.headers.id }}</th>
          <th>{{ strings.headers.title }}</th>
          <th>{{ strings.headers.locale }}</th>
          <th>{{ strings.headers.categories }}</th>
          <th>{{ strings.headers.status }}</th>
          <th>{{ strings.headers.questions }}</th>
          <th>{{ strings.headers.actions }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="pack in packs" :key="pack.id">
          <td>{{ pack.id }}</td>
          <td>{{ pack.title || '—' }}</td>
          <td>{{ pack.locale || 'mixed' }}</td>
          <td>{{ (pack.categories || []).join(', ') || '—' }}</td>
          <td>{{ statusStrings[pack.status] }}</td>
          <td>
            <ul class="type-counts">
              <li v-for="(count, type) in pack.questionsCountByType" :key="type">
                {{ type }}: {{ count }}
              </li>
            </ul>
          </td>
          <td class="actions-cell">
            <button type="button" @click="editPack(pack.id)">{{ strings.edit }}</button>
            <button type="button" @click="emitStatus(pack.id, 'approved')">{{ strings.approve }}</button>
            <button type="button" @click="emitStatus(pack.id, 'archived')">{{ strings.archive }}</button>
            <button type="button" @click="downloadPack(pack.id)">{{ strings.export }}</button>
          </td>
        </tr>
      </tbody>
    </table>

    <p v-else-if="!loading" class="placeholder">{{ strings.empty }}</p>
    <p v-if="loading" class="loading">Loading…</p>
  </section>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useCurrentMessages } from '@/i18n/locale';
import { fetchPacks, updatePackStatus, exportPack, type PackListItem, type PackQuery } from '@/api/admin';

const messages = useCurrentMessages();
const strings = computed(() => messages.value.admin.packs);
const statusStrings = computed(() => messages.value.admin.status);
const actions = computed(() => messages.value.actions);

const router = useRouter();
const packs = ref<PackListItem[]>([]);
const loading = ref(false);
const error = ref('');

const filters = reactive<PackQuery>({
  locale: '',
  status: '',
  type: '',
  search: '',
});

async function loadPacks() {
  loading.value = true;
  error.value = '';
  try {
    packs.value = await fetchPacks({
      locale: filters.locale || undefined,
      status: filters.status || undefined,
      type: filters.type || undefined,
      search: filters.search || undefined,
    });
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Failed to load packs';
  } finally {
    loading.value = false;
  }
}

watch(filters, loadPacks, { deep: true });
loadPacks();

function editPack(id: string) {
  router.push(`/admin/packs/${encodeURIComponent(id)}`);
}

function createNewPack() {
  const newPackId = `pack_${Date.now()}`;
  router.push(`/admin/packs/${encodeURIComponent(newPackId)}`);
}

async function emitStatus(id: string, status: 'draft' | 'approved' | 'archived') {
  try {
    await updatePackStatus(id, status);
    await loadPacks();
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Status update failed';
  }
}

async function downloadPack(id: string) {
  try {
    const blob = await exportPack(id);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${id}.json`;
    link.click();
    URL.revokeObjectURL(url);
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Export failed';
  }
}
</script>

<style scoped>
.admin-packs {
  display: grid;
  gap: 1.5rem;
}

.header-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.btn-primary {
  padding: 0.5rem 1rem;
  background: #3b82f6;
  color: white;
  border: none;
  border-radius: 0.5rem;
  cursor: pointer;
  font-weight: 600;
}

.btn-primary:hover {
  background: #2563eb;
}

.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  align-items: flex-end;
}

.filters label {
  display: grid;
  gap: 0.35rem;
  font-size: 0.9rem;
}

.filters input,
.filters select {
  padding: 0.4rem 0.75rem;
  border-radius: 0.5rem;
  border: 1px solid rgba(15, 23, 42, 0.2);
}

.filters__search {
  flex: 1 1 200px;
}

.filters__refresh {
  padding: 0.5rem 1.25rem;
  border-radius: 999px;
  border: none;
  background: #38bdf8;
  color: #0f172a;
  font-weight: 600;
  cursor: pointer;
}

.packs-table {
  width: 100%;
  border-collapse: collapse;
  background: #fff;
  border-radius: 1rem;
  overflow: hidden;
}

.packs-table th,
.packs-table td {
  padding: 0.75rem 1rem;
  border-bottom: 1px solid rgba(15, 23, 42, 0.05);
  text-align: left;
}

.type-counts {
  margin: 0;
  padding-left: 1.25rem;
}

.actions-cell {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.actions-cell button {
  padding: 0.35rem 0.9rem;
  border-radius: 999px;
  border: none;
  background: rgba(14, 165, 233, 0.2);
  cursor: pointer;
}

.placeholder,
.loading,
.error {
  color: #475569;
}

.error {
  color: #b91c1c;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  border: 0;
}
</style>
