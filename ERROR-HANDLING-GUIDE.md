# Руководство по обработке ошибок и retry логике

## Обзор

В проекте реализована комплексная система обработки ошибок и retry логики, которая обеспечивает надежность и отказоустойчивость приложения.

## Основные компоненты

### 1. Система обработки ошибок (`src/utils/error-handling.ts`)

#### Основные функции:
- `retryWithBackoff()` - выполнение функций с экспоненциальным backoff
- `fetchWithRetry()` - HTTP запросы с retry логикой
- `createWSReconnectionHandler()` - обработка переподключения WebSocket
- `isRetryableError()` / `isNonRetryableError()` - определение типов ошибок

#### Конфигурация retry:
```typescript
const retryConfig = {
  maxAttempts: 5,        // Максимальное количество попыток
  baseDelay: 1000,       // Базовая задержка (мс)
  maxDelay: 30000,       // Максимальная задержка (мс)
  backoffMultiplier: 2,  // Множитель для экспоненциального backoff
  jitter: true           // Добавление случайности для предотвращения thundering herd
};
```

### 2. API утилиты (`src/utils/api.ts`)

#### Улучшенные функции:
- `apiFetch()` - основной метод с retry логикой
- `apiGet()`, `apiPost()`, `apiPut()`, `apiDelete()` - специализированные методы
- `apiUpload()` - загрузка файлов с retry
- `ApiError` - расширенный класс ошибок с информацией о retry

#### Пример использования:
```typescript
const data = await apiPost('/api/rooms', {
  name: 'Test Room',
  locale: 'ru'
}, {
  context: {
    operation: 'create-room',
    component: 'room-store',
    userId: 'user123'
  },
  retryConfig: {
    maxAttempts: 3,
    baseDelay: 1000
  }
});
```

### 3. Composable для retry (`src/composables/useRetry.ts`)

#### Основные composables:
- `useRetry()` - общий retry composable
- `useWSRetry()` - для WebSocket операций
- `useAPIRetry()` - для API операций
- `useMediaRetry()` - для медиа операций

#### Пример использования:
```typescript
const { state, executeWithRetry, retry } = useRetry({
  retryConfig: {
    maxAttempts: 3,
    baseDelay: 1000
  },
  onRetry: (attempt, error) => {
    console.log(`Retry attempt ${attempt}:`, error);
  },
  onSuccess: () => {
    console.log('Operation succeeded');
  },
  onFailure: (error) => {
    console.error('Operation failed:', error);
  }
});

// Выполнение операции с retry
await executeWithRetry(() => someAsyncOperation());
```

### 4. Error Boundary (`src/components/ErrorBoundary.vue`)

#### Функциональность:
- Перехват JavaScript ошибок
- Отображение пользователю понятных сообщений об ошибках
- Возможность retry операции
- Экспорт отчета об ошибке
- Интеграция с аналитикой

#### Использование:
```vue
<template>
  <ErrorBoundary>
    <YourComponent />
  </ErrorBoundary>
</template>
```

### 5. Улучшенный ReconnectingBanner (`src/components/ReconnectingBanner.vue`)

#### Новые возможности:
- Детальная информация о состоянии подключения
- Счетчик обратного отсчета до следующей попытки
- Различные индикаторы для разных состояний (подключение, деградация, ошибка)
- Кнопки для retry, перезагрузки и просмотра деталей
- Адаптивный дизайн

### 6. Мониторинг ошибок (`src/utils/error-monitoring.ts`)

#### Функциональность:
- Автоматический сбор ошибок
- Классификация по категориям и серьезности
- Метрики производительности
- Экспорт данных для отладки
- Интеграция с аналитикой

#### Пример использования:
```typescript
import { reportError, ErrorSeverity, ErrorCategory } from '@/utils/error-monitoring';

// Ручное сообщение об ошибке
reportError(error, {
  component: 'room-store',
  operation: 'create-room',
  userId: 'user123',
  roomId: 'room456'
}, ErrorSeverity.HIGH, ErrorCategory.API);

// Получение метрик
const metrics = getErrorMetrics();
console.log('Total errors:', metrics.totalErrors);
console.log('Error rate:', metrics.errorRate);
```

## Интеграция в stores

### Room Store
- Retry логика для создания комнат
- Retry логика для присоединения к комнатам
- Улучшенная обработка ошибок API
- Контекстная информация для отладки

