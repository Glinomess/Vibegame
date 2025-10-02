<template>
  <div class="relative group">
    <select 
      v-model="currentLocale" 
      @change="handleLocaleChange"
      class="game-input appearance-none cursor-pointer pr-10 bg-dark-800/80 border-dark-600 hover:border-neon-blue/50 focus:border-neon-blue focus:ring-2 focus:ring-neon-blue/20 transition-all duration-300"
    >
      <option 
        v-for="locale in i18nStore.availableLocales" 
        :key="locale.code" 
        :value="locale.code"
        class="bg-dark-800 text-white"
      >
        {{ locale.flag }} {{ locale.name }}
      </option>
    </select>
    
    <!-- Кастомная иконка стрелки -->
    <div class="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
      <IconSystem 
        name="ui-arrow-down"
        size="16"
        variant="outline"
        class="text-white/60 group-hover:text-neon-blue transition-colors duration-300"
      />
    </div>
    
    <!-- Неоновое свечение при фокусе -->
    <div class="absolute inset-0 rounded-xl opacity-0 group-focus-within:opacity-100 transition-opacity duration-300 pointer-events-none">
      <div class="absolute inset-0 rounded-xl border border-neon-blue/50 blur-sm"></div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useI18nStore } from '@/stores/i18n';
import IconSystem from './IconSystem.vue';

const i18nStore = useI18nStore();
const currentLocale = ref(i18nStore.currentLocale);

onMounted(() => {
  i18nStore.loadLocale();
  currentLocale.value = i18nStore.currentLocale;
});

function handleLocaleChange() {
  i18nStore.setLocale(currentLocale.value);
}
</script>

