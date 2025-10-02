# Нагрузочное тестирование Erudit Battle

## Обзор

Комплексная система нагрузочного тестирования для проверки производительности и стабильности приложения Erudit Battle под высокой нагрузкой.

## 🎯 Цели

### 1. WebSocket Load Test
- **10 комнат** × **10-20 игроков** одновременно
- Проверка стабильности WebSocket соединений
- Успешность подключений >95%

### 2. Round:Tick Performance Test
- Стабильность `round:tick` событий
- **Задержка <200ms** (P99)
- Отсутствие пропущенных тиков

### 3. HLS Streaming Test
- **5 комнат** с одновременным HLS стримингом
- Качество потоков >95%
- Отсутствие буферизации

## 📦 Установка

### Требования

- **k6** - инструмент нагрузочного тестирования
- **Node.js 18+**
- **PostgreSQL 16+**
- **Redis 7+**

### Установка k6

```bash
# Windows (Chocolatey)
choco install k6

# macOS (Homebrew)
brew install k6

# Linux
wget https://github.com/grafana/k6/releases/download/v0.47.0/k6-v0.47.0-linux-amd64.tar.gz
tar -xzf k6-v0.47.0-linux-amd64.tar.gz
sudo mv k6 /usr/local/bin/
```

## 🚀 Быстрый старт

### 1. Запустите инфраструктуру

```bash
# PostgreSQL и Redis
docker-compose up -d

# Сервер приложения
pnpm dev
```

### 2. Запустите тесты

```bash
# Все тесты
pnpm load-test

# Быстрый режим (для CI/CD)
pnpm load-test:quick

# Отдельные тесты
pnpm load-test:ws    # WebSocket
pnpm load-test:tick  # Round:Tick
pnpm load-test:hls   # HLS Streaming
```

### 3. Просмотрите отчёты

Откройте в браузере:
- `k6/reports/summary_*.html` - сводный отчёт
- `k6/reports/tick-performance.html` - детальный отчёт round:tick
- `k6/reports/hls-performance.html` - детальный отчёт HLS

## 📊 Структура тестов

```
k6/
├── websocket-load-test.js       # 10 комнат × 10-20 игроков
├── round-tick-stress-test.js    # Стабильность round:tick
├── hls-streaming-test.js        # 5 комнат с HLS
├── config/
│   └── thresholds.json          # Пороговые значения
├── reports/                      # Отчёты (генерируются)
├── utils/
│   └── generate-report.js       # Генератор HTML отчётов
├── run-all-tests.ps1            # Windows скрипт
├── run-all-tests.sh             # Linux/macOS скрипт
├── README.md                     # Полная документация
└── QUICK-START.md               # Быстрый старт
```

## 📈 Метрики и пороги

### WebSocket Load Test

| Метрика | Порог | Описание |
|---------|-------|----------|
| `connection_success_rate` | >95% | Успешность подключений |
| `room_join_success_rate` | >95% | Успешность присоединения |
| `ws_connections` | >180 | Количество соединений |
| `ws_errors` | <50 | Количество ошибок |
| `round_tick_latency (p95)` | <200ms | Задержка тиков |

### Round:Tick Stress Test

| Метрика | Порог | Описание |
|---------|-------|----------|
| `tick_latency (p50)` | <50ms | Медианная задержка |
| `tick_latency (p95)` | <150ms | 95-й перцентиль |
| `tick_latency (p99)` | <200ms | 99-й перцентиль |
| `tick_latency (max)` | <500ms | Максимальная задержка |
| `tick_jitter (p95)` | <100ms | Вариация между тиками |
| `tick_consistency_rate` | >95% | Консистентность тиков |
| `ticks_missed` | <10 | Пропущенные тики |
| `ticks_late_over_200ms` | <20 | Опоздавшие тики |

### HLS Streaming Test

| Метрика | Порог | Описание |
|---------|-------|----------|
| `hls_manifest_load_time (p95)` | <500ms | Загрузка манифестов |
| `hls_segment_load_time (p95)` | <1000ms | Загрузка сегментов |
| `hls_stream_quality_rate` | >95% | Качество потоков |
| `hls_buffering_events` | <25 | События буферизации |
| `hls_errors` | <50 | Ошибки HLS |
| `media_sync_latency (p95)` | <300ms | Синхронизация медиа |

## 🔧 Конфигурация

### Пороговые значения

Настройки в `k6/config/thresholds.json`:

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

### Переменные окружения

```bash
# Базовые URL
BASE_URL=http://localhost:8787
WS_URL=ws://localhost:8787
MEDIA_BASE_URL=http://localhost:8787

# Режимы
QUICK_MODE=false    # Быстрый режим (меньше итераций)
DETAILED_MODE=false # Детальный режим (HTTP debug)
```

## 📝 Примеры использования

### Разработка

```bash
# Быстрая проверка перед коммитом
pnpm load-test:quick

# Полный набор тестов
pnpm load-test

# Отдельный тест для дебага
pnpm load-test:tick
```

### Продакшн

```bash
# Тестирование продакшн-сервера
BASE_URL=https://erudit-battle.com WS_URL=wss://erudit-battle.com ./k6/run-all-tests.sh

# С детальными логами
DETAILED_MODE=true BASE_URL=https://erudit-battle.com ./k6/run-all-tests.sh
```

