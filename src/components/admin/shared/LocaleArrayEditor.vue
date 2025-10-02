<template>
  <div class="localized-array">
    <section>
      <h4>{{ labelRu }}</h4>
      <div v-for="(value, index) in state.ru" :key="`ru-${index}`" class="row">
        <input v-model="state.ru[index]" type="text" />
        <button type="button" @click="remove('ru', index)">×</button>
      </div>
      <button type="button" @click="add('ru')">+</button>
    </section>
    <section>
      <h4>{{ labelEn }}</h4>
      <div v-for="(value, index) in state.en" :key="`en-${index}`" class="row">
        <input v-model="state.en[index]" type="text" />
        <button type="button" @click="remove('en', index)">×</button>
      </div>
      <button type="button" @click="add('en')">+</button>
    </section>
  </div>
</template>

<script setup lang="ts">
import { reactive, watch } from 'vue';

const props = defineProps<{
  modelValue: { ru?: string[]; en?: string[] };
  labelRu?: string;
  labelEn?: string;
}>();

const emit = defineEmits<{ (e: 'update:modelValue', value: { ru?: string[]; en?: string[] }): void }>();

const state = reactive({
  ru: props.modelValue?.ru?.slice() ?? [],
  en: props.modelValue?.en?.slice() ?? [],
});

watch(
  () => ({ ...props.modelValue }),
  (value) => {
    state.ru = value?.ru?.slice() ?? [];
    state.en = value?.en?.slice() ?? [];
  },
  { deep: true },
);

watch(
  state,
  () => {
    emit('update:modelValue', { ru: state.ru.slice(), en: state.en.slice() });
  },
  { deep: true },
);

function add(locale: 'ru' | 'en') {
  state[locale].push('');
}

function remove(locale: 'ru' | 'en', index: number) {
  state[locale].splice(index, 1);
}
</script>

<style scoped>
.localized-array {
  display: grid;
  gap: 1rem;
}

.row {
  display: flex;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
}

.row input {
  flex: 1;
  padding: 0.4rem 0.75rem;
  border-radius: 0.5rem;
  border: 1px solid rgba(148, 163, 184, 0.4);
}

.row button,
section > button {
  padding: 0.35rem 0.75rem;
  border: none;
  border-radius: 0.5rem;
  background: rgba(59, 130, 246, 0.1);
  cursor: pointer;
}
</style>
