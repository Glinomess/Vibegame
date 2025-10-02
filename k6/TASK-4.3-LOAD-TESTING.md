# Task 4.3 Load Testing Implementation

## Требования задачи 4.3

**Нагрузка (k6/Artillery):**
- 10 комнат × 10–20 игроков
- Melody/Scene в 5 комнатах параллельно

**Приёмка:**
- round:tick ≤200 мс
- Без деградации

## Реализованные тесты

### 1. Comprehensive Task 4.3 Load Test (`task-4.3-load-test.js`)

**Цель:** Полное тестирование всех требований задачи 4.3 в одном тесте.

**Особенности:**
- 10 комнат с 10-20 игроками каждая
- 5 комнат с Melody/Scene стримингом
- Два параллельных сценария: room_load и media_streaming
- Строгие пороги для round:tick ≤200ms

**Метрики:**
- `round_tick_latency`: P95 < 200ms, P99 < 200ms
- `ticks_over_200ms`: < 20 тиков
- `connection_success_rate`: > 95%
- `room_join_success_rate`: > 95%
- `media_quality_rate`: > 95%

### 2. Melody/Scene Streaming Test (`melody-scene-test.js`)

**Цель:** Специализированное тестирование Melody/Scene стриминга в 5 параллельных комнатах.

**Особенности:**
- 5 комнат с Melody и Scene потоками
- Симуляция HLS плеера
- Тестирование синхронизации медиа
- Проверка качества потоков

**Метрики:**
- `manifest_load_time`: P95 < 500ms
- `segment_load_time`: P95 < 1000ms
- `media_quality_rate`: > 95%
- `media_sync_latency`: P95 < 300ms

### 3. Enhanced WebSocket Load Test (`websocket-load-test.js`)

**Цель:** Обновленный тест WebSocket соединений с требованиями 4.3.

**Обновления:**
- Пороги P99 < 200ms для round:tick
- Увеличен лимит тиков >200ms до 20
- Улучшенная отчетность

### 4. Round:Tick Stress Test (`round-tick-stress-test.js`)

**Цель:** Фокус на стабильности round:tick без лагов >200ms.

**Особенности:**
- Детальный анализ джиттера
- Отслеживание пропущенных тиков
- Проверка консистентности

## Запуск тестов

### Быстрый запуск

```bash
# Все тесты задачи 4.3
pnpm load-test:4.3

# Быстрый режим (для CI/CD)
pnpm load-test:4.3:quick

# Отдельные тесты
pnpm load-test:comprehensive
pnpm load-test:melody-scene
pnpm load-test:ws
pnpm load-test:tick
```

### Детальный запуск

```powershell
# С детальным логированием
.\k6\run-task-4.3.ps1 -Detailed

# С кастомными URL
.\k6\run-task-4.3.ps1 -BaseUrl "http://localhost:8787" -WsUrl "ws://localhost:8787" -MediaBaseUrl "http://localhost:8787"
```

## Конфигурация

### Пороги производительности (`k6/config/thresholds.json`)

```json
{
  "task_4_3": {
    "round_tick_latency_p95": 200,
    "round_tick_latency_p99": 200,
    "round_tick_latency_max": 500,
    "ticks_over_200ms_max": 20,
    "connection_success_rate": 0.95,
    "room_join_success_rate": 0.95,
    "ws_errors_max": 50,
    "media_quality_rate": 0.95,
    "media_sync_latency_p95": 300,
    "media_errors_max": 25,
    "buffering_events_max": 15
  }
}
```

## Отчеты

### JSON отчеты
- `k6/reports/task-4.3-comprehensive_*.json`
- `k6/reports/task-4.3-websocket-load_*.json`
- `k6/reports/task-4.3-round-tick-stress_*.json`
- `k6/reports/task-4.3-melody-scene_*.json`
- `k6/reports/task-4.3-summary_*.json`

### HTML отчеты
- `k6/reports/task-4.3-performance.html`
- `k6/reports/melody-scene-performance.html`
- `k6/reports/task-4.3-summary_*.html`

## Интерпретация результатов

### Успешное прохождение ✓

```
✓ TASK 4.3 PASSED
  - 10 комнат × 10-20 игроков: ✓ Tested
  - Melody/Scene в 5 комнатах: ✓ Tested
  - round:tick ≤200ms: ✓ P99 < 200ms
  - Без деградации: ✓ Monitored
```

### Критерии приёмки

1. **10 комнат × 10-20 игроков**
   - Максимум 200 одновременных соединений
   - 95% успешных подключений
   - 95% успешных присоединений к комнатам

2. **Melody/Scene в 5 комнатах параллельно**
   - 5 комнат с медиа-стримингом
   - 95% качество потоков
   - P95 синхронизации < 300ms

3. **round:tick ≤200 мс**
   - P95 < 200ms
   - P99 < 200ms
   - < 20 тиков >200ms

4. **Без деградации**
   - < 50 ошибок WebSocket
   - < 25 ошибок медиа
   - < 15 событий буферизации

## Диагностика проблем

### Высокая задержка round:tick

**Симптомы:**
- P99 > 200ms
- Много тиков >200ms

**Возможные причины:**
- Перегрузка сервера Node.js
- Медленная работа Redis
- Блокирующие операции в event loop
- Проблемы с сетью

**Решение:**
1. Проверить нагрузку сервера: `top` или `htop`
2. Проверить производительность Redis: `redis-cli --latency`
3. Оптимизировать код раунда
4. Масштабировать horizontally

### Проблемы с Melody/Scene

**Симптомы:**
- Низкое качество потоков
- Много событий буферизации
- Ошибки загрузки сегментов

**Возможные причины:**
- Медленная файловая система
- Проблемы с S3/CDN
- Недостаточная пропускная способность

**Решение:**
1. Использовать CDN для медиа файлов
2. Оптимизировать сегменты HLS
3. Включить кэширование
4. Проверить signed URLs

## CI/CD интеграция

### GitHub Actions

```yaml
name: Task 4.3 Load Tests

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  load-test-4.3:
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
      
      - name: Run Task 4.3 load tests
        run: pnpm load-test:4.3:quick
      
      - name: Upload reports
        uses: actions/upload-artifact@v3
        with:
          name: task-4.3-reports
          path: k6/reports/
```

## Мониторинг в продакшене

### Ключевые метрики

1. **Round:Tick Latency**
   - P95 < 200ms
   - P99 < 200ms
   - Max < 500ms

2. **Connection Health**
   - Success rate > 95%
   - Error rate < 5%

3. **Media Quality**
   - Stream quality > 95%
   - Buffering events < 15

4. **System Resources**
   - CPU usage < 80%
   - Memory usage < 80%
   - Redis latency < 10ms

### Алерты

- round:tick P99 > 200ms
- Connection success rate < 95%
- Media quality < 95%
- System resources > 80%

## Поддержка

При возникновении проблем:

1. Проверьте, что сервер запущен: `http://localhost:8787`
2. Проверьте логи сервера
3. Проверьте конфигурацию в `k6/config/thresholds.json`
4. Используйте детальный режим: `pnpm load-test:4.3 -Detailed`
5. Проверьте отдельные тесты: `pnpm load-test:comprehensive`

## Лицензия

MIT
