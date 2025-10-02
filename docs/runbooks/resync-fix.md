# Runbook: Починка рассинхрона

## Обзор

Этот runbook описывает диагностику и исправление проблем синхронизации времени между клиентами в Erudit Battle.

## Типы проблем синхронизации

### 1. Дрейф времени (Time Drift)
- **Симптомы**: Медиа воспроизводится не синхронно между клиентами
- **Причины**: Различия в системном времени, сетевая задержка
- **Порог**: > 60ms дрейфа

### 2. Нестабильная синхронизация
- **Симптомы**: Высокая вариативность в измерениях времени
- **Причины**: Нестабильная сеть, высокая нагрузка на сервер
- **Порог**: > 100ms вариативности

### 3. Потеря синхронизации
- **Симптомы**: Полная потеря синхронизации после переподключения
- **Причины**: Долгое отключение, смена сети
- **Порог**: Нет активных образцов синхронизации

## Диагностика

### 1. Проверка статуса синхронизации

#### Через браузер (Developer Console)

```javascript
// Проверить качество синхронизации
console.log('Sync quality:', window.getSyncQuality());

// Проверить дрейф времени
console.log('Time drift:', window.getTimeDrift(), 'ms');

// Проверить стабильность
console.log('Sync stable:', window.isTimeSyncStable());

// Получить статус синхронизации
console.log('Sync status:', window.logSyncStatus());
```

#### Через API

```bash
# Проверить статус сервера
curl http://localhost:3000/api/health

# Проверить WebSocket соединение
curl -H "Upgrade: websocket" -H "Connection: Upgrade" http://localhost:3000/socket.io/
```

### 2. Мониторинг в реальном времени

#### Логи клиента

```javascript
// Включить детальное логирование
localStorage.setItem('debug', 'erudit:*');

// Проверить историю синхронизации
console.log('Sync samples:', window.getSyncSamples());
```

#### Логи сервера

```bash
# Мониторинг логов синхронизации
docker-compose logs -f app | grep -E "(time|sync|ping)"

# Проверить активные соединения
docker-compose exec app netstat -an | grep :3000
```

### 3. Тестирование синхронизации

#### Автоматический тест

```bash
# Запустить тест синхронизации
node scripts/test-server-sync.js

# Тест с несколькими клиентами
node scripts/test-server-sync.js --clients 5 --duration 60
```

#### Ручной тест

1. Откройте несколько вкладок браузера
2. Подключитесь к игре
3. Проверьте синхронизацию медиа
4. Сравните время воспроизведения

## Процедуры исправления

### 1. Быстрый ресинк (Fast Resync)

#### Автоматический ресинк

Система автоматически выполняет быстрый ресинк при:
- Воспроизведении медиа
- Дрейфе времени > 60ms
- Нестабильной синхронизации

#### Ручной ресинк

```javascript
// Выполнить быстрый ресинк
window.performFastResync().then(duration => {
  console.log(`Resync completed in ${duration}ms`);
});

// Принудительный ресинк перед медиа
window.fastResyncBeforeMediaPlay().then(success => {
  console.log('Resync before media:', success);
});
```

### 2. Полный ресинк

#### Переподключение WebSocket

```javascript
// Переподключить WebSocket
window.reconnectWebSocket();

// Или перезагрузить страницу
window.location.reload();
```

#### Очистка кэша синхронизации

```javascript
// Очистить кэш синхронизации
localStorage.removeItem('erudit-sync-cache');
sessionStorage.clear();

// Перезапустить синхронизацию
window.restartTimeSync();
```

### 3. Серверные исправления

#### Перезапуск сервера времени

```bash
# Перезапустить только сервер
docker-compose restart app

# Проверить статус после перезапуска
docker-compose logs app | tail -20
```

#### Очистка кэша Redis

```bash
# Очистить кэш синхронизации
docker-compose exec redis redis-cli FLUSHDB

# Проверить использование памяти
docker-compose exec redis redis-cli INFO memory
```

