# Runbook: Деплой и Rollback

## Обзор

Этот runbook описывает процедуры развертывания и отката изменений в системе Erudit Battle.

## Окружения

### Staging
- **URL**: http://localhost:3001
- **База данных**: erudit_staging
- **Redis**: localhost:6380
- **Порт**: 3001

### Production
- **URL**: http://localhost:3000
- **База данных**: erudit
- **Redis**: localhost:6379
- **Порт**: 3000

## Процедуры деплоя

### 1. Автоматический деплой

#### Staging (при push в develop)

```bash
# Push в ветку develop запускает staging деплой
git push origin develop
```

#### Production (при push в main)

```bash
# Push в main запускает production деплой
git push origin main
```

### 2. Ручной деплой

#### Staging

```powershell
# Деплой в staging
.\scripts\deploy-staging.ps1

# Принудительный деплой (перезапуск)
.\scripts\deploy-staging.ps1 -Force
```

#### Production

```powershell
# Деплой в production (требует подтверждения)
.\scripts\deploy-production.ps1

# Деплой с пропуском тестов
.\scripts\deploy-production.ps1 -SkipTests
```

### 3. Деплой через Docker Compose

#### Staging

```bash
# Остановить текущую версию
docker-compose -f docker-compose.staging.yml down

# Запустить новую версию
docker-compose -f docker-compose.staging.yml up -d

# Проверить статус
docker-compose -f docker-compose.staging.yml ps
```

#### Production

```bash
# Остановить текущую версию
docker-compose down

# Запустить новую версию
docker-compose up -d

# Проверить статус
docker-compose ps
```

## Процедуры Rollback

### 1. Автоматический Rollback

Система автоматически выполняет rollback при:
- Неудачных smoke тестах после деплоя
- Health check не проходит в течение 5 минут
- Критических ошибках в логах (> 5% 5xx ошибок)

### 2. Быстрый Rollback (до 2 минут)

```bash
# Остановить приложение
docker-compose stop app

# Запустить предыдущую версию
docker-compose up -d app:previous

# Проверить статус
curl -f http://localhost:3000/health
```

### 3. Полный Rollback (до 10 минут)

#### Создание бэкапа

```bash
# Бэкап базы данных
pg_dump $DATABASE_URL > backup_$(date +%Y%m%d_%H%M%S).sql

# Бэкап Redis
redis-cli --rdb backup_redis_$(date +%Y%m%d_%H%M%S).rdb

# Бэкап медиафайлов
aws s3 sync s3://your-bucket/media/ s3://your-bucket/backups/media_$(date +%Y%m%d_%H%M%S)/
```

#### Восстановление

```bash
# Восстановить базу данных
psql $DATABASE_URL < backup_20241201_120000.sql

# Восстановить Redis
redis-cli --rdb backup_redis_20241201_120000.rdb

# Восстановить медиафайлы
aws s3 sync s3://your-bucket/backups/media_20241201_120000/ s3://your-bucket/media/
```

### 4. Rollback через скрипты

```powershell
# Rollback staging
.\scripts\rollback.ps1 -Environment staging

# Rollback production
.\scripts\rollback.ps1 -Environment production

# Rollback к конкретной версии
.\scripts\rollback.ps1 -Environment production -Version "abc123"

# Принудительный rollback
.\scripts\rollback.ps1 -Environment production -Force
```

## Проверка деплоя

### 1. Health Checks

#### Staging
```bash
curl -f http://localhost:3001/api/health
```

#### Production
```bash
curl -f http://localhost:3000/api/health
```

#### Ожидаемый ответ
```json
{
  "status": "healthy",
  "timestamp": "2024-12-01T12:00:00.000Z",
  "services": {
    "database": "connected",
    "redis": "connected",
    "websocket": "active"
  },
  "version": "1.2.3",
  "uptime": 3600
}
```

### 2. Smoke Tests

```bash
# Запустить smoke тесты
npx cypress run --spec "cypress/e2e/smoke.cy.js"

# Smoke тесты для staging
npx cypress run --spec "cypress/e2e/smoke.cy.js" --config baseUrl=http://localhost:3001
```

