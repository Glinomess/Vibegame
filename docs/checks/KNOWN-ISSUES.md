# Known Issues - Pre-Release Hardening

## 🚨 Critical Issues (P0) - Blocking Release

### Issue #1: WebSocket Connection Failure
- **Priority:** P0
- **Status:** Open
- **Owner:** @dev-team
- **ETA:** 2024-01-15
- **Labels:** `ws`, `critical`, `blocking`
- **Description:** WebSocket соединение не устанавливается, блокируя всю игровую функциональность
- **Steps to Reproduce:**
  1. Создать комнату через API
  2. Подключиться к комнате через WebSocket
  3. Наблюдать таймаут через 10 секунд
- **Expected Behavior:** WebSocket соединение должно устанавливаться успешно
- **Actual Behavior:** Соединение не устанавливается, таймаут
- **Impact:** Блокирует все игровые функции (раунды, таймеры, медиа)
- **Environment:** Windows 10, Node.js v22.20.0, Socket.IO 4.8.1
- **Workaround:** None available
- **Dependencies:** None

### Issue #2: Game Rounds Not Testable
- **Priority:** P0
- **Status:** Open
- **Owner:** @dev-team
- **ETA:** 2024-01-15
- **Labels:** `ws`, `blocking`, `testing`
- **Description:** Невозможно протестировать игровые раунды из-за проблем с WebSocket
- **Dependencies:** Issue #1
- **Impact:** Невозможно проверить функциональность Blitz, Fact/Myth, Timeline
- **Workaround:** None available

## ⚠️ High Priority Issues (P1) - Should Fix Before Release

### Issue #3: WebSocket Event Handler Issues
- **Priority:** P1
- **Status:** Open
- **Owner:** @backend-team
- **ETA:** 2024-01-16
- **Labels:** `ws`, `handler`, `investigation`
- **Description:** События WebSocket приходят на сервер, но обработчики не выполняются
- **Investigation Areas:**
  - Обработчик room:join получает событие, но не отвечает
  - Возможные проблемы с async/await в обработчике
  - Проблемы с базой данных или Redis
  - Ошибки в логике обработки
- **Impact:** Игроки не могут присоединиться к комнатам
- **Workaround:** Manual room state refresh

### Issue #4: WebSocket CORS Configuration
- **Priority:** P1
- **Status:** Open
- **Owner:** @backend-team
- **ETA:** 2024-01-16
- **Labels:** `ws`, `cors`, `investigation`
- **Description:** Требуется проверка CORS настроек для Socket.IO
- **Investigation Areas:**
  - CORS настройки в server/src/index.ts
  - Socket.IO конфигурация
  - Сетевые настройки Windows
  - Firewall/антивирус блокировки
- **Impact:** Cross-origin requests may fail
- **Workaround:** Use same-origin requests

## 🔶 Medium Priority Issues (P2) - Nice to Have

### Issue #5: Rate Limiting Too Aggressive
- **Priority:** P2
- **Status:** Open
- **Owner:** @backend-team
- **ETA:** 2024-01-17
- **Labels:** `server`, `rate-limit`, `testing`
- **Description:** Rate limiting блокирует тестирование (HTTP 429)
- **Impact:** Невозможно протестировать API после нескольких запросов
- **Solution:** Настроить более мягкие лимиты для разработки
- **Workaround:** Wait between requests

### Issue #6: Timer Drift Measurement
- **Priority:** P2
- **Status:** Pending
- **Owner:** @performance-team
- **ETA:** 2024-01-18
- **Labels:** `performance`, `timers`, `measurement`
- **Description:** Необходимо измерить дрейф таймеров между клиентами
- **Target:** ≤ 200ms дрейф
- **Dependencies:** Issue #1 (WebSocket connection)
- **Impact:** Potential timing inconsistencies

### Issue #7: Media Synchronization Testing
- **Priority:** P2
- **Status:** Pending
- **Owner:** @media-team
- **ETA:** 2024-01-18
- **Labels:** `media`, `sync`, `performance`
- **Description:** Необходимо протестировать синхронизацию медиа
- **Target:** ≤ 100ms синхронизация
- **Dependencies:** Issue #1 (WebSocket connection)
- **Impact:** Media may be out of sync

## 🔷 Low Priority Issues (P3) - Future Improvements

### Issue #8: Memory Monitor Error
- **Priority:** P3
- **Status:** Fixed
- **Owner:** @dev-team
- **ETA:** 2024-01-14
- **Labels:** `server`, `memory`, `monitoring`
- **Description:** Ошибка в memory-monitor.ts при вызове this.getMemoryReport() в статическом контексте
- **Fix Applied:** Заменен `this.getMemoryReport()` на `MemoryMonitor.getMemoryReport()`
- **Impact:** Сервер падал при мониторинге памяти

### Issue #9: Sentry Integration Issues
- **Priority:** P3
- **Status:** Fixed
- **Owner:** @dev-team
- **ETA:** 2024-01-14
- **Labels:** `server`, `sentry`, `middleware`
- **Description:** Неправильное использование устаревших методов Sentry API
- **Fix Applied:** 
  - Заменен `Sentry.requestHandler()` на `Sentry.expressIntegration().requestHandler`
  - Заменен `Sentry.errorHandler()` на кастомный error handler
- **Impact:** Ошибки при инициализации Express middleware

### Issue #10: Missing Dependencies
- **Priority:** P3
- **Status:** Fixed
- **Owner:** @dev-team
- **ETA:** 2024-01-14
- **Labels:** `server`, `dependencies`, `posthog`
- **Description:** Отсутствует пакет posthog-node в зависимостях сервера
- **Fix Applied:** Добавлен `posthog-node` в package.json
- **Impact:** Сервер не запускался

### Issue #11: Docker Compose Configuration
- **Priority:** P3
- **Status:** Fixed
- **Owner:** @dev-team
- **ETA:** 2024-01-14
- **Labels:** `docker`, `configuration`, `deploy`
- **Description:** Конфликт в настройках pids_limit в docker-compose.yml
- **Fix Applied:** Перенесен pids_limit в deploy.resources.limits
- **Impact:** Docker Compose не запускался

## 📊 Summary

- **Total Issues:** 11
- **Critical (P0):** 2 (2 open)
- **High (P1):** 2 (2 open)
- **Medium (P2):** 3 (3 open)
- **Low (P3):** 4 (4 fixed)

## 🎯 Release Blockers

**BLOCKING RELEASE:**
- Issue #1: WebSocket Connection Failure (P0)
- Issue #2: Game Rounds Not Testable (P0)

**SHOULD FIX BEFORE RELEASE:**
- Issue #3: WebSocket Event Handler Issues (P1)
- Issue #4: WebSocket CORS Configuration (P1)

## 📋 Next Actions

1. **Immediate (P0):** Fix WebSocket connection issues
2. **Short-term (P1):** Resolve event handler and CORS issues
3. **Medium-term (P2):** Performance testing and optimization
4. **Long-term (P3):** Monitoring and infrastructure improvements

---
*Last Updated: 2024-01-14*
*Next Review: 2024-01-15*
