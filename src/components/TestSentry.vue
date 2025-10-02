<template>
  <div class="test-sentry">
    <h3>Тестирование Sentry</h3>
    <div class="button-group">
      <button @click="testError" class="btn btn-error">
        Тестовая ошибка
      </button>
      <button @click="testMessage" class="btn btn-info">
        Тестовое сообщение
      </button>
      <button @click="testBreadcrumb" class="btn btn-warning">
        Тестовый breadcrumb
      </button>
      <button @click="testContext" class="btn btn-success">
        Тестовый контекст
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { captureException, captureMessage, addBreadcrumb, setUserContext, setContext } from '@/utils/sentry';

const testError = () => {
  try {
    // Создаем тестовую ошибку
    throw new Error('Тестовая ошибка Sentry из фронтенда');
  } catch (error) {
    captureException(error as Error, {
      component: 'TestSentry',
      action: 'testError',
      timestamp: new Date().toISOString()
    });
  }
};

const testMessage = () => {
  captureMessage('Тестовое сообщение из фронтенда', 'info', {
    component: 'TestSentry',
    action: 'testMessage',
    timestamp: new Date().toISOString()
  });
};

const testBreadcrumb = () => {
  addBreadcrumb('Пользователь нажал кнопку тестирования breadcrumb', 'user', 'info');
  captureMessage('Breadcrumb добавлен', 'info');
};

const testContext = () => {
  setUserContext({
    id: 'test-user-123',
    username: 'testuser',
    email: 'test@example.com'
  });
  
  setContext('test', {
    environment: 'development',
    feature: 'sentry-testing',
    version: '1.0.0'
  });
  
  captureMessage('Контекст пользователя и тестовый контекст установлены', 'info');
};
</script>

<style scoped>
.test-sentry {
  padding: 20px;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  margin: 20px 0;
  background: #f9f9f9;
}

.test-sentry h3 {
  margin-top: 0;
  color: #333;
}

.button-group {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.btn {
  padding: 8px 16px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
  transition: background-color 0.2s;
}

.btn-error {
  background-color: #dc3545;
  color: white;
}

.btn-error:hover {
  background-color: #c82333;
}

.btn-info {
  background-color: #17a2b8;
  color: white;
}

.btn-info:hover {
  background-color: #138496;
}

.btn-warning {
  background-color: #ffc107;
  color: #212529;
}

.btn-warning:hover {
  background-color: #e0a800;
}

.btn-success {
  background-color: #28a745;
  color: white;
}

.btn-success:hover {
  background-color: #218838;
}
</style>