## Конфигурация синхронизации

### Параметры клиента

```typescript
// src/utils/time.ts
const SYNC_CONFIG = {
  maxSamples: 10,           // Максимум образцов синхронизации
  syncInterval: 2000,       // Интервал синхронизации (мс)
  driftThreshold: 60,       // Порог дрейфа (мс)
  varianceThreshold: 100,   // Порог вариативности (мс)
  fastResyncPings: 3,       // Количество пингов для быстрого ресинка
  pingDelay: 10             // Задержка между пингами (мс)
};
```

### Параметры сервера

```typescript
// server/src/utils/time-sync.ts
const SERVER_SYNC_CONFIG = {
  pingTimeout: 5000,        // Таймаут пинга (мс)
  maxConnections: 1000,     // Максимум соединений
  syncBufferSize: 100,      // Размер буфера синхронизации
  cleanupInterval: 60000    // Интервал очистки (мс)
};
```

## Мониторинг и алерты

### Метрики синхронизации

1. **Качество синхронизации**
   - Excellent: < 20ms дрейфа
   - Good: 20-60ms дрейфа
   - Poor: > 60ms дрейфа

2. **Стабильность**
   - Стабильная: вариативность < 100ms
   - Нестабильная: вариативность > 100ms

3. **Производительность**
   - Время ресинка: < 200ms
   - Успешность пингов: > 95%

### Алерты

```yaml
# monitoring/alerts.yml
alerts:
  - name: "High Time Drift"
    condition: "time_drift > 100ms"
    severity: "warning"
    
  - name: "Sync Instability"
    condition: "sync_variance > 200ms"
    severity: "critical"
    
  - name: "Resync Failure"
    condition: "resync_duration > 1000ms"
    severity: "warning"
```

## Troubleshooting

### Проблема: Постоянный дрейф времени

**Симптомы:**
- Дрейф > 100ms после ресинка
- Нестабильная синхронизация
- Проблемы с медиа

**Решение:**
1. Проверить системное время сервера
2. Проверить сетевую задержку
3. Увеличить частоту синхронизации
4. Проверить нагрузку на сервер

```bash
# Проверить время сервера
docker-compose exec app date

# Проверить сетевую задержку
ping localhost

# Проверить нагрузку
docker-compose exec app top
```

### Проблема: Медленный ресинк

**Симптомы:**
- Время ресинка > 500ms
- Таймауты пингов
- Ошибки WebSocket

**Решение:**
1. Проверить стабильность сети
2. Уменьшить количество пингов
3. Увеличить таймауты
4. Проверить ресурсы сервера

### Проблема: Потеря синхронизации

**Симптомы:**
- Полная потеря синхронизации
- Ошибки подключения
- Невозможность воспроизведения медиа

**Решение:**
1. Переподключить WebSocket
2. Очистить кэш браузера
3. Перезапустить сервер
4. Проверить конфигурацию

## Профилактика

### Регулярные проверки

1. **Ежедневно**: Проверка качества синхронизации
2. **Еженедельно**: Анализ метрик производительности
3. **Ежемесячно**: Обзор конфигурации и оптимизация

### Мониторинг

```bash
# Скрипт мониторинга синхронизации
#!/bin/bash
while true; do
  echo "Checking sync quality..."
  curl -s http://localhost:3000/api/health | jq '.sync_quality'
  sleep 60
done
```

### Автоматические исправления

```javascript
// Автоматический ресинк при проблемах
setInterval(() => {
  if (window.getSyncQuality() === 'poor') {
    console.log('Auto-resync triggered');
    window.performFastResync();
  }
}, 30000); // Каждые 30 секунд
```

## Контакты

- **Разработчик**: dev-team@erudit-battle.com
- **DevOps**: devops@erudit-battle.com
- **Экстренная связь**: +7-XXX-XXX-XXXX