### Round Store
- Retry для запуска раундов
- Retry для отправки ответов
- Retry для завершения раундов
- Обработка ошибок WebSocket

### Media Store
- Retry для воспроизведения медиа
- Обработка ошибок синхронизации
- Валидация подписанных URL
- Fallback для недоступных медиа

## WebSocket операции

### Улучшенные функции:
- `emitRoundStart()` - с retry логикой
- `emitAnswerSubmit()` - с retry логикой
- `emitRoundFinish()` - с retry логикой
- Автоматическое логирование ошибок
- Контекстная информация для отладки

## Конфигурация

### Переменные окружения:
```env
# Время ожидания для API запросов (мс)
VITE_API_TIMEOUT=30000

# Максимальное количество попыток retry
VITE_MAX_RETRY_ATTEMPTS=5

# Базовая задержка для retry (мс)
VITE_RETRY_BASE_DELAY=1000
```

### Настройка retry для разных операций:

#### API операции:
- Максимум 3 попытки
- Базовая задержка: 1000мс
- Максимальная задержка: 10000мс

#### WebSocket операции:
- Максимум 3 попытки
- Базовая задержка: 1000мс
- Максимальная задержка: 5000мс

#### Медиа операции:
- Максимум 2 попытки
- Базовая задержка: 500мс
- Максимальная задержка: 2000мс

## Мониторинг и отладка

### Метрики ошибок:
- Общее количество ошибок
- Ошибки по категориям
- Ошибки по серьезности
- Ошибки по компонентам
- Частота ошибок (ошибок в минуту)

### Экспорт данных:
```typescript
// Экспорт всех ошибок для отладки
const errorData = exportErrors();
console.log(errorData);

// Получение недавних ошибок
const recentErrors = getRecentErrors(10);
console.log(recentErrors);
```

### Логирование:
- Автоматическое логирование в консоль
- Отправка в аналитику
- Контекстная информация
- Стеки вызовов
- Информация о производительности

## Лучшие практики

### 1. Использование retry логики:
- Применяйте retry только для временных ошибок
- Настройте разумные лимиты попыток
- Используйте экспоненциальный backoff
- Добавляйте jitter для предотвращения thundering herd

### 2. Обработка ошибок:
- Предоставляйте понятные сообщения пользователю
- Логируйте детальную информацию для отладки
- Классифицируйте ошибки по серьезности
- Отслеживайте метрики ошибок

### 3. UI/UX:
- Показывайте состояние retry пользователю
- Предоставляйте возможность ручного retry
- Отображайте прогресс операций
- Обеспечивайте graceful degradation

### 4. Мониторинг:
- Настройте алерты для критических ошибок
- Отслеживайте частоту ошибок
- Анализируйте паттерны ошибок
- Регулярно очищайте старые данные

## Примеры использования

### Создание комнаты с retry:
```typescript
const roomStore = useRoomStore();

try {
  await roomStore.createRoom({
    name: 'Test Room',
    teamName: 'Test Team',
    locale: 'ru'
  });
} catch (error) {
  // Ошибка уже обработана в store
  console.error('Failed to create room:', error);
}
```

### WebSocket операция с retry:
```typescript
try {
  const result = await emitRoundStart(roomId, {
    type: 'BLITZ',
    durationMs: 30000,
    payload: { questions: [...] }
  });
} catch (error) {
  // Retry уже выполнен автоматически
  console.error('Failed to start round:', error);
}
```

### Использование Error Boundary:
```vue
<template>
  <div>
    <ErrorBoundary>
      <GameComponent />
    </ErrorBoundary>
  </div>
</template>
```

### Мониторинг ошибок:
```typescript
// Получение метрик
const metrics = getErrorMetrics();
if (metrics.errorRate > 10) {
  console.warn('High error rate detected:', metrics.errorRate);
}

// Получение недавних ошибок
const recentErrors = getRecentErrors(5);
recentErrors.forEach(error => {
  console.log('Recent error:', error.error.message);
});
```

## Заключение

Реализованная система обработки ошибок и retry логики обеспечивает:

1. **Надежность** - автоматическое восстановление от временных сбоев
2. **Отказоустойчивость** - graceful degradation при критических ошибках
3. **Мониторинг** - полная видимость состояния системы
4. **Отладка** - детальная информация для решения проблем
5. **UX** - понятные сообщения и возможность ручного восстановления

Система легко расширяется и настраивается под конкретные потребности приложения.
