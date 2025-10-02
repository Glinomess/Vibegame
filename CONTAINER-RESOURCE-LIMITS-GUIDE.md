# Container Resource Limits Guide

## Обзор

Этот документ содержит практические примеры и руководство по настройке лимитов ресурсов для Docker контейнеров.

## 🚀 Быстрый старт

### Базовые лимиты для веб-приложения

```bash
docker run -d --name app \
  --memory=512m --memory-swap=1g \
  --memory-reservation=384m \
  --cpus="1.5" \
  --pids-limit=256 \
  --oom-kill-disable=false \
  --log-driver=json-file --log-opt max-size=10m --log-opt max-file=3 \
  your-image:latest
```

### Лимиты для базы данных

```bash
docker run -d --name db \
  --memory=1g --memory-swap=2g \
  --memory-reservation=768m \
  --cpus="2.0" \
  --pids-limit=512 \
  --oom-kill-disable=false \
  --log-driver=json-file --log-opt max-size=10m --log-opt max-file=3 \
  -e POSTGRES_PASSWORD=password \
  postgres:16-alpine
```

### Лимиты для Redis

```bash
docker run -d --name redis \
  --memory=256m --memory-swap=512m \
  --memory-reservation=192m \
  --cpus="0.5" \
  --pids-limit=128 \
  --oom-kill-disable=false \
  --log-driver=json-file --log-opt max-size=10m --log-opt max-file=3 \
  redis:7-alpine
```

## 📊 Мониторинг ресурсов

### Использование скрипта мониторинга

```powershell
# Базовый мониторинг
.\docker-resource-monitor.ps1

# Детальный мониторинг с лимитами
.\docker-resource-monitor.ps1 -Detailed

# Непрерывный мониторинг
.\docker-resource-monitor.ps1 -Watch

# Мониторинг каждые 2 секунды
.\docker-resource-monitor.ps1 -Watch -Interval 2
```

### Использование скрипта запуска контейнеров

```powershell
# Запуск веб-приложения с лимитами
.\docker-run-with-limits.ps1 -Image nginx:alpine -Name my-web-app

# Запуск базы данных с лимитами
.\docker-run-with-limits.ps1 -Image postgres:16-alpine -Name my-db

# Запуск Redis с лимитами
.\docker-run-with-limits.ps1 -Image redis:7-alpine -Name my-redis
```

## 🐳 Docker Compose с лимитами

### Пример конфигурации

```yaml
version: '3.9'
services:
  web:
    image: nginx:alpine
    container_name: my-web-app
    restart: unless-stopped
    ports:
      - "8080:80"
    # Resource limits
    deploy:
      resources:
        limits:
          memory: 512m
          cpus: '1.5'
        reservations:
          memory: 384m
          cpus: '1.0'
    # Additional container limits
    mem_limit: 512m
    memswap_limit: 1g
    mem_reservation: 384m
    cpus: 1.5
    pids_limit: 256
    oom_kill_disable: false
    logging:
      driver: json-file
      options:
        max-size: "10m"
        max-file: "3"
    # Health check
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 10s

  database:
    image: postgres:16-alpine
    container_name: my-database
    restart: unless-stopped
    environment:
      POSTGRES_DB: myapp
      POSTGRES_USER: user
      POSTGRES_PASSWORD: password
    volumes:
      - postgres-data:/var/lib/postgresql/data
    ports:
      - "5432:5432"
    # Resource limits for database
    deploy:
      resources:
        limits:
          memory: 1g
          cpus: '2.0'
        reservations:
          memory: 768m
          cpus: '1.0'
    mem_limit: 1g
    memswap_limit: 2g
    mem_reservation: 768m
    cpus: 2.0
    pids_limit: 512
    oom_kill_disable: false
    logging:
      driver: json-file
      options:
        max-size: "10m"
        max-file: "3"
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U user -d myapp"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 30s

volumes:
  postgres-data:
```

## 🔧 Параметры лимитов

