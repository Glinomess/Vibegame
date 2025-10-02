# Приёмка задачи 5.3: Нагрузочное тестирование (k6)

## Задача

Реализовать нагрузочное тестирование с использованием k6/Artillery для проверки:
- 10 комнат × 10–20 игроков
- round:tick стабильный, без лагов >200мс
- 5 одновременных комнат с HLS

## Критерии приёмки

### 1. ✅ WebSocket Load Test

**Требования:**
- [x] Поддержка 10 комнат одновременно
- [x] От 10 до 20 игроков в каждой комнате
- [x] Все WebSocket соединения стабильны
- [x] Успешность подключений > 95%
- [x] Успешность присоединения к комнатам > 95%

**Реализация:**
- Файл: `k6/websocket-load-test.js`
- Метрики:
  - `ws_connections` - счётчик успешных соединений
  - `connection_success_rate` - процент успешных подключений
  - `room_join_success_rate` - процент успешных присоединений
  - `ws_errors` - счётчик ошибок WebSocket

**Пороги:**
```javascript
thresholds: {
  'ws_connections': ['count > 180'],
  'connection_success_rate': ['rate > 0.95'],
  'room_join_success_rate': ['rate > 0.95'],
  'ws_errors': ['count < 50'],
}
```

**Запуск:**
```bash
k6 run k6/websocket-load-test.js
```

### 2. ✅ Round:Tick Performance Test

**Требования:**
- [x] round:tick события приходят стабильно
- [x] Задержка P95 < 200ms
- [x] Задержка P99 < 200ms
- [x] Максимальная задержка < 500ms
- [x] Пропущенных тиков < 10
- [x] Тиков с задержкой >200ms < 20

**Реализация:**
- Файл: `k6/round-tick-stress-test.js`
- Метрики:
  - `tick_latency` - задержка тиков (Trend)
  - `tick_jitter` - вариация между тиками (Trend)
  - `tick_consistency_rate` - консистентность (Rate)
  - `ticks_missed` - пропущенные тики (Counter)
  - `ticks_late_over_200ms` - опоздавшие тики (Counter)

**Пороги:**
```javascript
thresholds: {
  'tick_latency': [
    'p(50) < 50',
    'p(95) < 150',
    'p(99) < 200',
    'max < 500',
  ],
  'tick_jitter': ['p(95) < 100'],
  'tick_consistency_rate': ['rate > 0.95'],
  'ticks_late_over_200ms': ['count < 20'],
  'ticks_missed': ['count < 10'],
}
```

**Запуск:**
```bash
k6 run k6/round-tick-stress-test.js
```

### 3. ✅ HLS Streaming Test

**Требования:**
- [x] 5 одновременных комнат с HLS потоками
- [x] Загрузка манифестов P95 < 500ms
- [x] Загрузка сегментов P95 < 1000ms
- [x] Качество потоков > 95%
- [x] Событий буферизации < 25
- [x] Ошибок HLS < 50
- [x] Синхронизация медиа P95 < 300ms

**Реализация:**
- Файл: `k6/hls-streaming-test.js`
- Метрики:
  - `hls_manifest_load_time` - время загрузки манифестов (Trend)
  - `hls_segment_load_time` - время загрузки сегментов (Trend)
  - `hls_stream_quality_rate` - качество потоков (Rate)
  - `hls_buffering_events` - события буферизации (Counter)
  - `hls_errors` - ошибки HLS (Counter)
  - `media_sync_latency` - задержка синхронизации (Trend)

**Пороги:**
```javascript
thresholds: {
  'hls_manifest_load_time': [
    'p(95) < 500',
    'p(99) < 1000',
  ],
  'hls_segment_load_time': [
    'p(95) < 1000',
    'p(99) < 2000',
  ],
  'hls_stream_quality_rate': ['rate > 0.95'],
  'hls_buffering_events': ['count < 25'],
  'hls_errors': ['count < 50'],
  'media_sync_latency': ['p(95) < 300'],
}
```

**Запуск:**
```bash
k6 run k6/hls-streaming-test.js
```

### 4. ✅ Автоматизация и скрипты

**Требования:**
- [x] Скрипт для запуска всех тестов (PowerShell)
- [x] Скрипт для запуска всех тестов (Bash)
- [x] Конфигурация пороговых значений
- [x] Автоматическая генерация отчётов

**Реализация:**

**PowerShell (Windows):**
```powershell
.\k6\run-all-tests.ps1
```

