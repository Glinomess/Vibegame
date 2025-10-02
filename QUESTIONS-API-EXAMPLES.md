# API для выдачи вопросов клиенту

## Получение вопросов

### GET /api/questions

Фильтрует пакеты/вопросы под нужный раунд и язык.

**Параметры запроса:**
- `type` (опционально) - тип раунда (BLITZ, FACT_MYTH, TIMELINE, ODD_ONE_OUT, COMMON_LINK, GEOMAP, FINAL, MELODY, SCENE)
- `locale` (опционально) - язык (ru, en)
- `category` (опционально) - категория вопросов
- `difficulty` (опционально) - сложность (0-10)
- `limit` (опционально) - количество вопросов (по умолчанию 50)
- `offset` (опционально) - смещение для пагинации (по умолчанию 0)

**Примеры запросов:**

```bash
# Получить все вопросы
GET /api/questions

# Получить вопросы для раунда Blitz на русском языке
GET /api/questions?type=BLITZ&locale=ru

# Получить вопросы по категории "История"
GET /api/questions?category=История&locale=ru

# Получить сложные вопросы для раунда Fact/Myth
GET /api/questions?type=FACT_MYTH&difficulty=8&locale=en

# Получить 10 вопросов с пагинацией
GET /api/questions?limit=10&offset=20
```

**Ответ:**
```json
[
  {
    "id": "question_123",
    "type": "BLITZ",
    "locale": "ru",
    "category": "История",
    "difficulty": 5,
    "payload": {
      "prompt": "В каком году была основана Москва?",
      "options": ["1147", "1247", "1047", "1347"],
      "answerIndex": 0,
      "answer": "1147",
      "explanation": "Москва была основана в 1147 году"
    },
    "source": "manual",
    "tags": ["история", "россия", "города"],
    "packId": "pack_456",
    "packName": "История России",
    "status": "APPROVED",
    "createdAt": "2024-01-15T10:30:00Z",
    "updatedAt": "2024-01-15T10:30:00Z"
  }
]
```

## Запуск раунда с выбранными вопросами

### WebSocket событие: round:start

На хост-экране выбираете пак/раунд, шлёте через WS round:start с payload выбранных вопросов.

**Структура события:**
```typescript
{
  roomId: string;
  round: {
    type: RoundType;
    durationMs: number;
    questionId?: string;  // ID выбранного вопроса
    payload?: Record<string, unknown>;  // Альтернативные данные вопроса
  }
}
```

**Примеры использования:**

```javascript
// 1. Получить доступные вопросы
const response = await fetch('/api/questions?type=BLITZ&locale=ru&limit=10');
const questions = await response.json();

// 2. Выбрать вопрос для раунда
const selectedQuestion = questions[0];

// 3. Запустить раунд с выбранным вопросом
socket.emit('round:start', {
  roomId: 'room_123',
  round: {
    type: 'BLITZ',
    durationMs: 60000,  // 60 секунд
    questionId: selectedQuestion.id
  }
}, (response) => {
  if (response.ok) {
    console.log('Раунд запущен:', response.roundId);
  } else {
    console.error('Ошибка запуска раунда:', response.error);
  }
});
```

**Альтернативный способ - передать данные вопроса напрямую:**

```javascript
// Запуск раунда с кастомными данными вопроса
socket.emit('round:start', {
  roomId: 'room_123',
  round: {
    type: 'BLITZ',
    durationMs: 60000,
    payload: {
      prompt: "Сколько планет в Солнечной системе?",
      options: ["8", "9", "7", "10"],
      answerIndex: 0,
      answer: "8",
      explanation: "В Солнечной системе 8 планет"
    }
  }
});
```

## Полный пример интеграции

```javascript
class QuestionManager {
  constructor(socket, roomId) {
    this.socket = socket;
    this.roomId = roomId;
  }

  // Получить вопросы по фильтрам
  async getQuestions(filters = {}) {
    const params = new URLSearchParams(filters);
    const response = await fetch(`/api/questions?${params}`);
    return await response.json();
  }

  // Запустить раунд с выбранным вопросом
  startRoundWithQuestion(questionId, roundType, durationMs = 60000) {
    return new Promise((resolve, reject) => {
      this.socket.emit('round:start', {
        roomId: this.roomId,
        round: {
          type: roundType,
          durationMs,
          questionId
        }
      }, (response) => {
        if (response.ok) {
          resolve(response);
        } else {
          reject(new Error(response.error));
        }
      });
    });
  }

  // Запустить раунд с кастомными данными
  startRoundWithPayload(payload, roundType, durationMs = 60000) {
    return new Promise((resolve, reject) => {
      this.socket.emit('round:start', {
        roomId: this.roomId,
        round: {
          type: roundType,
          durationMs,
          payload
        }
      }, (response) => {
        if (response.ok) {
          resolve(response);
        } else {
          reject(new Error(response.error));
        }
      });
    });
  }
}

// Использование
const questionManager = new QuestionManager(socket, 'room_123');

// Получить вопросы для раунда Blitz
const blitzQuestions = await questionManager.getQuestions({
  type: 'BLITZ',
  locale: 'ru',
  limit: 5
});

// Запустить раунд с первым вопросом
try {
  const result = await questionManager.startRoundWithQuestion(
    blitzQuestions[0].id,
    'BLITZ',
    60000
  );
  console.log('Раунд запущен:', result.roundId);
} catch (error) {
  console.error('Ошибка:', error.message);
}
```

## Типы раундов

- **BLITZ** - Быстрые вопросы с вариантами ответов
- **FACT_MYTH** - Факт или миф
- **TIMELINE** - Временная линия
- **ODD_ONE_OUT** - Найди лишнее
- **COMMON_LINK** - Общая связь
- **GEOMAP** - Географическая карта
- **FINAL** - Финальный раунд
- **MELODY** - Музыкальный раунд
- **SCENE** - Раунд по кадрам

## Статусы вопросов

- **DRAFT** - Черновик
- **PENDING** - На модерации
- **APPROVED** - Одобрен
- **REJECTED** - Отклонен
