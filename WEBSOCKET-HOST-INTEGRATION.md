# WebSocket Host Dashboard Integration

## Обзор

Документ описывает интеграцию WebSocket оркестрации в панель управления ведущего (HostDashboard) с синхронизацией времени и управлением раундами в реальном времени.

## Реализованные компоненты

### 1. HostDashboard.vue
Основной компонент панели управления ведущего с интеграцией WebSocket оркестрации.

**Ключевые возможности:**
- WebSocket подключение и обработка событий
- Синхронизация времени с сервером
- Управление раундами через WebSocket API
- Отображение статуса подключения
- Обновление табло команд в реальном времени

**WebSocket события:**
- `round:start` - запуск раунда
- `round:tick` - обновление таймера раунда
- `round:result` - завершение раунда с результатами
- `connection:state` - состояние подключения

### 2. ConnectionStatus.vue
Компонент для отображения статуса WebSocket подключения.

**Функции:**
- Визуальный индикатор состояния (зеленый/желтый/красный)
- Отображение попыток переподключения
- Адаптивный дизайн

### 3. RoundTimer.vue
Компонент таймера раунда с синхронизацией времени.

**Функции:**
- Отображение оставшегося времени
- Прогресс-бар раунда
- Индикатор синхронизации с сервером
- Поддержка различных типов раундов

## Архитектура интеграции

### WebSocket инициализация
```typescript
const initializeWebSocket = async () => {
  // Инициализация WebSocket оркестрации
  initWSOrchestration()
  
  // Запуск синхронизации времени
  startTimeSync()
  
  // Инициализация store раундов
  await roundStore.initialize()
  
  // Привязка обработчиков событий
  bindWebSocketHandlers()
}
```

### Обработка событий
```typescript
// Запуск раунда
addEventListener('round:start', (event: RoundStartEvent) => {
  isRoundActive.value = true
  currentRound.value = {
    id: event.data.roundId,
    type: event.data.roundType,
    payload: event.data.payload
  }
}, { priority: EventPriority.HIGH })

// Обновление таймера
addEventListener('round:tick', (event: RoundTickEvent) => {
  remainingTime.value = Math.max(0, event.data.remainingMs)
  serverTime.value = event.data.serverTime
}, { priority: EventPriority.HIGH })
```

### Управление раундами
```typescript
// Запуск раунда
const startRound = async () => {
  await roundStore.startRound({
    type: currentRound.value.type,
    payload: currentRound.value.payload,
    durationMs: 30000,
    questionId: currentRound.value.id
  })
}

// Завершение раунда
const endRound = async () => {
  await roundStore.finishRound()
}
```

## Синхронизация времени

### Клиентская синхронизация
- Использует `startTimeSync()` для периодической синхронизации
- `serverNow()` возвращает синхронизированное серверное время
- Обновление каждую секунду для точного отображения

### Серверная синхронизация
- Сервер отправляет `serverTime` в событиях `round:tick`
- Клиент корректирует локальное время на основе offset
- Поддержка быстрой ресинхронизации перед медиа-воспроизведением

## Управление состоянием

### Stores интеграция
- `useRoundOrchestratedStore` - управление раундами
- `useRoomStore` - данные комнаты и команд
- `useScoreStore` - очки команд
- `usePackStore` - пакеты вопросов

### Реактивные данные
```typescript
// WebSocket состояние
const connectionStatus = ref<'connecting' | 'connected' | 'disconnected'>('disconnected')
const serverTime = ref(0)

// Состояние раунда
const isRoundActive = computed(() => roundStore.active?.isActive)
const timeRemaining = computed(() => roundStore.timeRemaining)
const roundProgress = computed(() => roundStore.roundProgress)
```

## UI/UX улучшения

### Статус подключения
- Цветовые индикаторы состояния
- Отображение попыток переподключения
- Автоматическое восстановление соединения

### Таймер раунда
- Синхронизированный с сервером
- Прогресс-бар с анимацией
- Индикатор качества синхронизации

### Табло команд
- Обновление в реальном времени
- Цветовые индикаторы команд
- Счетчики игроков

## Обработка ошибок

### WebSocket ошибки
- Автоматическое переподключение
- Отображение статуса подключения
- Логирование ошибок

### Ошибки раундов
- Валидация перед запуском
- Обработка ошибок API
- Пользовательские уведомления

## Мониторинг и аналитика

### Логирование событий
- Все WebSocket события логируются
- Контекстная информация (roomId, roundId, teamId)
- Временные метки для отладки

### Метрики производительности
- Время синхронизации
- Качество соединения
- Частота обновлений

## Использование

### Инициализация
```typescript
// В HostDashboard.vue
onMounted(async () => {
  await packStore.loadPacks()
  await initializeWebSocket()
})
```

### Управление раундами
```vue
<template>
  <button 
    @click="startRound"
    :disabled="!canStartRound"
  >
    {{ roundStore.isStarting ? 'Запуск...' : 'Начать раунд' }}
  </button>
</template>
```

### Отображение статуса
```vue
<template>
  <ConnectionStatus 
    :status="connectionStatus"
    :show-details="true"
  />
</template>
```

## Требования

### Зависимости
- `@/utils/ws-orchestration` - WebSocket оркестрация
- `@/utils/ws` - синхронизация времени
- `@/stores/round-orchestrated` - управление раундами
- `@/types/ws-events` - типы событий

### Серверные требования
- WebSocket сервер с поддержкой событий раундов
- API для управления раундами
- Синхронизация времени

## Безопасность

### Валидация событий
- Проверка структуры WebSocket событий
- Валидация данных раундов
- Защита от некорректных данных

### Авторизация
- Проверка роли ведущего
- Валидация прав на управление раундами
- Безопасная передача данных

## Производительность

### Оптимизации
- Приоритизация событий
- Ограничение частоты обновлений
- Эффективная обработка очередей

### Мониторинг
- Отслеживание задержек
- Контроль качества соединения
- Анализ производительности
