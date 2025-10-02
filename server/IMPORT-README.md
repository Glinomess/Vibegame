# Импорт паков вопросов

## Описание

Система импорта паков вопросов позволяет загружать вопросы в различных форматах (JSON, CSV) через админ-панель.

## Файлы

- `src/pages/admin/Import.vue` - интерфейс drag&drop с предпросмотром и валидацией
- `server/src/schemas/questionBase.ts` - схемы валидации для различных типов вопросов
- `server/src/routes/admin.ts` - API маршруты для импорта и получения вопросов

## API Endpoints

### POST /api/admin/questions/import

Импорт массива вопросов.

**Request Body:**
```json
[
  {
    "type": "BLITZ",
    "locale": "ru",
    "category": "GENERAL",
    "difficulty": 3,
    "payload": {
      "prompt": "Какая столица России?",
      "options": ["Москва", "Санкт-Петербург", "Новосибирск", "Екатеринбург"],
      "answerIndex": 0,
      "answer": "Москва",
      "explanation": "Москва является столицей России с 1918 года"
    },
    "source": "import-example",
    "tags": ["география", "столицы", "Россия"]
  }
]
```

**Response:**
```json
{
  "inserted": 1,
  "errors": []
}
```

### GET /api/admin/questions

Получение вопросов с фильтрацией.

**Query Parameters:**
- `type` - тип вопроса (BLITZ, FACT_MYTH, TIMELINE, etc.)
- `locale` - локаль (ru, en, de, etc.)
- `category` - категория
- `difficulty` - сложность (1-5)
- `limit` - количество вопросов (по умолчанию 50)
- `offset` - смещение (по умолчанию 0)

**Response:**
```json
{
  "questions": [...],
  "total": 100,
  "hasMore": true
}
```

### GET /api/admin/questions/stats

Получение статистики по вопросам.

**Response:**
```json
{
  "total": 100,
  "byType": {
    "BLITZ-ru": 25,
    "FACT_MYTH-ru": 30,
    "TIMELINE-ru": 20
  }
}
```

## Поддерживаемые типы вопросов

### BLITZ
```json
{
  "type": "BLITZ",
  "payload": {
    "prompt": "Вопрос",
    "options": ["Вариант 1", "Вариант 2", "Вариант 3"],
    "answerIndex": 0,
    "answer": "Правильный ответ",
    "explanation": "Объяснение"
  }
}
```

### FACT_MYTH
```json
{
  "type": "FACT_MYTH",
  "payload": {
    "statement": "Утверждение",
    "isFact": true,
    "explanation": "Объяснение"
  }
}
```

### TIMELINE
```json
{
  "type": "TIMELINE",
  "payload": {
    "prompt": "Инструкция",
    "items": [
      {
        "id": "1",
        "label": "Событие 1",
        "year": 2020,
        "description": "Описание"
      }
    ]
  }
}
```

### ODD_ONE_OUT
```json
{
  "type": "ODD_ONE_OUT",
  "payload": {
    "prompt": "Найдите лишнее",
    "items": ["Элемент 1", "Элемент 2", "Элемент 3"],
    "oddIndex": 2,
    "explanation": "Объяснение"
  }
}
```

### COMMON_LINK
```json
{
  "type": "COMMON_LINK",
  "payload": {
    "prompt": "Что общего?",
    "items": ["Элемент 1", "Элемент 2"],
    "answer": "Общая связь",
    "synonyms": ["Синоним 1", "Синоним 2"],
    "explanation": "Объяснение"
  }
}
```

## Валидация

Все вопросы проходят валидацию с помощью Zod схем. Невалидные вопросы не импортируются, а ошибки возвращаются в ответе.

## Тестирование

Запустите тестовый скрипт:

```bash
node server/test-import.js
```

Или используйте примеры файлов:
- `server/examples/questions-import-example.json`
- `server/examples/questions-import-example.csv`

## DoD (Definition of Done)

✅ Невалидный пакет показывает список ошибок  
✅ Валидный доступен через GET /api/questions?type=&locale= и виден в панели хоста  
✅ Поддержка JSON и CSV форматов  
✅ Drag&drop интерфейс с предпросмотром  
✅ Валидация всех типов вопросов  
✅ Фильтрация и пагинация при получении вопросов  
✅ Статистика по вопросам