### Память

| Параметр | Описание | Пример |
|----------|----------|---------|
| `--memory` | Жёсткий лимит памяти | `512m`, `1g` |
| `--memory-swap` | Общий лимит (RAM + swap) | `1g`, `2g` |
| `--memory-reservation` | Мягкая бронь для планировщика | `384m`, `768m` |

### CPU

| Параметр | Описание | Пример |
|----------|----------|---------|
| `--cpus` | Количество CPU ядер | `1.5`, `2.0` |
| `--cpu-quota` | Квота CPU (микросекунды) | `150000` |
| `--cpu-period` | Период CPU (микросекунды) | `100000` |

### Процессы

| Параметр | Описание | Пример |
|----------|----------|---------|
| `--pids-limit` | Максимум процессов | `256`, `512` |

### Логи

| Параметр | Описание | Пример |
|----------|----------|---------|
| `--log-driver` | Драйвер логов | `json-file` |
| `--log-opt max-size` | Максимальный размер лог-файла | `10m`, `50m` |
| `--log-opt max-file` | Максимальное количество лог-файлов | `3`, `5` |

## 📈 Рекомендации по лимитам

### Веб-приложения
- **Память**: 512MB - 1GB
- **CPU**: 1-2 ядра
- **PIDs**: 256-512

### Базы данных
- **Память**: 1GB - 4GB
- **CPU**: 2-4 ядра
- **PIDs**: 512-1024

### Кэш (Redis)
- **Память**: 256MB - 1GB
- **CPU**: 0.5-1 ядро
- **PIDs**: 128-256

### Микросервисы
- **Память**: 256MB - 512MB
- **CPU**: 0.5-1 ядро
- **PIDs**: 128-256

## 🚨 Мониторинг и алерты

### Проверка использования ресурсов

```bash
# Статистика в реальном времени
docker stats

# Статистика конкретного контейнера
docker stats my-container

# Информация о лимитах
docker inspect my-container --format '{{.HostConfig.Memory}}'
```

### Настройка алертов

```powershell
# Скрипт для проверки превышения лимитов
$containers = docker ps --format "{{.Names}}"
foreach ($container in $containers) {
    $stats = docker stats $container --no-stream --format "{{.MemPerc}}"
    $memPerc = [double]($stats -replace '%', '')
    if ($memPerc -gt 80) {
        Write-Warning "Container $container is using $memPerc% memory!"
    }
}
```

## 🔍 Troubleshooting

### Проблема: Контейнер не запускается
**Причина**: Недостаточно ресурсов
**Решение**: Увеличьте лимиты или освободите ресурсы

### Проблема: OOM (Out of Memory)
**Причина**: Превышен лимит памяти
**Решение**: Увеличьте `--memory` или `--memory-swap`

### Проблема: Медленная работа
**Причина**: Недостаточно CPU
**Решение**: Увеличьте `--cpus` или `--cpu-quota`

### Проблема: Слишком много процессов
**Причина**: Превышен лимит PIDs
**Решение**: Увеличьте `--pids-limit`

## 📚 Дополнительные ресурсы

- [Docker run reference](https://docs.docker.com/engine/reference/run/)
- [Docker Compose file reference](https://docs.docker.com/compose/compose-file/)
- [Resource management in Docker](https://docs.docker.com/config/containers/resource_constraints/)
- [Logging drivers](https://docs.docker.com/config/containers/logging/)

## 🎯 Лучшие практики

1. **Всегда устанавливайте лимиты** - даже для разработки
2. **Мониторьте использование ресурсов** - используйте скрипты мониторинга
3. **Настройте ротацию логов** - предотвратите переполнение диска
4. **Используйте health checks** - для автоматического восстановления
5. **Тестируйте лимиты** - убедитесь, что приложение работает в рамках ограничений
6. **Документируйте лимиты** - для команды и CI/CD
7. **Планируйте масштабирование** - учитывайте рост нагрузки
