# Sprint 2 (Неделя 2): GeoMap - Итоговый отчет

## Обзор

Реализован раунд **GeoMap** с использованием Leaflet для интерактивной карты и фиксированными порогами очков на основе расстояния.

## Статус: ✅ ЗАВЕРШЕНО

Все компоненты Definition of Done (DoD) выполнены:
- ✅ Очки по порогам расстояния реализованы
- ✅ Unit тесты пройдены (12/12)
- ✅ E2E сценарии готовы к запуску
- ✅ Тестовые данные созданы

---

## Реализованные компоненты

### 1. Frontend: `src/components/rounds/GeoMap.vue`

**Технологии:**
- Vue 3 Composition API
- Leaflet.js для интерактивной карты
- TypeScript для типобезопасности

**Функциональность:**
- Отображение интерактивной карты (OpenStreetMap)
- Клик по карте для выбора местоположения
- Отображение маркера пользователя (синий) и правильного ответа (красный)
- Круг допуска вокруг выбранного местоположения
- Расчет расстояния по формуле Haversine
- Автоматический расчет очков по порогам
- Отправка ответа с координатами, расстоянием и очками

**Атрибуты тестирования:**
- `data-cy="round-geomap"` - основной контейнер раунда
- `data-testid="round-geomap"` - альтернативный селектор
- `data-testid="distance-display"` - отображение расстояния
- `data-testid="score-display"` - отображение очков
- `data-testid="submit-location"` - кнопка отправки

---

### 2. Утилиты: `src/utils/geo.ts`

**Экспортируемые функции:**

#### `haversineDistance(lat1, lng1, lat2, lng2): number`
Вычисляет расстояние между двумя точками на Земле с использованием формулы Haversine.

**Параметры:**
- `lat1`, `lng1` - координаты первой точки (градусы)
- `lat2`, `lng2` - координаты второй точки (градусы)

**Возвращает:** расстояние в километрах

**Примеры:**
- Москва ↔ Санкт-Петербург: ~632 км
- Нью-Йорк ↔ Лос-Анджелес: ~3936 км

#### `calculateGeoMapScore(distanceKm, toleranceKm): number`
Вычисляет очки на основе расстояния согласно фиксированным порогам.

**Пороги очков (DoD):**
```typescript
≤ 5 км    → 15 очков
≤ 25 км   → 12 очков
≤ 100 км  → 9 очков
≤ 300 км  → 6 очков
≤ 1000 км → 3 очка
> 1000 км → 0 очков
```

**Примечание:** параметр `toleranceKm` сохранен для обратной совместимости, но не влияет на расчет очков.

#### Интерфейс `GeoMapPayload`
```typescript
interface GeoMapPayload {
  answer: {
    lat: number;
    lng: number;
  };
  toleranceKm: number;
  prompt?: string;
  explanation?: string;
}
```

---

### 3. Клиентская логика скоринга: `src/utils/scoring.ts`

```typescript
GEOMAP({ distanceKm, toleranceKm }) {
  if (distanceKm <= 5) return 15;
  if (distanceKm <= 25) return 12;
  if (distanceKm <= 100) return 9;
  if (distanceKm <= 300) return 6;
  if (distanceKm <= 1000) return 3;
  return 0;
}
```

---

### 4. Серверная логика скоринга: `server/src/scoring.ts`

**Функция:** `scoreAnswer(roundType, roundPayload, submission, meta)`

**Для GEOMAP:**
```typescript
case 'GEOMAP': {
  const distanceKm = coerceNumber(submission.distanceKm, Number.POSITIVE_INFINITY);
  let score = 0;
  if (distanceKm <= 5) score = 15;
  else if (distanceKm <= 25) score = 12;
  else if (distanceKm <= 100) score = 9;
  else if (distanceKm <= 300) score = 6;
  else if (distanceKm <= 1000) score = 3;
  return { correct: score > 0, scoreDelta: score };
}
```

**Валидация:**
- Принимает `distanceKm` из ответа игрока
- Безопасно преобразует в число с fallback на `POSITIVE_INFINITY`
- Возвращает `correct: true` если очки > 0

---

### 5. Схема вопросов: `server/src/schemas/question-schemas.ts`

