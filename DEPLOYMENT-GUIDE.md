# Руководство по деплою Erudit Battle

## Обзор

Этот документ описывает процесс деплоя и эксплуатации приложения Erudit Battle с использованием staging окружения, CI/CD пайплайна и системы роллбэка.

## Архитектура деплоя

### Окружения

1. **Development** - локальная разработка
2. **Staging** - тестовое окружение для проверки перед продакшеном
3. **Production** - продакшен окружение

### CI/CD Пайплайн

```
Code Push → Build → Unit Tests → E2E Tests → Deploy Staging → Smoke Tests → Manual Approval → Deploy Production
```

## Настройка окружений

### Staging окружение

Staging окружение настроено с отдельными портами и конфигурациями:

- **Порт приложения**: 3001
- **Порт PostgreSQL**: 5433
- **Порт Redis**: 6380
- **База данных**: erudit_staging
- **Конфигурация**: `env.staging`

### Production окружение

- **Порт приложения**: 3000
- **Порт PostgreSQL**: 5432
- **Порт Redis**: 6379
- **База данных**: erudit
- **Конфигурация**: `env.production`

## Деплой в Staging

### Автоматический деплой

Staging деплой запускается автоматически при push в ветку `develop`:

```bash
# Push в develop запускает CI/CD
git push origin develop
```

### Ручной деплой

```powershell
# Деплой в staging
.\scripts\deploy-staging.ps1

# Деплой с пропуском тестов
.\scripts\deploy-staging.ps1 -SkipTests

# Принудительный деплой (перезапуск)
.\scripts\deploy-staging.ps1 -Force
```

### Проверка деплоя

После деплоя проверьте:

1. **Health endpoint**: http://localhost:3001/api/health
2. **Smoke тесты**: автоматически запускаются после деплоя
3. **Логи**: `docker-compose -f docker-compose.staging.yml logs app`

## Деплой в Production

### Автоматический деплой

Production деплой запускается автоматически при push в ветку `main` после успешного деплоя в staging:

```bash
# Push в main запускает production деплой
git push origin main
```

### Ручной деплой

```powershell
# Деплой в production (требует подтверждения)
.\scripts\deploy-production.ps1
```

## Роллбэк

### Автоматический роллбэк

Роллбэк запускается автоматически если:
- Smoke тесты не прошли после деплоя
- Health check не проходит в течение 5 минут
- Критические ошибки в логах

### Ручной роллбэк

```powershell
# Роллбэк staging окружения
.\scripts\rollback.ps1 -Environment staging

# Роллбэк production окружения
.\scripts\rollback.ps1 -Environment production

# Роллбэк к конкретной версии
.\scripts\rollback.ps1 -Environment production -Version "abc123"
```

### Быстрый роллбэк

```bash
# Остановить приложение
docker-compose stop app

# Запустить предыдущую версию
docker-compose up -d app:previous
```

## Мониторинг

### Health Checks

- **Staging**: http://localhost:3001/api/health
- **Production**: http://localhost:3000/api/health

### Логи

```bash
# Staging логи
docker-compose -f docker-compose.staging.yml logs -f app

# Production логи
docker-compose logs -f app
```

### Метрики

- Время ответа API
- Использование памяти
- Количество ошибок
- WebSocket соединения

## Фича-флаги

### Управление фича-флагами

```bash
# Получить текущие флаги
curl http://localhost:3000/api/feature-flags

# Обновить флаги (требует админ права)
curl -X PUT http://localhost:3000/api/feature-flags \
  -H "Content-Type: application/json" \
  -d '{"mediaRounds": true, "analytics": false}'

# Сбросить флаги к значениям по умолчанию
curl -X POST http://localhost:3000/api/feature-flags/reset
```

### Доступные флаги

- `mediaRounds` - медиа-раунды
- `analytics` - аналитика
- `sentry` - мониторинг ошибок
- `newUI` - новый интерфейс
- `experimentalFeatures` - экспериментальные функции

## Troubleshooting

### Проблемы с деплоем

1. **Build failed**
   ```bash
   # Проверить логи сборки
   docker-compose logs build
   
   # Очистить кэш
   docker system prune -a
   ```

2. **Health check failed**
   ```bash
   # Проверить статус контейнеров
   docker-compose ps
   
   # Проверить логи приложения
   docker-compose logs app
   ```

3. **Smoke tests failed**
   ```bash
   # Запустить тесты локально
   npx cypress run --spec "cypress/e2e/smoke.cy.js"
   
   # Проверить доступность приложения
   curl http://localhost:3001/api/health
   ```

### Проблемы с роллбэком

1. **Роллбэк не работает**
   ```bash
   # Проверить git историю
   git log --oneline -10
   
   # Проверить доступность бэкапа
   ls -la backups/
   ```

2. **База данных не восстанавливается**
   ```bash
   # Восстановить из бэкапа
   docker exec -i erudit-postgres psql -U erudit -d erudit < backup.sql
   ```

## Безопасность

### Переменные окружения

- Никогда не коммитьте `.env` файлы
- Используйте разные ключи для staging и production
- Регулярно ротируйте секреты

### Доступ к окружениям

- Staging доступен только для команды разработки
- Production требует дополнительной аутентификации
- Все действия логируются

## Контакты

- **DevOps**: devops@erudit-battle.com
- **Slack**: #deployments
- **Документация**: [Internal Wiki](https://wiki.erudit-battle.com)
