# Quick Start - K6 Load Testing

## Установка k6

### Windows (Chocolatey)
```powershell
choco install k6
```

### macOS (Homebrew)
```bash
brew install k6
```

### Linux
```bash
wget https://github.com/grafana/k6/releases/download/v0.47.0/k6-v0.47.0-linux-amd64.tar.gz
tar -xzf k6-v0.47.0-linux-amd64.tar.gz
sudo mv k6 /usr/local/bin/
```

## Запуск

### Все тесты

```bash
# Windows
pnpm load-test

# Linux/macOS
./k6/run-all-tests.sh
```

### Отдельные тесты

```bash
# WebSocket Load Test (10 комнат × 10-20 игроков)
pnpm load-test:ws

# Round:Tick Stress Test (без лагов >200мс)
pnpm load-test:tick

# HLS Streaming Test (5 комнат с медиа)
pnpm load-test:hls
```

### Быстрый режим (для CI/CD)

```bash
pnpm load-test:quick
```

## Просмотр отчётов

После запуска тестов отчёты сохраняются в `k6/reports/`:

1. Откройте HTML отчёт в браузере:
   - `k6/reports/tick-performance.html` - детальный отчёт round:tick
   - `k6/reports/hls-performance.html` - детальный отчёт HLS
   - `k6/reports/summary_*.html` - сводный отчёт всех тестов

2. JSON отчёты для автоматической обработки:
   - `k6/reports/websocket-load_*.json`
   - `k6/reports/round-tick-stress_*.json`
   - `k6/reports/hls-streaming_*.json`
   - `k6/reports/summary_*.json`

## Ожидаемые результаты

✅ **Успешное прохождение:**
- WebSocket: >95% успешных подключений
- Round:Tick: P99 < 200ms
- HLS: >95% качество потоков

❌ **Возможные проблемы:**
- Сервер не запущен → `pnpm dev`
- Redis/PostgreSQL не запущены → `docker-compose up -d`
- Недостаточно ресурсов → закройте другие приложения

## Подробная документация

См. `k6/README.md` для полной документации.
