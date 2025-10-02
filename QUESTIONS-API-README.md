# API для выдачи вопросов клиенту

Система позволяет получать вопросы через REST API и запускать раунды через WebSocket.

## 🚀 Быстрый старт

### 1. Запуск сервера

```bash
# Установка зависимостей
npm install

# Запуск сервера
npm run dev
```

Сервер будет доступен по адресу `http://localhost:3000`

### 2. Тестирование API

#### Node.js скрипт
```bash
node test-questions-api.js
```

#### Браузерная демонстрация
Откройте файл `questions-demo.html` в браузере.

## 📚 API Endpoints

### GET /api/questions

Получение списка вопросов с фильтрацией.

**Параметры:**
- `type` - тип раунда (BLITZ, FACT_MYTH, TIMELINE, etc.)
- `locale` - язык (ru, en)
- `category` - категория вопросов
- `difficulty` - сложность (0-10)
- `limit` - количество вопросов (по умолчанию 50)
- `offset` - смещение для пагинации

**Пример:**
```bash
curl "http://localhost:3000/api/questions?type=BLITZ&locale=ru&limit=5"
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
    "status": "APPROVED",
    "createdAt": "2024-01-15T10:30:00Z"
  }
]
```

## 🔌 WebSocket Events

### round:start

Запуск раунда с выбранным вопросом.

**Структура события:**
```typescript
{
  roomId: string;
  round: {
    type: RoundType;
    durationMs: number;
    questionId?: string;  // ID вопроса из базы
    payload?: Record<string, unknown>;  // Кастомные данные вопроса
  }
}
```

**Пример с вопросом из базы:**
```javascript
socket.emit('round:start', {
  roomId: 'room_123',
  round: {
    type: 'BLITZ',
    durationMs: 60000,
    questionId: 'question_123'
  }
}, (response) => {
  if (response.ok) {
    console.log('Раунд запущен:', response.roundId);
  }
});
```

**Пример с кастомными данными:**
```javascript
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

## 🎯 Типы раундов

| Тип | Описание | Структура payload |
|-----|----------|-------------------|
| `BLITZ` | Быстрые вопросы с вариантами | `{prompt, options, answerIndex, answer, explanation}` |
| `FACT_MYTH` | Факт или миф | `{statement, isFact, explanation, factLabel, mythLabel}` |
| `TIMELINE` | Временная линия | `{prompt, items: [{id, label, year, description}]}` |
| `ODD_ONE_OUT` | Найди лишнее | `{prompt, items, oddIndex, explanation}` |
| `COMMON_LINK` | Общая связь | `{prompt, items, answer, synonyms, hint, explanation}` |
| `GEOMAP` | Географическая карта | `{prompt, answer: {lat, lng}, toleranceKm, explanation}` |
| `FINAL` | Финальный раунд | `{prompt, questionType, ...}` |
| `MELODY` | Музыкальный раунд | `{prompt, clipId, answer, explanation}` |
| `SCENE` | Раунд по кадрам | `{prompt, stillId, answer, explanation}` |

## 🔧 Настройка

### Переменные окружения

```bash
# .env
PORT=3000
DATABASE_URL="postgresql://..."
REDIS_URL="redis://localhost:6379"
CORS_ORIGIN="http://localhost:3000,http://localhost:5173"
```

### База данных

Система использует PostgreSQL с Prisma ORM. Схема вопросов:

```prisma
model Question {
  id          String    @id @default(cuid())
  type        RoundType
  locale      Locale
  category    String?
  difficulty  Int       @default(0)
  payload     Json
  source      String    @default("manual")
  tags        String[]
  packId      String?
  packName    String?
  status      QuestionStatus @default(DRAFT)
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt
}
```

## 📝 Примеры использования

### JavaScript/TypeScript

```javascript
class QuestionManager {
  constructor(socket, roomId) {
    this.socket = socket;
    this.roomId = roomId;
  }

  async getQuestions(filters = {}) {
    const params = new URLSearchParams(filters);
    const response = await fetch(`/api/questions?${params}`);
    return await response.json();
  }

  startRoundWithQuestion(questionId, roundType, durationMs = 60000) {
    return new Promise((resolve, reject) => {
      this.socket.emit('round:start', {
        roomId: this.roomId,
        round: { type: roundType, durationMs, questionId }
      }, (response) => {
        if (response.ok) resolve(response);
        else reject(new Error(response.error));
      });
    });
  }
}

// Использование
const questionManager = new QuestionManager(socket, 'room_123');
const questions = await questionManager.getQuestions({ type: 'BLITZ', locale: 'ru' });
await questionManager.startRoundWithQuestion(questions[0].id, 'BLITZ');
```

### Python

```python
import requests
import socketio

# Получение вопросов
response = requests.get('http://localhost:3000/api/questions', params={
    'type': 'BLITZ',
    'locale': 'ru',
    'limit': 10
})
questions = response.json()

# Подключение к WebSocket
sio = socketio.Client()
sio.connect('http://localhost:3000')

# Запуск раунда
sio.emit('round:start', {
    'roomId': 'room_123',
    'round': {
        'type': 'BLITZ',
        'durationMs': 60000,
        'questionId': questions[0]['id']
    }
})
```

## 🧪 Тестирование

### Запуск тестов

```bash
# Тесты API
npm test

# Тесты WebSocket
npm run test:ws

# E2E тесты
npm run test:e2e
```

### Тестовые данные

В базе данных есть тестовые вопросы для всех типов раундов. Для добавления новых вопросов используйте админ-панель или API импорта.

## 🚨 Ограничения

- Максимальная длительность раунда: 5 минут
- Максимальное количество вопросов в запросе: 50
- Rate limiting: 100 запросов в минуту на IP
- WebSocket соединения: 10 на комнату

## 📞 Поддержка

При возникновении проблем:

1. Проверьте логи сервера
2. Убедитесь, что база данных и Redis доступны
3. Проверьте правильность параметров запросов
4. Обратитесь к документации API

## 🔄 Обновления

### v1.0.0
- Базовый API для получения вопросов
- WebSocket события для запуска раундов
- Поддержка всех типов раундов
- Кэширование запросов
- Rate limiting
