# Memory Profiling Guide for Erudit Battle

Этот гайд описывает как настроить и использовать профилирование памяти для выявления утечек памяти в приложении Erudit Battle.

## 🚀 Быстрый старт

### 1. Профилирование в режиме разработки

```bash
# Запустить профилирование для обеих сервисов
npm run memory:quick

# Профилирование только клиента
npm run memory:quick:client

# Профилирование только сервера
npm run memory:quick:server
```

### 2. Профилирование в Docker

```bash
# Запустить с профилированием памяти
npm run memory:docker:start

# Просмотр логов
npm run memory:docker:logs

# Остановить
npm run memory:docker:stop
```

## 📊 Методы профилирования

### Node.js профилирование

#### 1. Chrome DevTools Inspector

```bash
# Запуск с inspector
node --inspect app.js

# Запуск с heap snapshot сигналом
node --heapsnapshot-signal=SIGUSR2 app.js

# Запуск с GC трейсингом
node --trace-gc app.js
```

**Анализ в Chrome DevTools:**
1. Откройте `chrome://inspect`
2. Нажмите "Open dedicated DevTools for Node"
3. Перейдите в Memory tab
4. Сделайте Heap snapshot
5. Сравните снимки до/после

#### 2. Автоматические heap snapshots

```bash
# Создать снимок через сигнал
kill -USR2 <pid>

# Или через PowerShell
taskkill /PID <pid> /SIGNAL USR2
```

### Docker профилирование

#### 1. Ограничения памяти

```yaml
# docker-compose.yml
services:
  app:
    deploy:
      resources:
        limits:
          memory: 512M
    mem_limit: 512m
    memswap_limit: 1g
```

#### 2. Мониторинг в реальном времени

```bash
# Просмотр использования памяти контейнеров
docker stats

# Детальная информация о контейнере
docker inspect <container_id> | grep -i memory

# Логи контейнера
docker logs <container_id> | grep -i memory
```

## 🔧 Инструменты

### 1. PowerShell скрипты

- `scripts/memory-profiling.ps1` - Основной скрипт профилирования
- `scripts/quick-memory-profile.ps1` - Быстрое профилирование
- `scripts/memory-analysis.js` - Анализ результатов
- `scripts/memory-monitor.js` - Мониторинг в реальном времени

### 2. Docker Compose файлы

- `docker-compose.memory-profiling.yml` - Конфигурация с профилированием
- `Dockerfile.client.memory` - Dockerfile для клиента
- `server/Dockerfile.memory` - Dockerfile для сервера

## 📈 Анализ результатов

### 1. Heap Snapshots

**Что искать:**
- Retained size (размер удерживаемой памяти)
- Shallow size (поверхностный размер)
- Distance (расстояние от корня)

**Подозрительные паттерны:**
- Большое количество объектов одного типа
- Цепочки ссылок без корня
- Рост retained size между снимками

### 2. Memory Logs

**Анализ трендов:**
- Постоянный рост памяти
- Резкие скачки
- Плато после роста

### 3. GC Logs

**Параметры для анализа:**
- Частота сборки мусора
- Время сборки мусора
- Освобожденная память

## 🚨 Типичные утечки памяти

### 1. Event Listeners

```javascript
// ❌ Плохо - не удаляется listener
element.addEventListener('click', handler);

// ✅ Хорошо - удаляется listener
element.addEventListener('click', handler);
element.removeEventListener('click', handler);
```

### 2. Timers

```javascript
// ❌ Плохо - не очищается timer
setInterval(callback, 1000);

// ✅ Хорошо - очищается timer
const timer = setInterval(callback, 1000);
clearInterval(timer);
```

### 3. Closures

```javascript
// ❌ Плохо - замыкание удерживает ссылки
function createHandler() {
  const largeObject = new Array(1000000);
  return function() {
    // largeObject остается в памяти
  };
}

// ✅ Хорошо - освобождаем ссылки
function createHandler() {
  const largeObject = new Array(1000000);
  return function() {
    // используем largeObject
    largeObject = null; // освобождаем ссылку
  };
}
```

### 4. DOM References

```javascript
// ❌ Плохо - удерживает DOM элементы
const elements = document.querySelectorAll('.item');

// ✅ Хорошо - очищаем ссылки
const elements = document.querySelectorAll('.item');
elements = null;
```

## 🔍 Команды для диагностики

### 1. Системные команды

```bash
# Просмотр использования памяти процесса
ps aux | grep node

# Детальная информация о памяти
cat /proc/<pid>/status | grep -i memory

# Открытые файлы процесса
lsof -p <pid>

# Системные вызовы процесса
strace -f -p <pid>
```

### 2. Node.js команды

```bash
# Информация о памяти процесса
node -e "console.log(process.memoryUsage())"

# Информация о GC
node --trace-gc -e "console.log('GC info')"

# Heap snapshot
node --heapsnapshot-signal=SIGUSR2 app.js
```

## 📋 Чек-лист профилирования

### Перед профилированием
- [ ] Остановить ненужные процессы
- [ ] Очистить кэш браузера
- [ ] Запустить приложение в production режиме
- [ ] Настроить лимиты памяти

### Во время профилирования
- [ ] Сделать baseline snapshot
- [ ] Выполнить типичные действия пользователя
- [ ] Сделать snapshot после нагрузки
- [ ] Мониторить рост памяти

### После профилирования
- [ ] Сравнить snapshots
- [ ] Найти утечки по retained size
- [ ] Проанализировать GC логи
- [ ] Документировать находки

## 🛠️ Настройка для разных сред

### Development
```bash
# Запуск с профилированием
npm run memory:quick

# Мониторинг в реальном времени
npm run memory:monitor
```

### Staging
```bash
# Docker с профилированием
npm run memory:docker:start

# Анализ результатов
npm run memory:analyze
```

### Production
```bash
# Ограниченное профилирование
node --max-old-space-size=512 --heapsnapshot-signal=SIGUSR2 app.js

# Мониторинг через Docker
docker stats <container_id>
```

## 📚 Дополнительные ресурсы

- [Chrome DevTools Memory Tab](https://developers.google.com/web/tools/chrome-devtools/memory-problems)
- [Node.js Memory Management](https://nodejs.org/en/docs/guides/simple-profiling/)
- [Docker Memory Limits](https://docs.docker.com/config/containers/resource_constraints/)
- [Memory Leak Detection](https://www.joyent.com/blog/walmart-node-js-memory-leak)

## 🆘 Устранение неполадок

### Проблема: Heap snapshot не создается
**Решение:** Проверьте права доступа и доступное место на диске

### Проблема: Высокое использование CPU при профилировании
**Решение:** Увеличьте интервал мониторинга или уменьшите детализацию

### Проблема: Docker контейнер не запускается
**Решение:** Проверьте лимиты памяти и доступные ресурсы системы

### Проблема: Неточные результаты профилирования
**Решение:** Убедитесь, что приложение работает в production режиме

