# K6 Test Reports

Эта директория содержит отчёты нагрузочных тестов.

## Структура

После запуска тестов здесь появятся следующие файлы:

### JSON отчёты

- `websocket-load_YYYYMMDD_HHMMSS.json` - JSON отчёт WebSocket теста
- `round-tick-stress_YYYYMMDD_HHMMSS.json` - JSON отчёт round:tick теста
- `hls-streaming_YYYYMMDD_HHMMSS.json` - JSON отчёт HLS теста
- `summary_YYYYMMDD_HHMMSS.json` - сводный JSON отчёт

### HTML отчёты

- `tick-performance.html` - детальный HTML отчёт round:tick
- `hls-performance.html` - детальный HTML отчёт HLS
- `summary_YYYYMMDD_HHMMSS.html` - сводный HTML отчёт (генерируется отдельно)

## Просмотр отчётов

Откройте HTML файлы в браузере для интерактивного просмотра результатов.

JSON файлы можно использовать для автоматической обработки и анализа.

## Генерация HTML отчёта

Для генерации сводного HTML отчёта из JSON:

```bash
node k6/utils/generate-report.js k6/reports/summary_YYYYMMDD_HHMMSS.json
```

## Очистка

Для удаления всех отчётов:

```bash
# Windows
Remove-Item k6\reports\* -Include *.json,*.html -Exclude README.md,.gitignore

# Linux/macOS
rm k6/reports/*.{json,html}
```
