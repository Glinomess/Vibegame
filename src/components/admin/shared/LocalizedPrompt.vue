<template>
  <section class="localized-field">
    <label>
      {{ labelRu }}
      <input type="text" v-model="modelValue.ru" :required="!allowEmpty" />
    </label>
    <label>
      {{ labelEn }}
      <input type="text" v-model="modelValue.en" :required="!allowEmpty" />
    </label>
  </section>
</template>

<script setup lang="ts">
import { reactive, watch } from 'vue';

const props = defineProps<{
  modelValue: { ru?: string; en?: string };
  labelRu?: string;
  labelEn?: string;
  allowEmpty?: boolean;
}>();

const emit = defineEmits<{ (e: 'update:modelValue', value: { ru?: string; en?: string }): void }>();

const state = reactive({
  ru: props.modelValue?.ru ?? '',
  en: props.modelValue?.en ?? '',
});

watch(
  () => ({ ...props.modelValue }),
  (value) => {
    state.ru = value?.ru ?? '';
    state.en = value?.en ?? '';
  },
  { deep: true },
);

watch(
  state,
  () => {
    emit('update:modelValue', { ru: state.ru, en: state.en });
  },
  { deep: true },
);
</script>

<style scoped>
.localized-field {
  display: grid;
  gap: 0.5rem;
}

.localized-field label {
  display: grid;
  gap: 0.35rem;
}

.localized-field input {
  padding: 0.4rem 0.75rem;
  border-radius: 0.5rem;
  border: 1px solid rgba(148, 163, 184, 0.4);
}
</style>
