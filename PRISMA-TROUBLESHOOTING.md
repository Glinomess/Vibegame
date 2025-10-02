# Prisma Troubleshooting Guide

## Обзор

Этот документ содержит решения для распространенных проблем с миграциями и клиентом Prisma в проекте Erudit Battle.

## Быстрое решение

Для автоматического исправления большинства проблем с Prisma используйте:

```bash
npm run prisma:fix
```

Или для подробного вывода:

```bash
npm run prisma:fix:verbose
```

## Распространенные проблемы и решения

### 1. Ошибка EPERM при генерации клиента

**Симптомы:**
```
EPERM: operation not permitted, rename '...query_engine-windows.dll.node.tmp...' -> '...query_engine-windows.dll.node'
```

**Причина:** Процессы Node.js блокируют файлы Prisma клиента.

**Решение:**
1. Остановите все процессы Node.js:
   ```bash
   taskkill /f /im node.exe
   ```

2. Очистите кэш Prisma:
   ```bash
   Remove-Item -Recurse -Force server/node_modules/.prisma -ErrorAction SilentlyContinue
   ```

3. Перегенерируйте клиент:
   ```bash
   cd server
   npx prisma generate
   ```

### 2. Проблемы с миграциями

**Симптомы:**
- Миграции не применяются
- Ошибки при выполнении `prisma migrate dev`
- Схема базы данных не синхронизирована

**Решение:**
1. Проверьте статус миграций:
   ```bash
   cd server
   npx prisma migrate status
   ```

2. Если миграции не применены, выполните:
   ```bash
   npx prisma migrate deploy
   ```

3. Для разработки используйте:
   ```bash
   npx prisma migrate dev
   ```

### 3. Проблемы с подключением к базе данных

**Симптомы:**
- Ошибки подключения к PostgreSQL
- Timeout при выполнении запросов

**Решение:**
1. Проверьте переменные окружения в `.env`:
   ```env
   DATABASE_URL="postgresql://username:password@localhost:5432/erudit"
   ```

2. Убедитесь, что PostgreSQL запущен:
   ```bash
   # Windows
   net start postgresql-x64-13
   
   # Или через Docker
   docker-compose up -d postgres
   ```

3. Проверьте подключение:
   ```bash
   cd server
   npx prisma db pull
   ```

### 4. Проблемы с схемой

**Симптомы:**
- Ошибки валидации схемы
- Конфликты в моделях

**Решение:**
1. Проверьте синтаксис в `server/prisma/schema.prisma`
2. Выполните валидацию:
   ```bash
   cd server
   npx prisma validate
   ```

3. Синхронизируйте схему с базой:
   ```bash
   npx prisma db pull
   npx prisma generate
   ```

## Автоматизированные скрипты

### fix-prisma.ps1

Скрипт автоматически выполняет следующие действия:
1. Останавливает процессы Node.js
2. Очищает кэш Prisma
3. Проверяет статус миграций
4. Генерирует клиент Prisma
5. Проверяет подключение к базе данных
6. Выполняет финальную проверку

**Использование:**
```bash
# Базовое исправление
npm run prisma:fix

# С подробным выводом
npm run prisma:fix:verbose

# Прямой запуск скрипта
powershell -ExecutionPolicy Bypass -File scripts/fix-prisma.ps1
```

## Команды Prisma

### Основные команды

```bash
# Генерация клиента
npm run prisma:generate

# Разработка миграций
npm run prisma:migrate

# Применение миграций в продакшене
npm run prisma:deploy

# Заполнение базы тестовыми данными
npm run prisma:seed
```

### Дополнительные команды

```bash
# Проверка статуса миграций
cd server && npx prisma migrate status

# Создание новой миграции
cd server && npx prisma migrate dev --name migration_name

# Сброс базы данных (ОСТОРОЖНО!)
cd server && npx prisma migrate reset

# Просмотр данных в Prisma Studio
cd server && npx prisma studio
```

## Мониторинг и диагностика

### Проверка состояния системы

1. **Статус миграций:**
   ```bash
   cd server && npx prisma migrate status
   ```

2. **Подключение к базе:**
   ```bash
   cd server && npx prisma db pull
   ```

3. **Генерация клиента:**
   ```bash
   cd server && npx prisma generate
   ```

### Логи и отладка

1. **Включите подробный вывод:**
   ```bash
   DEBUG=prisma:* npm run dev
   ```

2. **Проверьте логи сервера:**
   ```bash
   # В отдельном терминале
   tail -f server/logs/app.log
   ```

## Профилактика проблем

### Регулярное обслуживание

1. **Еженедельно:**
   - Запускайте `npm run prisma:fix` для проверки состояния
   - Проверяйте логи на наличие ошибок

2. **Перед деплоем:**
   - Убедитесь, что все миграции применены
   - Проверьте, что клиент сгенерирован корректно

3. **После обновления зависимостей:**
   - Перегенерируйте клиент Prisma
   - Проверьте совместимость миграций

### Резервное копирование

1. **Создайте резервную копию базы данных:**
   ```bash
   pg_dump -h localhost -U username -d erudit > backup_$(date +%Y%m%d_%H%M%S).sql
   ```

2. **Сохраните миграции в системе контроля версий:**
   ```bash
   git add server/prisma/migrations/
   git commit -m "Update Prisma migrations"
   ```

## Контакты и поддержка

При возникновении проблем, которые не решаются автоматическими скриптами:

1. Проверьте логи приложения
2. Убедитесь, что все зависимости установлены
3. Проверьте конфигурацию базы данных
4. Обратитесь к команде разработки с подробным описанием проблемы

## История изменений

- **2024-01-XX**: Создан автоматический скрипт исправления
- **2024-01-XX**: Добавлены команды в package.json
- **2024-01-XX**: Создана документация по устранению неполадок


