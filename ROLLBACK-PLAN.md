# План роллбэка Erudit Battle

## Автоматический роллбэк

### Триггеры для автоматического роллбэка:
1. **Smoke тесты не прошли** после деплоя
2. **Критические ошибки** в логах (5xx ошибки > 5% в течение 5 минут)
3. **Время ответа** превышает 10 секунд
4. **Ошибки базы данных** или Redis

### Процедура автоматического роллбэка:

```bash
# 1. Остановить текущую версию
docker-compose -f docker-compose.prod.yml down

# 2. Восстановить предыдущую версию
docker-compose -f docker-compose.prod.yml up -d --scale app=0
docker-compose -f docker-compose.prod.yml up -d app:previous

# 3. Проверить здоровье
curl -f http://localhost:3000/health

# 4. Запустить smoke тесты
npx cypress run --spec "cypress/e2e/smoke.cy.js"
```

## Ручной роллбэк

### Быстрый роллбэк (до 2 минут):

1. **Остановить приложение:**
   ```bash
   docker-compose -f docker-compose.prod.yml stop app
   ```

2. **Восстановить предыдущий образ:**
   ```bash
   docker-compose -f docker-compose.prod.yml up -d app:previous
   ```

3. **Проверить статус:**
   ```bash
   docker-compose -f docker-compose.prod.yml ps
   curl -f http://localhost:3000/health
   ```

### Полный роллбэк (до 10 минут):

1. **Создать бэкап текущего состояния:**
   ```bash
   # Бэкап базы данных
   pg_dump $DATABASE_URL > backup_$(date +%Y%m%d_%H%M%S).sql
   
   # Бэкап Redis
   redis-cli --rdb backup_redis_$(date +%Y%m%d_%H%M%S).rdb
   ```

2. **Восстановить предыдущую версию:**
   ```bash
   # Восстановить код
   git checkout HEAD~1
   
   # Пересобрать и запустить
   docker-compose -f docker-compose.prod.yml build
   docker-compose -f docker-compose.prod.yml up -d
   ```

3. **Восстановить данные (если необходимо):**
   ```bash
   # Восстановить базу данных
   psql $DATABASE_URL < backup_YYYYMMDD_HHMMSS.sql
   
   # Восстановить Redis
   redis-cli --pipe < backup_redis_YYYYMMDD_HHMMSS.rdb
   ```

## Мониторинг после роллбэка

### Проверки:
- [ ] Приложение отвечает на health endpoint
- [ ] Smoke тесты проходят
- [ ] WebSocket соединения работают
- [ ] Медиа-файлы загружаются
- [ ] База данных доступна
- [ ] Redis доступен

### Логи для проверки:
```bash
# Логи приложения
docker-compose -f docker-compose.prod.yml logs app

# Логи базы данных
docker-compose -f docker-compose.prod.yml logs postgres

# Логи Redis
docker-compose -f docker-compose.prod.yml logs redis
```

## Уведомления

### Автоматические уведомления:
- Slack: #deployments
- Email: devops@erudit-battle.com
- Sentry: автоматическое создание инцидента

### Ручные уведомления:
- Уведомить команду разработки
- Обновить статус в мониторинге
- Создать постмортем (если критично)

## Восстановление после роллбэка

1. **Анализ причин:**
   - Изучить логи
   - Проверить метрики
   - Определить root cause

2. **Исправление:**
   - Создать hotfix
   - Протестировать локально
   - Деплой через staging

3. **Повторный деплой:**
   - Только после исправления
   - Обязательно через staging
   - Дополнительные проверки