Параметры:
- `-BaseUrl` - URL сервера (default: http://localhost:8787)
- `-WsUrl` - WebSocket URL (default: ws://localhost:8787)
- `-Quick` - быстрый режим (меньше итераций)
- `-Detailed` - детальный режим (HTTP дебаг)

**Bash (Linux/macOS):**
```bash
./k6/run-all-tests.sh
```

Переменные окружения:
- `BASE_URL` - URL сервера
- `WS_URL` - WebSocket URL
- `QUICK_MODE` - быстрый режим (true/false)
- `DETAILED_MODE` - детальный режим (true/false)

**Конфигурация:**
- Файл: `k6/config/thresholds.json`
- Формат: JSON с настройками пороговых значений

### 5. ✅ Отчёты по метрикам

**Требования:**
- [x] JSON отчёты по каждому тесту
- [x] HTML отчёты с визуализацией
- [x] Сводный отчёт по всем тестам
- [x] Отображение статуса (PASSED/FAILED)
- [x] Детализация по метрикам

**Реализация:**

**Директория отчётов:** `k6/reports/`

**Файлы отчётов:**
- `websocket-load_YYYYMMDD_HHMMSS.json` - JSON отчёт WebSocket теста
- `round-tick-stress_YYYYMMDD_HHMMSS.json` - JSON отчёт round:tick теста
- `hls-streaming_YYYYMMDD_HHMMSS.json` - JSON отчёт HLS теста
- `tick-performance.html` - HTML отчёт round:tick (детализированный)
- `hls-performance.html` - HTML отчёт HLS (детализированный)
- `summary_YYYYMMDD_HHMMSS.json` - сводный JSON отчёт
- `summary_YYYYMMDD_HHMMSS.html` - сводный HTML отчёт

**Генератор отчётов:**
```bash
node k6/utils/generate-report.js k6/reports/summary_*.json
```

**Формат HTML отчёта:**
- Общая статистика (passed/failed/duration)
- Конфигурация тестов
- Детализация по каждому тесту
- Метрики с порогами и статусами
- Визуализация результатов

## Структура проекта

```
k6/
├── config/
│   └── thresholds.json          # Конфигурация пороговых значений
├── reports/                      # Директория для отчётов (генерируется)
├── utils/
│   └── generate-report.js       # Генератор HTML отчётов
├── websocket-load-test.js       # Тест WebSocket соединений
├── round-tick-stress-test.js    # Тест round:tick производительности
├── hls-streaming-test.js        # Тест HLS стриминга
├── run-all-tests.ps1            # PowerShell скрипт запуска всех тестов
├── run-all-tests.sh             # Bash скрипт запуска всех тестов
└── README.md                     # Документация
```

## Примеры использования

### Быстрый запуск всех тестов

```bash
# Windows
.\k6\run-all-tests.ps1

# Linux/macOS
./k6/run-all-tests.sh
```

### Запуск с кастомными параметрами

```bash
# Windows
.\k6\run-all-tests.ps1 -BaseUrl "http://prod-server:8787" -WsUrl "ws://prod-server:8787"

# Linux/macOS
BASE_URL=http://prod-server:8787 WS_URL=ws://prod-server:8787 ./k6/run-all-tests.sh
```

### Быстрый режим (для CI/CD)

```bash
# Windows
.\k6\run-all-tests.ps1 -Quick

# Linux/macOS
QUICK_MODE=true ./k6/run-all-tests.sh
```

### Генерация HTML отчёта

```bash
node k6/utils/generate-report.js k6/reports/summary_20240101_120000.json
```

## Ожидаемые результаты

### Успешное прохождение всех тестов

```
========================================
  OVERALL TEST RESULTS
========================================

✓ WebSocket : PASSED
✓ RoundTick : PASSED
✓ HLS : PASSED

Summary:
  Passed: 3 / 3
  Failed: 0 / 3
  Total Duration: 12.45 minutes

✓ All tests passed!
```

### Метрики при успешном прохождении

**WebSocket Load Test:**
- Connection Success Rate: >95%
- Room Join Success Rate: >95%
- WebSocket Connections: >180
- WebSocket Errors: <50

**Round:Tick Stress Test:**
- Tick Latency P95: <150ms
- Tick Latency P99: <200ms
- Tick Jitter P95: <100ms
- Tick Consistency Rate: >95%
- Ticks Missed: <10
- Ticks Late (>200ms): <20

**HLS Streaming Test:**
- Manifest Load Time P95: <500ms
- Segment Load Time P95: <1000ms
- Stream Quality Rate: >95%
- Buffering Events: <25
- HLS Errors: <50
- Media Sync Latency P95: <300ms

## Документация

**Основная документация:** `k6/README.md`

Содержит:
- Требования и установка
- Описание всех тестов
- Конфигурация и настройка
- Интерпретация результатов
- Диагностика проблем
- CI/CD интеграция
- Примеры использования

**Данная документация:** `LOAD-TEST-ACCEPTANCE.md`

Содержит:
- Критерии приёмки
- Структура проекта
- Примеры запуска
- Ожидаемые результаты

## Заключение

✅ **Все требования задачи 5.3 выполнены:**

1. ✅ Реализованы k6 тесты для 10 комнат × 10-20 игроков
2. ✅ Проверка round:tick стабильности без лагов >200мс
3. ✅ Тестирование 5 одновременных комнат с HLS
4. ✅ Автоматизация с помощью скриптов
5. ✅ Генерация отчётов по метрикам
6. ✅ Документация и примеры использования

**Система готова к приёмке!**

Для запуска полного набора тестов выполните:
```bash
# Windows
.\k6\run-all-tests.ps1

# Linux/macOS
./k6/run-all-tests.sh
```

После завершения откройте HTML отчёт в браузере для детального анализа результатов.
