# Runbook: Импорт паков вопросов

## Обзор

Этот runbook описывает процедуры импорта паков вопросов в систему Erudit Battle через админ-панель.

## Поддерживаемые форматы

- **JSON** - основной формат для паков вопросов
- **CSV** - для массового импорта вопросов

## Процедуры

### 1. Подготовка пака вопросов

#### Формат JSON (рекомендуемый)

```json
{
  "packId": "geography-basics-2024",
  "packName": "Основы географии 2024",
  "questions": [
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
      "source": "geography-pack-2024",
      "tags": ["география", "столицы", "Россия"]
    }
  ]
}
```

#### Формат CSV

```csv
type,locale,category,difficulty,prompt,options,answerIndex,answer,explanation,source,tags
BLITZ,ru,GENERAL,3,"Какая столица России?","Москва|Санкт-Петербург|Новосибирск|Екатеринбург",0,Москва,"Москва является столицей России с 1918 года",geography-pack-2024,"география|столицы|Россия"
```

### 2. Импорт через админ-панель

1. **Откройте админ-панель**: `http://localhost:3000/admin`
2. **Перейдите в раздел "Импорт"**
3. **Выберите файл** с паком вопросов (JSON или CSV)
4. **Проверьте предпросмотр** - система покажет валидацию вопросов
5. **Нажмите "Импортировать"**

### 3. Импорт через API

#### POST /api/admin/questions/import

```bash
curl -X POST http://localhost:3000/api/admin/questions/import \
  -H "Content-Type: application/json" \
  -d @pack.json
```

#### Ответ API

```json
{
  "inserted": 15,
  "errors": [
    {
      "index": 3,
      "msg": "Invalid payload: missing required field 'answer'"
    }
  ],
  "packId": "geography-basics-2024",
  "packName": "Основы географии 2024"
}
```

### 4. Проверка импорта

#### Через админ-панель
1. Перейдите в раздел "Вопросы"
2. Используйте фильтры для поиска импортированных вопросов
3. Проверьте статистику по паке

#### Через API

```bash
# Получить статистику по паке
curl "http://localhost:3000/api/admin/questions/stats?packId=geography-basics-2024"

# Получить вопросы из пака
curl "http://localhost:3000/api/admin/questions?packId=geography-basics-2024"
```

## Типы вопросов

### BLITZ (Блиц)
- **payload.prompt** - текст вопроса
- **payload.options** - массив вариантов ответов
- **payload.answerIndex** - индекс правильного ответа
- **payload.answer** - правильный ответ
- **payload.explanation** - объяснение

### MELODY (Мелодия)
- **payload.audioUrl** - URL аудиофайла
- **payload.answer** - правильный ответ
- **payload.hint** - подсказка (опционально)

### SCENE (Сцена)
- **payload.imageUrl** - URL изображения
- **payload.answer** - правильный ответ
- **payload.hint** - подсказка (опционально)

### FACT_MYTH (Факт или миф)
- **payload.statement** - утверждение
- **payload.isFact** - true/false
- **payload.explanation** - объяснение

### TIMELINE (Хронология)
- **payload.events** - массив событий с датами
- **payload.correctOrder** - правильный порядок индексов

## Валидация

Система автоматически валидирует:
- Обязательные поля для каждого типа вопроса
- Формат данных (JSON schema)
- Корректность URL для медиафайлов
- Уникальность packId

## Обработка ошибок

### Частые ошибки

1. **"Questions must be an array"**
   - Убедитесь, что в JSON файле есть поле `questions` с массивом

2. **"Invalid payload: missing required field"**
   - Проверьте, что все обязательные поля заполнены

3. **"Validation failed"**
   - Проверьте формат данных согласно схеме

### Диагностика

```bash
# Проверить логи сервера
docker-compose logs app | grep "Import error"

# Проверить статус базы данных
docker-compose exec postgres psql -U erudit -d erudit -c "SELECT COUNT(*) FROM Question WHERE packId = 'your-pack-id';"
```

## Мониторинг

### Метрики импорта
- Количество импортированных вопросов
- Количество ошибок валидации
- Время выполнения импорта
- Использование дискового пространства

### Алерты
- Более 10% ошибок при импорте
- Время импорта превышает 30 секунд
- Ошибки подключения к базе данных

## Troubleshooting

### Проблема: Импорт зависает

**Решение:**
1. Проверьте размер файла (максимум 10MB)
2. Убедитесь, что сервер не перегружен
3. Проверьте доступность базы данных

### Проблема: Ошибки валидации

**Решение:**
1. Проверьте формат JSON/CSV
2. Убедитесь в корректности схемы данных
3. Проверьте обязательные поля

### Проблема: Медленный импорт

**Решение:**
1. Разбейте большой пак на части
2. Проверьте производительность базы данных
3. Увеличьте лимиты в конфигурации

## Контакты

- **Разработчик**: dev-team@erudit-battle.com
- **DevOps**: devops@erudit-battle.com
- **Экстренная связь**: +7-XXX-XXX-XXXX
