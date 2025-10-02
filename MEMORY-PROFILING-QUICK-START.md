# 🚀 Memory Profiling - Quick Start

## Быстрый старт (5 минут)

### 1. Запуск профилирования
```bash
# Профилирование обеих сервисов на 60 секунд
npm run memory:quick

# Только клиент
npm run memory:quick:client

# Только сервер  
npm run memory:quick:server
```

### 2. Анализ результатов
```bash
# Анализ heap snapshots и логов
npm run memory:analyze

# Очистка старых файлов (старше 7 дней)
npm run memory:cleanup
```

### 3. Мониторинг в реальном времени
```bash
# Запуск мониторинга
npm run memory:monitor

# Остановка: Ctrl+C
```

## Docker профилирование

### 1. Запуск с профилированием
```bash
# Запуск всех сервисов с профилированием
npm run memory:docker:start

# Просмотр логов
npm run memory:docker:logs

# Остановка
npm run memory:docker:stop
```

## Ручное профилирование

### 1. Node.js с inspector
```bash
# Клиент
node --inspect=9229 --heapsnapshot-signal=SIGUSR2 node_modules/.bin/vite

# Сервер
node --inspect=9230 --heapsnapshot-signal=SIGUSR2 server/dist/index.js
```

### 2. Создание heap snapshots
```bash
# Windows
taskkill /PID <pid> /SIGNAL USR2

# Linux/macOS
kill -USR2 <pid>
```

### 3. Анализ в Chrome DevTools
1. Откройте `chrome://inspect`
2. Нажмите "Open dedicated DevTools for Node"
3. Перейдите в Memory tab
4. Сделайте Heap snapshot
5. Сравните снимки

## Тестирование профилирования

### 1. Симуляция утечек памяти
```bash
# Запуск тестового скрипта с утечками
node test-memory-profiling.js --leak

# Нормальное использование
node test-memory-profiling.js --normal
```

## Результаты

### Файлы результатов
- `memory-dumps/heap-*.heapsnapshot` - Heap snapshots
- `memory-dumps/memory-*.log` - Логи использования памяти
- `memory-dumps/memory-report-*.json` - Отчеты анализа

### Анализ утечек
1. **Retained size** - размер удерживаемой памяти
2. **Shallow size** - поверхностный размер объекта
3. **Distance** - расстояние от корня GC
4. **Growth** - рост между снимками

## Типичные проблемы

### Высокое использование памяти
- Проверьте retained size в heap snapshots
- Ищите циклические ссылки
- Проверьте неочищенные timers и event listeners

### Медленная работа
- Увеличьте интервал мониторинга
- Уменьшите детализацию профилирования
- Используйте sampling вместо полного профилирования

### Ошибки Docker
- Проверьте лимиты памяти в docker-compose
- Убедитесь в доступности ресурсов
- Проверьте права доступа к volume

## Полезные команды

```bash
# Просмотр использования памяти процессов
ps aux | grep node

# Docker статистика
docker stats

# Системная память
free -h

# Открытые файлы процесса
lsof -p <pid>
```

## Следующие шаги

1. Запустите `npm run memory:quick`
2. Откройте Chrome DevTools для анализа
3. Изучите `MEMORY-PROFILING-GUIDE.md` для детальной информации
4. Настройте автоматический мониторинг в CI/CD