### 3. Функциональные тесты

```bash
# Тест импорта паков
node scripts/test-qa-moderation.js

# Тест синхронизации
node scripts/test-server-sync.js

# Тест медиа обработки
node scripts/test-media-processing.js
```

## Мониторинг деплоя

### 1. Логи

#### Staging
```bash
# Логи приложения
docker-compose -f docker-compose.staging.yml logs -f app

# Логи базы данных
docker-compose -f docker-compose.staging.yml logs -f postgres

# Логи Redis
docker-compose -f docker-compose.staging.yml logs -f redis
```

#### Production
```bash
# Логи приложения
docker-compose logs -f app

# Логи базы данных
docker-compose logs -f postgres

# Логи Redis
docker-compose logs -f redis
```

### 2. Метрики

#### Производительность
- Время ответа API
- Использование CPU/памяти
- Количество активных соединений

#### Ошибки
- Количество 4xx/5xx ошибок
- Ошибки базы данных
- Ошибки WebSocket

#### Бизнес-метрики
- Количество активных игр
- Успешность деплоя
- Время восстановления

### 3. Алерты

```yaml
# monitoring/alerts.yml
alerts:
  - name: "Deployment Failed"
    condition: "deployment_status == 'failed'"
    severity: "critical"
    
  - name: "Health Check Failed"
    condition: "health_check_status != 'healthy'"
    severity: "critical"
    
  - name: "High Error Rate"
    condition: "error_rate > 5%"
    severity: "warning"
    
  - name: "High Response Time"
    condition: "response_time > 5s"
    severity: "warning"
```

## Troubleshooting

### Проблема: Деплой зависает

**Симптомы:**
- Деплой не завершается
- Высокая нагрузка на систему
- Ошибки в логах

**Решение:**
1. Проверить доступность Docker
2. Проверить свободное место на диске
3. Проверить сетевую связность
4. Отменить деплой и повторить

```bash
# Отменить деплой
docker-compose down

# Проверить ресурсы
docker system df
docker system prune

# Повторить деплой
docker-compose up -d
```

### Проблема: Health Check не проходит

**Симптомы:**
- 503 ошибки
- Недоступность API
- Ошибки подключения к БД

**Решение:**
1. Проверить статус сервисов
2. Проверить конфигурацию
3. Проверить логи ошибок
4. Выполнить rollback

```bash
# Проверить статус сервисов
docker-compose ps

# Проверить логи
docker-compose logs app | tail -50

# Проверить подключение к БД
docker-compose exec app npx prisma db pull
```

### Проблема: Smoke тесты не проходят

**Симптомы:**
- Тесты падают после деплоя
- Функциональность не работает
- Ошибки в браузере

**Решение:**
1. Проверить функциональность вручную
2. Проверить конфигурацию тестов
3. Исправить проблемы
4. Выполнить rollback при необходимости

```bash
# Запустить тесты с детальным выводом
npx cypress run --spec "cypress/e2e/smoke.cy.js" --headed

# Проверить конфигурацию
cat cypress.config.ts

# Проверить переменные окружения
cat .env
```

## Планирование деплоя

### 1. Подготовка

- [ ] Код протестирован локально
- [ ] Unit тесты проходят
- [ ] E2E тесты проходят
- [ ] Документация обновлена
- [ ] Бэкап создан

### 2. Деплой в Staging

- [ ] Деплой в staging выполнен
- [ ] Smoke тесты проходят
- [ ] Функциональность проверена
- [ ] Производительность приемлема

### 3. Деплой в Production

- [ ] Деплой в production выполнен
- [ ] Health check проходит
- [ ] Smoke тесты проходят
- [ ] Мониторинг настроен
- [ ] Команда уведомлена

### 4. Пост-деплой

- [ ] Мониторинг в течение 1 часа
- [ ] Проверка логов
- [ ] Проверка метрик
- [ ] Документирование результатов

## Контакты

- **Разработчик**: dev-team@erudit-battle.com
- **DevOps**: devops@erudit-battle.com
- **Экстренная связь**: +7-XXX-XXX-XXXX
