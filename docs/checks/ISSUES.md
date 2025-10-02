# Issues - Reality Check Findings

## 🔴 Critical Issues

### Issue #1: WebSocket Connection Failure
- **Labels:** `ws`, `critical`, `blocking`
- **Priority:** P0
- **Status:** Open
- **Description:** WebSocket соединение не устанавливается, блокируя всю игровую функциональность
- **Steps to Reproduce:**
  1. Создать комнату через API
  2. Подключиться к комнате через WebSocket
  3. Наблюдать таймаут через 10 секунд
- **Expected Behavior:** WebSocket соединение должно устанавливаться успешно
- **Actual Behavior:** Соединение не устанавливается, таймаут
- **Impact:** Блокирует все игровые функции (раунды, таймеры, медиа)
- **Environment:** Windows 10, Node.js v22.20.0, Socket.IO 4.8.1

### Issue #2: Game Rounds Not Testable
- **Labels:** `ws`, `blocking`, `testing`
- **Priority:** P0
- **Status:** Open
- **Description:** Невозможно протестировать игровые раунды из-за проблем с WebSocket
- **Dependencies:** Issue #1
- **Impact:** Невозможно проверить функциональность Blitz, Fact/Myth, Timeline

## 🟡 Medium Issues

### Issue #3: Memory Monitor Error
- **Labels:** `server`, `memory`, `monitoring`
- **Priority:** P2
- **Status:** Fixed
- **Description:** Ошибка в memory-monitor.ts при вызове this.getMemoryReport() в статическом контексте
- **Fix Applied:** Заменен `this.getMemoryReport()` на `MemoryMonitor.getMemoryReport()`
- **Impact:** Сервер падал при мониторинге памяти

### Issue #4: Sentry Integration Issues
- **Labels:** `server`, `sentry`, `middleware`
- **Priority:** P2
- **Status:** Fixed
- **Description:** Неправильное использование устаревших методов Sentry API
- **Fix Applied:** 
  - Заменен `Sentry.requestHandler()` на `Sentry.expressIntegration().requestHandler`
  - Заменен `Sentry.errorHandler()` на кастомный error handler
- **Impact:** Ошибки при инициализации Express middleware

## 🟢 Low Issues

### Issue #5: Missing Dependencies
- **Labels:** `server`, `dependencies`, `posthog`
- **Priority:** P3
- **Status:** Fixed
- **Description:** Отсутствует пакет posthog-node в зависимостях сервера
- **Fix Applied:** Добавлен `posthog-node` в package.json
- **Impact:** Сервер не запускался

### Issue #6: Docker Compose Configuration
- **Labels:** `docker`, `configuration`, `deploy`
- **Priority:** P3
- **Status:** Fixed
- **Description:** Конфликт в настройках pids_limit в docker-compose.yml
- **Fix Applied:** Перенесен pids_limit в deploy.resources.limits
- **Impact:** Docker Compose не запускался

## 🔍 Investigation Needed

### Issue #7: WebSocket Event Handler Issues
- **Labels:** `ws`, `handler`, `investigation`
- **Priority:** P1
- **Status:** Open
- **Description:** События WebSocket приходят на сервер, но обработчики не выполняются
- **Investigation Areas:**
  - Обработчик room:join получает событие, но не отвечает
  - Возможные проблемы с async/await в обработчике
  - Проблемы с базой данных или Redis
  - Ошибки в логике обработки

### Issue #8: Rate Limiting Too Aggressive
- **Labels:** `server`, `rate-limit`, `testing`
- **Priority:** P2
- **Status:** Open
- **Description:** Rate limiting блокирует тестирование (HTTP 429)
- **Impact:** Невозможно протестировать API после нескольких запросов
- **Solution:** Настроить более мягкие лимиты для разработки

### Issue #9: WebSocket CORS Configuration
- **Labels:** `ws`, `cors`, `investigation`
- **Priority:** P1
- **Status:** Open
- **Description:** Требуется проверка CORS настроек для Socket.IO
- **Investigation Areas:**
  - CORS настройки в server/src/index.ts
  - Socket.IO конфигурация
  - Сетевые настройки Windows
  - Firewall/антивирус блокировки

### Issue #8: Timer Drift Measurement
- **Labels:** `performance`, `timers`, `measurement`
- **Priority:** P2
- **Status:** Pending
- **Description:** Необходимо измерить дрейф таймеров между клиентами
- **Target:** ≤ 200ms дрейф
- **Dependencies:** Issue #1 (WebSocket connection)

### Issue #9: Media Synchronization Testing
- **Labels:** `media`, `sync`, `performance`
- **Priority:** P2
- **Status:** Pending
- **Description:** Необходимо протестировать синхронизацию медиа
- **Target:** ≤ 100ms синхронизация
- **Dependencies:** Issue #1 (WebSocket connection)

## 📊 Summary

- **Total Issues:** 9
- **Critical:** 2 (1 open, 1 pending)
- **Medium:** 2 (2 fixed)
- **Low:** 2 (2 fixed)
- **Investigation:** 3 (3 pending)

## 🎯 Next Actions

1. **Immediate (P0):** Исправить WebSocket соединение
2. **Short-term (P1-P2):** Протестировать производительность после исправления
3. **Long-term (P3+):** Настроить мониторинг и оптимизацию

---
*Issues созданы на основе Reality Check отчета от 30 сентября 2025*