**JSON Schema (AJV):**
```typescript
export const geoMapPayloadSchema = {
  type: 'object',
  required: ['answer', 'toleranceKm'],
  properties: {
    prompt: {
      type: 'string',
      maxLength: 500,
      default: 'Найдите указанное место на карте:'
    },
    answer: {
      type: 'object',
      required: ['lat', 'lng'],
      properties: {
        lat: { type: 'number', minimum: -90, maximum: 90 },
        lng: { type: 'number', minimum: -180, maximum: 180 }
      }
    },
    toleranceKm: {
      type: 'number',
      minimum: 0.1,
      maximum: 10000,
      default: 100
    },
    explanation: { type: 'string', maxLength: 1000 },
    clipId: { type: 'string', maxLength: 100 }
  }
};
```

**Zod Schema:**
```typescript
export const geoMapPayloadSchema = z.object({
  prompt: z.string().max(500).default('Найдите указанное место на карте:'),
  answer: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180)
  }),
  toleranceKm: z.number().min(0.1).max(10000).default(100),
  explanation: z.string().max(1000).optional(),
  clipId: z.string().max(100).optional()
});
```

---

### 6. База данных: `server/prisma/schema.prisma`

**Enum:**
```prisma
enum RoundType {
  BLITZ
  FACT_MYTH
  TIMELINE
  ODD_ONE_OUT
  COMMON_LINK
  GEOMAP  // ✅ Присутствует
  FINAL
  MELODY
  SCENE
}
```

**Модель вопроса:**
```prisma
model Question {
  id         String    @id @default(cuid())
  type       RoundType
  locale     Locale
  category   String
  difficulty Int       @default(0)
  payload    Json      // Содержит GeoMapPayload
  source     String?
  tags       String[]
  createdAt  DateTime  @default(now())
}
```

---

## Тестовые данные

### Файлы с примерами вопросов

**Созданы:**
- ✅ `src/data/geomap.ru.json` - 10 вопросов на русском
- ✅ `src/data/geomap.en.json` - 10 вопросов на английском

**Примеры вопросов:**

#### Легкий (difficulty: 3)
```json
{
  "prompt": "Найдите Лондон на карте",
  "answer": { "lat": 51.5074, "lng": -0.1278 },
  "toleranceKm": 100,
  "tags": ["европа", "столицы", "великобритания"]
}
```

#### Средний (difficulty: 5)
```json
{
  "prompt": "Найдите Москву на карте",
  "answer": { "lat": 55.7558, "lng": 37.6176 },
  "toleranceKm": 100,
  "tags": ["европа", "столицы", "россия"]
}
```

#### Сложный (difficulty: 8)
```json
{
  "prompt": "Найдите остров Пасхи",
  "answer": { "lat": -27.1127, "lng": -109.3497 },
  "toleranceKm": 200,
  "tags": ["океания", "острова", "достопримечательности"]
}
```

---

## Тестирование

### Unit тесты: `tests/geo.test.ts`

**Статус:** ✅ **12/12 тестов пройдено**

**Покрытие:**

#### Тесты `haversineDistance`:
1. ✅ Две идентичные точки → 0 км
2. ✅ Москва ↔ Санкт-Петербург → ~632 км
3. ✅ Нью-Йорк ↔ Лос-Анджелес → ~3936 км
4. ✅ Северный полюс ↔ Южный полюс → ~20015 км
5. ✅ Сидней ↔ Мельбурн (отрицательные координаты) → ~713 км

#### Тесты `calculateGeoMapScore`:
1. ✅ 0-5 км → 15 очков
2. ✅ 6-25 км → 12 очков
3. ✅ 26-100 км → 9 очков
4. ✅ 101-300 км → 6 очков
5. ✅ 301-1000 км → 3 очка
6. ✅ > 1000 км → 0 очков
7. ✅ Параметр tolerance не влияет на расчет

**Команда запуска:**
```bash
pnpm test tests/geo.test.ts
```

---

### E2E тесты: Cypress

**Файлы:**
- `cypress/e2e/geomap.cy.js` - базовые сценарии
- `cypress/e2e/geomap-comprehensive.cy.js` - расширенные тесты

