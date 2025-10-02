<template>
  <div class="test-component">
    <h1>Тестовый компонент</h1>
    <p>Если вы видите этот текст, Vue работает!</p>
    <div class="test-info">
      <p>Время загрузки: {{ loadTime }}</p>
      <p>Статус: {{ status }}</p>
    </div>
    
    <!-- Тест отображения текста -->
    <TextDisplayTest />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import TextDisplayTest from './TextDisplayTest.vue';

const loadTime = ref('');
const status = ref('Загрузка...');

onMounted(() => {
  loadTime.value = new Date().toLocaleTimeString();
  status.value = 'Загружен успешно';
});
</script>

<style scoped>
.test-component {
  background: #1e293b;
  padding: 20px;
  border-radius: 8px;
  margin: 20px;
  border: 1px solid #334155;
}

.test-info {
  margin-top: 10px;
  padding: 10px;
  background: #0f172a;
  border-radius: 4px;
}
</style>

