# API Documentation - Erudit Battle

## Обзор

Документация API для системы Erudit Battle - командной квиз-игры с поддержкой медиа-раундов.

## Базовые URL

- **Development**: http://localhost:3000
- **Staging**: http://localhost:3001
- **Production**: https://api.erudit-battle.com

## Аутентификация

### WebSocket
- Подключение через Socket.IO
- Автоматическая аутентификация по сессии

### REST API
- JWT токены в заголовке `Authorization: Bearer <token>`
- Сессионные куки для админ-панели

## Основные эндпоинты

### Игровые сессии
- `POST /api/games` - Создать игру
- `GET /api/games/:id` - Получить информацию об игре
- `POST /api/games/:id/join` - Присоединиться к игре
- `POST /api/games/:id/start` - Начать игру

### Вопросы
- `GET /api/questions` - Получить вопросы
- `POST /api/questions` - Создать вопрос
- `POST /api/admin/questions/import` - Импорт паков вопросов

### Медиа
- `POST /api/admin/media/upload` - Загрузить медиафайл
- `POST /api/media/process` - Обработать медиафайл
- `GET /api/media/:id` - Получить информацию о медиа

### Администрирование
- `GET /api/admin/stats` - Статистика системы
- `GET /api/admin/health` - Состояние системы
- `POST /api/admin/backup` - Создать бэкап

## WebSocket события

### Клиент → Сервер
- `game:join` - Присоединиться к игре
- `game:leave` - Покинуть игру
- `question:answer` - Ответить на вопрос
- `time:ping` - Синхронизация времени

### Сервер → Клиент
- `game:state` - Обновление состояния игры
- `question:start` - Начало вопроса
- `question:end` - Окончание вопроса
- `media:play` - Воспроизведение медиа
- `time:sync` - Синхронизация времени

## Коды ответов

- `200` - Успешно
- `201` - Создано
- `400` - Неверный запрос
- `401` - Не авторизован
- `403` - Доступ запрещен
- `404` - Не найдено
- `429` - Превышен лимит запросов
- `500` - Внутренняя ошибка сервера

## Лимиты

### Rate Limiting
- **Общие API**: 100 запросов в минуту
- **Импорт паков**: 10 запросов в минуту
- **Загрузка медиа**: 5 запросов в минуту

### Размеры файлов
- **Медиафайлы**: 100MB максимум
- **Паки вопросов**: 10MB максимум
- **Изображения**: 5MB максимум

## Примеры использования

### Создание игры
```bash
curl -X POST http://localhost:3000/api/games \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Тестовая игра",
    "maxPlayers": 4,
    "rounds": 5
  }'
```

### Импорт пака вопросов
```bash
curl -X POST http://localhost:3000/api/admin/questions/import \
  -H "Content-Type: application/json" \
  -d @pack.json
```

### Загрузка медиафайла
```bash
curl -X POST http://localhost:3000/api/admin/media/upload \
  -F "file=@video.mp4" \
  -F "type=VIDEO" \
  -F "title=Sample Video"
```

## Подробная документация

- [Игровые API](./games.md)
- [Вопросы API](./questions.md)
- [Медиа API](./media.md)
- [Админ API](./admin.md)
- [WebSocket API](./websocket.md)
- [Ошибки и коды](./errors.md)
