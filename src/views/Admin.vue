<template>
  <section class="admin-view-placeholder">
    <h1>Панель администратора</h1>
    <p>
      Основной интерфейс администрирования пока не инициализирован. Пожалуйста,
      проверьте конфигурацию сервера или запланируйте разработку новой версии
      административных инструментов.
    </p>
  </section>
</template>

<script setup lang="ts">
// Placeholder view so that routing остаётся рабочим.
</script>

<style scoped>
.admin-view-placeholder {
  display: grid;
  gap: 1.5rem;
  padding: 3rem;
  border-radius: 1.5rem;
  background: rgba(148, 163, 184, 0.15);
  border: 1px solid rgba(30, 41, 59, 0.15);
  color: #0f172a;
}

.admin-view-placeholder h1 {
  margin: 0;
  font-size: 2rem;
  font-weight: 700;
}
</style>
