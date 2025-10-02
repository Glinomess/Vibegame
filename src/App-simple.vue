<template>
  <div id="app">
    <h1>Тестовое приложение</h1>
    <p>Если вы видите этот текст, Vue работает!</p>
    <div class="test-info">
      <p>Время: {{ currentTime }}</p>
      <p>Статус: {{ status }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';

const currentTime = ref('');
const status = ref('Загрузка...');

onMounted(() => {
  currentTime.value = new Date().toLocaleTimeString();
  status.value = 'Загружен успешно';
  
  // Обновляем время каждую секунду
  setInterval(() => {
    currentTime.value = new Date().toLocaleTimeString();
  }, 1000);
});
</script>

<style>
#app {
  background: #0f172a;
  color: white;
  min-height: 100vh;
  padding: 20px;
  font-family: Arial, sans-serif;
}

.test-info {
  background: #1e293b;
  padding: 20px;
  border-radius: 8px;
  margin: 20px 0;
  border: 1px solid #334155;
}
</style>

