# K6 Load Testing Suite для Erudit Battle

Этот пакет содержит набор нагрузочных тестов для проверки производительности приложения Erudit Battle под нагрузкой.

## Требования

### Установка k6

**Windows:**
```powershell
choco install k6
```

**macOS:**
```bash
brew install k6
```

**Linux:**
```bash
wget https://github.com/grafana/k6/releases/download/v0.47.0/k6-v0.47.0-linux-amd64.tar.gz
tar -xzf k6-v0.47.0-linux-amd64.tar.gz
sudo mv k6 /usr/local/bin/
```

Или посетите: https://k6.io/docs/get-started/installation/

### Системные требования

- Node.js 18+ (для сервера)
- PostgreSQL 16+ (база данных)
- Redis 7+ (кэш и состояние)
- Минимум 8 ГБ RAM для полного набора тестов

## Тесты

### 1. WebSocket Load Test (`websocket-load-test.js`)

**Цель:** Проверить, что система может обрабатывать 10 комнат × 10-20 игроков одновременно.

**Ключевые метрики:**
- `ws_connections` - количество успешных WebSocket соединений
- `connection_success_rate` - процент успешных подключений (>95%)
- `room_join_success_rate` - процент успешных присоединений к комнатам (>95%)
- `round_tick_latency` - задержка round:tick событий (p95 < 200ms)
- `ws_errors` - количество ошибок WebSocket (<50)

**Пороги успеха:**
- ✓ Минимум 180 успешных соединений
- ✓ 95% успешных подключений
- ✓ 95% успешных присоединений к комнатам
- ✓ 95% тиков приходят с задержкой <200ms
- ✓ Менее 50 ошибок WebSocket

**Запуск:**
```bash
k6 run k6/websocket-load-test.js
```

### 2. Round:Tick Stress Test (`round-tick-stress-test.js`)

**Цель:** Проверить стабильность системы round:tick без лагов >200мс.

**Ключевые метрики:**
- `tick_latency` - задержка получения тиков
  - p50 < 50ms
  - p95 < 150ms
  - p99 < 200ms
  - max < 500ms
- `tick_jitter` - вариация между тиками (p95 < 100ms)
- `tick_consistency_rate` - консистентность тиков (>95%)
- `ticks_missed` - количество пропущенных тиков (<10)
- `ticks_late_over_200ms` - количество опоздавших тиков (<20)

**Пороги успеха:**
- ✓ P99 задержки < 200ms
- ✓ Максимальная задержка < 500ms
- ✓ P95 джиттера < 100ms
- ✓ 95% тиков приходят вовремя
- ✓ Менее 10 пропущенных тиков
- ✓ Менее 20 тиков с задержкой >200ms

**Запуск:**
```bash
k6 run k6/round-tick-stress-test.js
```

### 3. HLS Streaming Test (`hls-streaming-test.js`)

**Цель:** Проверить стабильность HLS стриминга в 5 одновременных комнатах.

**Ключевые метрики:**
- `hls_manifest_load_time` - время загрузки манифестов
  - p95 < 500ms
  - p99 < 1000ms
- `hls_segment_load_time` - время загрузки сегментов
  - p95 < 1000ms
  - p99 < 2000ms
- `hls_stream_quality_rate` - качество потоков (>95%)
- `hls_buffering_events` - события буферизации (<25)
- `hls_errors` - ошибки HLS (<50)
- `media_sync_latency` - задержка синхронизации медиа (p95 < 300ms)

**Пороги успеха:**
- ✓ P95 загрузки манифестов < 500ms
- ✓ P95 загрузки сегментов < 1000ms
- ✓ 95% потоков поддерживают качество
- ✓ Менее 50 ошибок HLS
- ✓ Менее 25 событий буферизации
- ✓ P95 синхронизации < 300ms

**Запуск:**
```bash
k6 run k6/hls-streaming-test.js
```

## Запуск всех тестов

### Windows (PowerShell)

```powershell
# Запуск всех тестов
.\k6\run-all-tests.ps1

# С кастомными параметрами
.\k6\run-all-tests.ps1 -BaseUrl "http://localhost:8787" -WsUrl "ws://localhost:8787"

# Быстрый режим (меньше итераций)
.\k6\run-all-tests.ps1 -Quick

# Детальный режим (с HTTP дебагом)
.\k6\run-all-tests.ps1 -Detailed
```

### Linux/macOS (Bash)

```bash
# Сделать скрипт исполняемым (только первый раз)
chmod +x k6/run-all-tests.sh

# Запуск всех тестов
./k6/run-all-tests.sh

# С кастомными параметрами
BASE_URL=http://localhost:8787 WS_URL=ws://localhost:8787 ./k6/run-all-tests.sh

# Быстрый режим
QUICK_MODE=true ./k6/run-all-tests.sh

# Детальный режим
DETAILED_MODE=true ./k6/run-all-tests.sh
```