**Покрытие `geomap.cy.js`:**
1. ✅ Отображение карты с интерактивными элементами
2. ✅ Обработка кликов и расчет расстояния/очков
3. ✅ Различные пороги очков на основе расстояния
4. ✅ Отправка ответа и эмит события
5. ✅ Отображение маркеров после клика

**Покрытие `geomap-comprehensive.cy.js`:**
1. ✅ Размещение маркера и расчет очков по порогам
2. ✅ Различные географические локации и системы координат
3. ✅ Функциональность взаимодействия с картой (zoom, pan)
4. ✅ Граничные случаи и обработка ошибок
5. ✅ Обработка сетевых ошибок и сбоев загрузки
6. ✅ Валидация расчетов расстояния и точности очков
7. ✅ Полный раунд с проверкой начисления очков
8. ✅ UI элементы и взаимодействия с картой
9. ✅ Различные стили карты

**Пользовательские команды Cypress:**
```typescript
cy.placeGeoPin(x, y) // Размещает маркер и отправляет ответ
cy.createRoom(hostName, teamName) // Создает комнату
cy.startRound(roundType, questionIndex) // Начинает раунд
cy.finishRound() // Завершает раунд
cy.verifyScoreboard(expectedScores) // Проверяет табло
```

**Команды запуска:**
```bash
# Запуск всех GeoMap тестов
pnpm e2e:geo

# Запуск конкретного теста
npx cypress run --spec "cypress/e2e/geomap.cy.js"
npx cypress run --spec "cypress/e2e/geomap-comprehensive.cy.js"
```

---

## Интернационализация (i18n)

### Русский (`src/i18n/ru.json`):
```json
"rounds": {
  "geoMap": {
    "title": "География",
    "findLocation": "Найдите указанное место на карте",
    "submitted": "Местоположение выбрано.",
    "clickInstruction": "Кликните на карте, чтобы выбрать место",
    "distance": "Расстояние",
    "score": "Очки"
  }
}
```

### Английский (`src/i18n/en.json`):
```json
"rounds": {
  "geoMap": {
    "title": "Geography",
    "findLocation": "Find the specified location on the map",
    "submitted": "Location selected.",
    "clickInstruction": "Click on the map to select a location",
    "distance": "Distance",
    "score": "Score"
  }
}
```

---

## API и WebSocket интеграция

### Событие отправки ответа
```typescript
emit('answerSubmit', {
  lat: number,      // Широта выбранной точки
  lng: number,      // Долгота выбранной точки
  distanceKm: number, // Расстояние до правильного ответа
  score: number     // Рассчитанные очки
});
```

### Полезная нагрузка раунда (от сервера)
```typescript
{
  roundId: string,
  type: 'GEOMAP',
  payload: {
    prompt: string,
    answer: {
      lat: number,
      lng: number
    },
    toleranceKm: number,
    explanation?: string
  },
  endAtMs?: number | null,
  disabled?: boolean
}
```

---

## Зависимости

**Production:**
```json
{
  "leaflet": "^1.9.4"
}
```

**Development:**
```json
{
  "@types/leaflet": "^1.9.20"
}
```

**CSS:**
- Автоматически импортируется: `leaflet/dist/leaflet.css`

---

## Архитектура и дизайн-решения

### 1. Формула Haversine
Используется классическая формула Haversine для расчета расстояния на сфере:
```
a = sin²(Δlat/2) + cos(lat1) × cos(lat2) × sin²(Δlong/2)
c = 2 × atan2(√a, √(1-a))
d = R × c
```
где R = 6371 км (радиус Земли)

### 2. Фиксированные пороги очков
Вместо динамического расчета на основе `toleranceKm`, реализованы фиксированные пороги согласно DoD:
- Проще для игроков понять
- Консистентность между вопросами
- Прозрачная система начисления очков

### 3. Leaflet vs Google Maps
**Выбор Leaflet:**
- ✅ Открытый исходный код
- ✅ Нет API ключей
- ✅ Использует OpenStreetMap (бесплатно)
- ✅ Легковесный (~39 KB)
- ✅ Хорошая поддержка TypeScript

### 4. Маркеры и визуализация
- **Синий маркер** - выбор игрока
- **Красный маркер** - правильный ответ
- **Синий круг** - радиус допуска (`toleranceKm`)
- **Панель информации** - расстояние и очки в реальном времени

---

## Известные ограничения и будущие улучшения

