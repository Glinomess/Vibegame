# Pack Catalog System

Система каталога паков для управления и валидации контента в Erudit Battle.

## Обзор

Система каталога паков предоставляет:
- Внутренний каталог паков с тегами (категория/сложность/язык)
- Линтер паков в CI (дубликаты, битые ассеты, несоответствие локали)
- KPI-метрики: 100+ валидаций паков/неделя, 0 критичных ошибок в проде

## Архитектура

### База данных

#### PackCatalog
Основная модель для хранения информации о паках:
```prisma
model PackCatalog {
  id          String        @id @default(cuid())
  packId      String        @unique
  name        String
  description String?
  version     String        @default("1.0.0")
  locale      Locale
  category    String
  difficulty  Int           @default(0)
  tags        String[]
  status      PackStatus    @default(DRAFT)
  metadata    Json?
  createdAt   DateTime      @default(now())
  updatedAt   DateTime      @updatedAt
  questions   Question[]    @relation("PackQuestions")
  validations PackValidation[]
}
```

#### PackValidation
Модель для хранения результатов валидации:
```prisma
model PackValidation {
  id          String        @id @default(cuid())
  pack        PackCatalog   @relation(fields: [packId], references: [id], onDelete: Cascade)
  packId      String
  type        ValidationType
  status      ValidationStatus
  issues      String[]      @default([])
  score       Int?
  details     Json?
  validatedBy String?
  validatedAt DateTime      @default(now())
  createdAt   DateTime      @default(now())
}
```

#### PackMetrics
Модель для KPI-метрик:
```prisma
model PackMetrics {
  id              String   @id @default(cuid())
  period          String   // "daily", "weekly", "monthly"
  date            DateTime
  totalPacks      Int      @default(0)
  validatedPacks  Int      @default(0)
  criticalErrors  Int      @default(0)
  warnings        Int      @default(0)
  avgValidationTime Float?
  createdAt       DateTime @default(now())
}
```

### API Endpoints

#### Pack Management
- `GET /api/pack-catalog` - Получить все паки
- `GET /api/pack-catalog/:packId` - Получить конкретный пак
- `POST /api/pack-catalog` - Создать новый пак
- `PUT /api/pack-catalog/:packId` - Обновить пак
- `DELETE /api/pack-catalog/:packId` - Удалить пак

#### Validation
- `POST /api/pack-catalog/:packId/validation` - Добавить результат валидации
- `GET /api/pack-catalog/:packId/validations` - Получить все валидации пака

#### Search & Filtering
- `GET /api/pack-catalog/search` - Поиск паков по критериям
- `GET /api/pack-catalog/categories` - Получить все категории
- `GET /api/pack-catalog/tags` - Получить все теги

#### Metrics
- `GET /api/pack-catalog/metrics` - Получить метрики
- `POST /api/pack-catalog/metrics` - Обновить метрики

### Pack Linter

Скрипт `server/src/scripts/pack-linter.ts` выполняет следующие проверки:

1. **Дубликаты** - Поиск дублирующихся вопросов в паке
2. **Битые ассеты** - Проверка доступности медиа-файлов
3. **Несоответствие локали** - Проверка соответствия локали пака и вопросов
4. **Отсутствующий контент** - Проверка обязательных полей
5. **Неверный payload** - Валидация структуры данных

### CI/CD Integration

GitHub Actions workflow `.github/workflows/pack-validation.yml`:
- Запускается при push в main ветку
- Выполняет линтер паков
- Отправляет уведомления о результатах
- Обновляет метрики валидации

## Использование

### 1. Создание пака

```typescript
const pack = await packCatalogService.createPack({
  packId: 'history-pack-001',
  name: 'История России',
  description: 'Вопросы по истории России',
  locale: 'ru',
  category: 'История',
  difficulty: 3,
  tags: ['история', 'россия', 'средневековье'],
  metadata: {
    author: 'Content Team',
    version: '1.0.0'
  }
});
```

### 2. Валидация пака

```typescript
const validation = await packCatalogService.addValidation(packId, {
  type: 'DUPLICATE_CHECK',
  status: 'PASSED',
  issues: [],
  score: 95,
  details: {
    duplicatesFound: 0,
    totalQuestions: 50
  }
});
```

### 3. Поиск паков

```typescript
const packs = await packCatalogService.searchPacks({
  category: 'История',
  difficulty: 3,
  locale: 'ru',
  tags: ['россия']
});
```

### 4. Получение метрик

```typescript
const metrics = await packCatalogService.getMetrics('weekly');
console.log(`Валидаций за неделю: ${metrics.validatedPacks}`);
console.log(`Критичных ошибок: ${metrics.criticalErrors}`);
```

## Frontend UI

### Pack Catalog Page
- `/admin/pack-catalog` - Основная страница каталога
- Список всех паков с фильтрацией
- Детальная информация о каждом паке
- Результаты валидации
- KPI-метрики

### Features
- Поиск и фильтрация по категориям, сложности, языку
- Просмотр детальной информации о паках
- Управление статусами паков
- Просмотр результатов валидации
- Экспорт данных

## KPI Metrics

### Цели
- 100+ валидаций паков в неделю
- 0 критичных ошибок в продакшене
- Среднее время валидации < 30 секунд

### Метрики
- `totalPacks` - Общее количество паков
- `validatedPacks` - Количество валидированных паков
- `criticalErrors` - Количество критичных ошибок
- `warnings` - Количество предупреждений
- `avgValidationTime` - Среднее время валидации

## Тестирование

Запуск тестов:
```bash
# Тест API
node test-pack-catalog.js

# Тест линтера
npm run pack-linter

# E2E тесты
npm run test:e2e
```

## Мониторинг

### Логи
- Валидация паков логируется в консоль
- Ошибки отправляются в Sentry
- Метрики сохраняются в базу данных

### Алерты
- Критичные ошибки в продакшене
- Превышение лимита времени валидации
- Низкое качество контента

## Развертывание

### Требования
- Node.js 18+
- PostgreSQL
- Redis
- AWS S3 (для медиа-файлов)

### Настройка
1. Обновите схему базы данных: `npx prisma db push`
2. Запустите миграции: `npx prisma migrate deploy`
3. Настройте переменные окружения
4. Запустите приложение: `npm start`

### CI/CD
1. GitHub Actions автоматически запускает валидацию
2. Результаты отправляются в Slack
3. Метрики обновляются в реальном времени

## Troubleshooting

### Частые проблемы

1. **Ошибка подключения к базе данных**
   - Проверьте настройки DATABASE_URL
   - Убедитесь, что PostgreSQL запущен

2. **Ошибки валидации**
   - Проверьте формат JSON
   - Убедитесь в корректности схемы данных

3. **Медленная валидация**
   - Проверьте размер пака
   - Оптимизируйте запросы к базе данных

### Логи
```bash
# Просмотр логов приложения
docker logs erudit-battle-app

# Просмотр логов базы данных
docker logs erudit-battle-db
```

## Roadmap

### v1.1
- [ ] Автоматическая валидация при загрузке
- [ ] Интеграция с внешними API
- [ ] Расширенная аналитика

### v1.2
- [ ] Машинное обучение для качества контента
- [ ] Автоматическое исправление ошибок
- [ ] Интеграция с CDN

### v1.3
- [ ] Многоязычная поддержка
- [ ] Версионирование паков
- [ ] A/B тестирование контента