## Конфигурация

Настройки пороговых значений находятся в `k6/config/thresholds.json`:

```json
{
  "websocket": {
    "connection_success_rate": 0.95,
    "tick_latency_p95": 200
  },
  "round_tick": {
    "tick_latency_p99": 200,
    "tick_consistency_rate": 0.95
  },
  "hls_streaming": {
    "stream_quality_rate": 0.95,
    "media_sync_latency_p95": 300
  }
}
```

## Отчеты

Все отчеты сохраняются в директории `k6/reports/`:

- `websocket-load_*.json` - отчеты WebSocket тестов
- `round-tick-stress_*.json` - отчеты тестов round:tick
- `hls-streaming_*.json` - отчеты HLS тестов
- `summary_*.json` - общие отчеты по всем тестам
- `*-performance.html` - HTML отчеты с визуализацией

### Пример HTML отчета

После запуска тестов откройте `k6/reports/tick-performance.html` или `k6/reports/hls-performance.html` в браузере для интерактивного просмотра результатов.

## Интерпретация результатов

### Успешный тест ✓

```
✓ WebSocket connection established
✓ Joined room successfully
✓ tick latency < 200ms
✓ All tests passed!
```

### Неудачный тест ✗

```
✗ tick latency < 200ms (85% passed)
✗ Some tests failed!
```

В случае неудачи проверьте:
1. Логи сервера на наличие ошибок
2. Нагрузку на CPU/RAM
3. Производительность Redis/PostgreSQL
4. Сетевые задержки

## Диагностика проблем

### Высокая задержка tick'ов (>200ms)

**Возможные причины:**
- Перегрузка сервера Node.js
- Медленная работа Redis
- Блокирующие операции в event loop
- Проблемы с сетью

**Решение:**
1. Проверить нагрузку сервера: `top` или `htop`
2. Проверить производительность Redis: `redis-cli --latency`
3. Оптимизировать код раунда (избегать синхронных операций)
4. Масштабировать horizontally (несколько инстансов)

### Высокий процент ошибок WebSocket

**Возможные причины:**
- Недостаточно файловых дескрипторов
- Ограничения на количество соединений
- Проблемы с CORS/аутентификацией

**Решение:**
1. Увеличить лимиты: `ulimit -n 65536`
2. Настроить Socket.IO для большего количества соединений
3. Проверить настройки CORS в server/src/index.ts

### Проблемы с HLS стримингом

**Возможные причины:**
- Медленная файловая система
- Проблемы с S3/CDN
- Недостаточная пропускная способность

**Решение:**
1. Использовать CDN для медиа файлов
2. Оптимизировать сегменты HLS (уменьшить размер)
3. Включить кэширование на уровне Nginx/CDN
4. Проверить signed URLs (время жизни >2 минут)

## CI/CD интеграция

### GitHub Actions

```yaml
name: Load Tests

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  load-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup k6
        run: |
          wget https://github.com/grafana/k6/releases/download/v0.47.0/k6-v0.47.0-linux-amd64.tar.gz
          tar -xzf k6-v0.47.0-linux-amd64.tar.gz
          sudo mv k6 /usr/local/bin/
      
      - name: Start services
        run: docker-compose up -d
      
      - name: Run load tests
        run: ./k6/run-all-tests.sh
      
      - name: Upload reports
        uses: actions/upload-artifact@v3
        with:
          name: k6-reports
          path: k6/reports/
```

## Приёмка задачи

Для успешной приёмки задачи 5.3 необходимо:

1. ✓ **10 комнат × 10-20 игроков**
   - WebSocket Load Test проходит успешно
   - Все соединения стабильны
   
2. ✓ **round:tick стабильный, без лагов >200мс**
   - Round:Tick Stress Test проходит успешно
   - P99 < 200ms
   - Пропущенных тиков < 10
   
3. ✓ **5 одновременных комнат с HLS**
   - HLS Streaming Test проходит успешно
   - Качество потоков >95%
   - Нет деградации

4. ✓ **Отчёт по метрикам**
   - HTML отчеты сгенерированы
   - JSON данные доступны для анализа
   - Summary report показывает все метрики

## Поддержка

Если у вас возникли проблемы с тестами:
1. Проверьте, что сервер запущен: `http://localhost:8787`
2. Проверьте логи сервера
3. Проверьте конфигурацию в `k6/config/thresholds.json`
4. Используйте детальный режим для дебага: `./k6/run-all-tests.ps1 -Detailed`

## Лицензия

MIT