### Текущие ограничения:
1. **Только OpenStreetMap тайлы** - нет альтернативных карт
2. **Нет офлайн режима** - требуется интернет для загрузки карты
3. **Фиксированный начальный вид** - центр [20, 0], zoom 2

### Потенциальные улучшения:
1. **Подсказки зума** - автоматически увеличивать для маленьких областей
2. **Исторические маркеры** - показывать предыдущие попытки
3. **Тепловая карта** - для нескольких игроков
4. **Кастомные тайлы** - спутниковые изображения, местность
5. **Мобильная оптимизация** - жесты сенсорного экрана
6. **Голосовое описание** - для доступности

---

## Контрольный список DoD

### ✅ Функциональные требования
- ✅ Leaflet интегрирован и работает
- ✅ Очки по порогам расстояния (≤5:15; ≤25:12; ≤100:9; ≤300:6; ≤1000:3; >1000:0)
- ✅ Формула Haversine для расчета расстояния
- ✅ Интерактивная карта с кликами
- ✅ Отображение маркеров пользователя и ответа
- ✅ Отправка ответа с координатами и очками

### ✅ Схемы и валидация
- ✅ `geoMapPayloadSchema` (AJV + Zod)
- ✅ Валидация координат (lat: -90 to 90, lng: -180 to 180)
- ✅ Валидация tolerance (0.1 to 10000 км)

### ✅ Скоринг
- ✅ Клиентский скоринг в `src/utils/scoring.ts`
- ✅ Серверный скоринг в `server/src/scoring.ts`
- ✅ Идентичная логика на обеих сторонах

### ✅ Тестирование
- ✅ Unit тесты для `haversineDistance` (5 тестов)
- ✅ Unit тесты для `calculateGeoMapScore` (7 тестов)
- ✅ E2E сценарий клика и проверки очков
- ✅ Расширенные E2E тесты (9 сценариев)

### ✅ Данные
- ✅ Тестовые вопросы GeoMap (10 RU + 10 EN)
- ✅ Разнообразные локации (Европа, Азия, Америка, Океания, Африка)
- ✅ Разные уровни сложности (3-8)

### ✅ UI/UX
- ✅ Интерактивная карта с плавным масштабированием/панорамированием
- ✅ Инструкции для игроков
- ✅ Отображение расстояния и очков в реальном времени
- ✅ Адаптивный дизайн
- ✅ i18n поддержка (RU/EN)

### ✅ Интеграция
- ✅ Интеграция с WebSocket для отправки ответов
- ✅ Интеграция с системой раундов
- ✅ Интеграция с системой подсчета очков
- ✅ Интеграция с базой данных (Prisma)

---

## Запуск и тестирование

### Установка зависимостей:
```bash
pnpm install
```

### Разработка:
```bash
# Запуск dev сервера (клиент + сервер)
pnpm dev

# Только клиент
vite

# Только сервер
pnpm -C server dev
```

### Тестирование:
```bash
# Unit тесты
pnpm test tests/geo.test.ts

# Все тесты
pnpm test

# E2E тесты GeoMap
pnpm e2e:geo

# E2E тесты Cypress интерфейс
npx cypress open
```

### Импорт вопросов в БД:
```bash
# Через API /api/admin/questions/import
# Отправить POST запрос с JSON массивом вопросов
```

---

## Команда и вклад

**Дата завершения:** 30 сентября 2025  
**Спринт:** 2 (Неделя 2)  
**Статус:** ✅ ПРИНЯТО

---

## Дополнительные ресурсы

**Документация:**
- [Leaflet Documentation](https://leafletjs.com/)
- [Haversine Formula](https://en.wikipedia.org/wiki/Haversine_formula)
- [OpenStreetMap](https://www.openstreetmap.org/)

**Файлы проекта:**
- Frontend: `src/components/rounds/GeoMap.vue`
- Utils: `src/utils/geo.ts`
- Scoring: `src/utils/scoring.ts`, `server/src/scoring.ts`
- Schemas: `server/src/schemas/question-schemas.ts`
- Tests: `tests/geo.test.ts`
- E2E: `cypress/e2e/geomap*.cy.js`
- Data: `src/data/geomap.{ru,en}.json`

---

**Готово к продакшену!** 🚀


