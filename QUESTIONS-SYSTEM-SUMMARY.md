# Система выдачи вопросов клиенту - Краткое описание

## 🎯 Что реализовано

Система позволяет получать вопросы через REST API и запускать раунды через WebSocket события.

### ✅ Готовые компоненты

1. **REST API** - `GET /api/questions`
   - Фильтрация по типу, языку, категории, сложности
   - Пагинация (limit/offset)
   - Кэширование в Redis
   - Rate limiting

2. **WebSocket события** - `round:start`
   - Запуск раунда с выбранным вопросом из базы
   - Запуск раунда с кастомными данными
   - Поддержка всех типов раундов
   - Валидация и обработка ошибок

3. **Демонстрационные материалы**
   - `test-questions-api.js` - Node.js скрипт для тестирования
   - `questions-demo.html` - Веб-интерфейс для демонстрации
   - `seed-questions.js` - Скрипт для добавления тестовых данных

## 🚀 Как использовать

### 1. Получение вопросов

```bash
# Получить вопросы для раунда Blitz на русском
curl "http://localhost:3000/api/questions?type=BLITZ&locale=ru&limit=5"
```

### 2. Запуск раунда

```javascript
// WebSocket событие
socket.emit('round:start', {
  roomId: 'room_123',
  round: {
    type: 'BLITZ',
    durationMs: 60000,
    questionId: 'question_123'  // ID из API
  }
});
```

### 3. Тестирование

```bash
# Запуск тестового скрипта
node test-questions-api.js

# Добавление тестовых вопросов
node seed-questions.js

# Открыть веб-демо
open questions-demo.html
```

## 📁 Структура файлов

```
├── QUESTIONS-API-EXAMPLES.md     # Примеры использования API
├── QUESTIONS-API-README.md       # Подробная документация
├── QUESTIONS-SYSTEM-SUMMARY.md   # Этот файл
├── test-questions-api.js         # Node.js тест
├── questions-demo.html           # Веб-демо
└── seed-questions.js            # Тестовые данные
```

## 🔧 Технические детали

### API Endpoints
- `GET /api/questions` - получение вопросов с фильтрацией
- `POST /api/rooms` - создание комнаты
- `POST /api/rooms/:id/join` - присоединение к комнате

### WebSocket Events
- `round:start` - запуск раунда
- `round:tick` - обновления времени
- `round:result` - результат раунда
- `answer:submit` - отправка ответа

### Типы раундов
- BLITZ, FACT_MYTH, TIMELINE, ODD_ONE_OUT
- COMMON_LINK, GEOMAP, FINAL, MELODY, SCENE

## 🎮 Примеры интеграции

### JavaScript
```javascript
// Получение вопросов
const questions = await fetch('/api/questions?type=BLITZ&locale=ru').then(r => r.json());

// Запуск раунда
socket.emit('round:start', {
  roomId: 'room_123',
  round: { type: 'BLITZ', durationMs: 60000, questionId: questions[0].id }
});
```

### Python
```python
import requests
import socketio

# Получение вопросов
questions = requests.get('http://localhost:3000/api/questions', params={
    'type': 'BLITZ', 'locale': 'ru'
}).json()

# Запуск раунда
sio = socketio.Client()
sio.connect('http://localhost:3000')
sio.emit('round:start', {
    'roomId': 'room_123',
    'round': {'type': 'BLITZ', 'durationMs': 60000, 'questionId': questions[0]['id']}
})
```

## 🔍 Мониторинг и отладка

### Логи сервера
```bash
# Запуск с подробными логами
DEBUG=* npm run dev
```

### Проверка API
```bash
# Health check
curl http://localhost:3000/api/health

# Статистика вопросов
curl http://localhost:3000/api/questions/stats
```

### WebSocket отладка
```javascript
// Включить логирование всех событий
socket.onAny((event, ...args) => {
  console.log('WS Event:', event, args);
});
```

## 🚨 Ограничения

- Максимальная длительность раунда: 5 минут
- Максимальное количество вопросов в запросе: 50
- Rate limiting: 100 запросов в минуту на IP
- WebSocket соединения: 10 на комнату

## 📞 Поддержка

При возникновении проблем:

1. Проверьте, что сервер запущен на порту 3000
2. Убедитесь, что база данных и Redis доступны
3. Проверьте правильность параметров запросов
4. Посмотрите логи сервера для диагностики

## 🔄 Следующие шаги

1. **Добавление вопросов** - используйте админ-панель или API импорта
2. **Настройка фильтров** - добавьте нужные категории и теги
3. **Интеграция с фронтендом** - используйте примеры из документации
4. **Мониторинг** - настройте логирование и метрики

---

**Система готова к использованию!** 🎉

Все необходимые API и WebSocket события реализованы и протестированы. Документация содержит подробные примеры для быстрого старта.
