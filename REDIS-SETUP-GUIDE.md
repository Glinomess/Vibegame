# Redis Setup Guide

Это руководство поможет вам настроить подключение к Redis для проекта Erudit Battle.

## 🚀 Быстрый старт

### Вариант 1: Docker (Рекомендуется)

```powershell
# Запустить Redis с помощью Docker Compose
.\scripts\setup-redis.ps1 -Docker

# Или вручную
docker-compose up -d redis
```

### Вариант 2: Локальная установка (Windows)

```powershell
# Установить Redis локально
.\scripts\setup-redis.ps1 -Local
```

### Вариант 3: Тестирование существующего подключения

```powershell
# Проверить подключение к Redis
.\scripts\setup-redis.ps1 -TestOnly
```

## 📋 Предварительные требования

- Node.js (версия 18 или выше)
- Docker Desktop (для Docker варианта)
- Chocolatey (для локальной установки на Windows)

## 🔧 Конфигурация

### Переменные окружения

Создайте файл `.env` на основе `env.example`:

```bash
# Redis Configuration
REDIS_URL=redis://localhost:6379
```

### Docker Compose конфигурация

Redis уже настроен в `docker-compose.yml`:

```yaml
redis:
  image: redis:7-alpine
  container_name: erudit-redis
  restart: unless-stopped
  command: ["redis-server", "--save", "", "--appendonly", "no", "--maxmemory", "200mb", "--maxmemory-policy", "allkeys-lru"]
  ports:
    - "6379:6379"
  # Resource limits
  mem_limit: 256m
  memswap_limit: 512m
  mem_reservation: 192m
  cpus: 0.5
```

## 🧪 Тестирование

### Автоматическое тестирование

```powershell
# Запустить тест подключения
node test-redis-connection.js
```

### Ручное тестирование

```bash
# Подключиться к Redis CLI
redis-cli

# Или через Docker
docker exec -it erudit-redis redis-cli
```

## 📊 Мониторинг

### Просмотр логов Redis

```powershell
# Docker логи
docker-compose logs redis

# Следить за логами в реальном времени
docker-compose logs -f redis
```

### Проверка статуса

```powershell
# Статус контейнера
docker-compose ps redis

# Информация о Redis
docker exec -it erudit-redis redis-cli info
```

## 🔧 Использование в коде

Redis уже интегрирован в проект через `server/src/redis.ts`:

```typescript
import { redis, CacheManager, RoomStateCache } from './redis';

// Базовые операции
await redis.set('key', 'value');
const value = await redis.get('key');

// Кэш менеджер
await CacheManager.set('cache:key', { data: 'value' }, 3600);
const cached = await CacheManager.get('cache:key');

// Кэш состояния комнат
await RoomStateCache.setRoom('room123', { players: [] });
const room = await RoomStateCache.getRoom('room123');
```

## 🛠️ Устранение неполадок

### Проблема: Connection refused

```powershell
# Проверить, запущен ли Redis
docker-compose ps redis

# Перезапустить Redis
docker-compose restart redis
```

### Проблема: Redis не отвечает

```powershell
# Проверить логи
docker-compose logs redis

# Проверить использование памяти
docker stats erudit-redis
```

### Проблема: Порт занят

```powershell
# Проверить, что использует порт 6379
netstat -ano | findstr :6379

# Остановить все контейнеры
docker-compose down
```

## 📈 Производительность

### Настройки памяти

Redis настроен с ограничениями памяти:
- Максимум: 200MB
- Политика: `allkeys-lru` (удаление наименее используемых ключей)

### Мониторинг производительности

```powershell
# Информация о памяти
docker exec -it erudit-redis redis-cli info memory

# Количество ключей
docker exec -it erudit-redis redis-cli dbsize

# Статистика команд
docker exec -it erudit-redis redis-cli info stats
```

## 🔒 Безопасность

### Настройки безопасности

- Redis работает только на localhost (для разработки)
- Нет аутентификации (только для разработки)
- Ограниченная память для предотвращения DoS

### Для продакшена

Обновите настройки в `.env`:

```bash
# Безопасный URL с паролем
REDIS_URL=redis://:password@redis-server:6379

# Или с TLS
REDIS_URL=rediss://:password@redis-server:6380
```

## 📚 Дополнительные ресурсы

- [Redis Documentation](https://redis.io/documentation)
- [ioredis (Node.js клиент)](https://github.com/luin/ioredis)
- [Docker Redis Image](https://hub.docker.com/_/redis)

## 🆘 Поддержка

Если у вас возникли проблемы:

1. Проверьте логи: `docker-compose logs redis`
2. Запустите тест: `node test-redis-connection.js`
3. Проверьте статус: `docker-compose ps redis`
4. Перезапустите: `docker-compose restart redis`