### CI/CD

```yaml
# GitHub Actions
- name: Run load tests
  run: |
    QUICK_MODE=true ./k6/run-all-tests.sh
```

## 📊 Интерпретация результатов

### ✅ Успешное прохождение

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

**Что это значит:**
- Система способна обрабатывать 200+ одновременных игроков
- `round:tick` события приходят стабильно с задержкой <200ms
- HLS потоки работают без деградации
- Система готова к продакшену

### ❌ Неудачное прохождение

```
✗ RoundTick : FAILED
  - tick_latency (p99): 312ms (threshold: <200ms)
  - ticks_missed: 15 (threshold: <10)

Summary:
  Passed: 2 / 3
  Failed: 1 / 3

✗ Some tests failed!
```

**Возможные причины:**
1. Перегрузка сервера (CPU/RAM)
2. Медленная работа Redis/PostgreSQL
3. Блокирующие операции в Node.js
4. Проблемы с сетью

**Решения:**
1. Оптимизировать код раунда
2. Масштабировать horizontally (несколько инстансов)
3. Увеличить ресурсы сервера
4. Оптимизировать запросы к БД

## 🔍 Диагностика проблем

### Высокая задержка тиков (>200ms)

**Проверка:**
```bash
# Нагрузка сервера
top
htop

# Производительность Redis
redis-cli --latency

# Логи сервера
tail -f server/logs/*.log
```

**Решение:**
- Избегать синхронных операций в event loop
- Оптимизировать обработку раундов
- Использовать кэширование
- Масштабировать horizontally

### Ошибки WebSocket

**Проверка:**
```bash
# Лимиты файловых дескрипторов
ulimit -n

# Количество открытых соединений
netstat -an | grep :8787 | wc -l
```

**Решение:**
- Увеличить лимиты: `ulimit -n 65536`
- Настроить Socket.IO для большего количества соединений
- Проверить настройки CORS

### Проблемы с HLS

**Проверка:**
```bash
# Скорость файловой системы
hdparm -t /dev/sda

# Производительность S3/CDN
curl -w "@curl-format.txt" -o /dev/null -s https://your-cdn.com/media/video/scene-001.m3u8
```

**Решение:**
- Использовать CDN для медиа файлов
- Оптимизировать сегменты HLS
- Включить кэширование
- Проверить signed URLs

## 🤖 CI/CD интеграция

### GitHub Actions

Workflow файл: `.github/workflows/load-tests.yml`

**Возможности:**
- Автоматический запуск на push/PR
- Ночные тесты (schedule)
- Комментарии в PR с результатами
- Артефакты с отчётами

**Запуск вручную:**
```bash
# В GitHub UI
Actions → Load Tests (k6) → Run workflow
```

## 📚 Документация

### Основные файлы

- **`k6/README.md`** - полная документация всех тестов
- **`k6/QUICK-START.md`** - быстрый старт
- **`LOAD-TEST-ACCEPTANCE.md`** - критерии приёмки
- **`LOAD-TESTING.md`** (этот файл) - обзор и руководство

### Дополнительные ресурсы

- [k6 Documentation](https://k6.io/docs/)
- [k6 Examples](https://k6.io/docs/examples/)
- [Socket.IO Performance](https://socket.io/docs/v4/performance-tuning/)

## 🎓 Best Practices

### 1. Регулярное тестирование
- Запускайте тесты перед каждым релизом
- Используйте ночные тесты для мониторинга
- Сравнивайте результаты с предыдущими запусками

### 2. Мониторинг метрик
- Отслеживайте тренды в метриках
- Настройте алерты на критические пороги
- Анализируйте отчёты в HTML формате

### 3. Оптимизация
- Начинайте с малых нагрузок
- Постепенно увеличивайте количество VUs
- Профилируйте код при проблемах

### 4. Документирование
- Сохраняйте отчёты для истории
- Документируйте изменения в конфигурации
- Фиксируйте решения проблем

## 🏆 Критерии успеха

### ✅ Система готова к продакшену если:

1. **WebSocket Load Test: PASSED**
   - 200+ одновременных игроков
   - >95% успешных подключений
   - Стабильная работа комнат

2. **Round:Tick Stress Test: PASSED**
   - P99 задержки <200ms
   - <10 пропущенных тиков
   - >95% консистентность

3. **HLS Streaming Test: PASSED**
   - 100+ одновременных стримов
   - >95% качество
   - <25 событий буферизации

4. **Стабильность**
   - Нет memory leaks
   - Нет критических ошибок
   - Предсказуемая производительность

## 🆘 Поддержка

**Проблемы с тестами:**
1. Проверьте документацию: `k6/README.md`
2. Проверьте Quick Start: `k6/QUICK-START.md`
3. Используйте детальный режим: `pnpm load-test -Detailed`
4. Проверьте логи сервера и Redis

**Контакты:**
- Issues: GitHub Issues
- Docs: `k6/README.md`

## 📄 Лицензия

MIT

---

**🎉 Готово к использованию!**

Для начала работы выполните:
```bash
pnpm load-test
```
