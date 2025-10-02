# QA-чеклист после интеграции

## 📋 Общий обзор

Этот чеклист предназначен для проверки всех компонентов системы после интеграции. Каждый раздел содержит конкретные тесты и критерии приемки.

---

## 1. 📦 Импорт паков

### Критерии приемки
- ✅ 2-3 пака импортируются без ошибок
- ✅ Статус паков устанавливается в `APPROVED`
- ✅ Вопросы корректно сохраняются в базе данных

### Тесты

#### 1.1 Импорт пака через админ-панель
```bash
# 1. Открыть /admin/import
# 2. Загрузить JSON файл с паком
# 3. Проверить валидацию в превью
# 4. Нажать "Импортировать"
```

**Ожидаемый результат:**
- Пак отображается в списке с статусом "Валидный"
- При импорте показывается прогресс
- После успешного импорта статус меняется на `APPROVED`
- Вопросы сохраняются в таблице `Question`

#### 1.2 Проверка API импорта
```bash
curl -X POST http://localhost:3000/api/admin/questions/import \
  -H "Content-Type: application/json" \
  -d '{
    "packId": "test-pack-001",
    "packName": "Test Pack",
    "packData": {
      "id": "test-pack-001",
      "name": "Test Pack",
      "description": "Test description",
      "locale": "ru",
      "version": "1.0.0",
      "author": "Test Author",
      "category": "General",
      "difficulty": 1,
      "tags": ["test"],
      "questions": [...]
    }
  }'
```

**Ожидаемый результат:**
- HTTP 200 OK
- `inserted > 0` в ответе
- Пак создается в `PackCatalog` со статусом `DRAFT`
- Статус обновляется на `APPROVED` после успешного импорта

#### 1.3 Проверка статуса в каталоге
```bash
curl http://localhost:3000/api/pack-catalog/test-pack-001
```

**Ожидаемый результат:**
- `status: "APPROVED"`
- `metadata.questionCount` соответствует количеству вопросов
- `metadata.lastImported` содержит актуальную дату

---

## 2. 🔍 Фильтрация вопросов

### Критерии приемки
- ✅ `/api/questions?type=BLITZ&locale=ru` возвращает ожидаемое количество вопросов
- ✅ Фильтрация работает по типу, локали, категории
- ✅ Кеширование работает корректно

### Тесты

#### 2.1 Фильтрация по типу и локали
```bash
# Тест BLITZ вопросов на русском
curl "http://localhost:3000/api/questions?type=BLITZ&locale=ru"

# Тест FACT_MYTH вопросов на английском
curl "http://localhost:3000/api/questions?type=FACT_MYTH&locale=en"

# Тест всех вопросов определенного типа
curl "http://localhost:3000/api/questions?type=TIMELINE"
```

**Ожидаемый результат:**
- Возвращается массив вопросов
- Все вопросы имеют указанный `type` и `locale`
- Количество вопросов соответствует ожидаемому

#### 2.2 Фильтрация по категории
```bash
curl "http://localhost:3000/api/questions?category=music&locale=ru"
```

**Ожидаемый результат:**
- Возвращаются только вопросы с категорией "music"
- Поиск нечувствителен к регистру

#### 2.3 Проверка кеширования
```bash
# Первый запрос (должен быть cache miss)
curl "http://localhost:3000/api/questions?type=BLITZ&locale=ru"

# Второй запрос (должен быть cache hit)
curl "http://localhost:3000/api/questions?type=BLITZ&locale=ru"
```

**Ожидаемый результат:**
- В логах сервера видно "Cache miss" для первого запроса
- В логах сервера видно "Cache hit" для второго запроса
- Время ответа второго запроса значительно меньше

#### 2.4 Фильтрация по паку
```bash
curl "http://localhost:3000/api/questions?packId=test-pack-001&type=BLITZ"
```

**Ожидаемый результат:**
- Возвращаются только вопросы из указанного пака
- Фильтрация работает корректно

---

## 3. 🎵 Медиа (MELODY/SCENE)

### Критерии приемки
- ✅ Все placeholder-clipId заменены на реальные MediaAsset.id
- ✅ Клипы воспроизводятся корректно
- ✅ Медиа-файлы доступны по подписанным URL

### Тесты

#### 3.1 Проверка placeholder медиа
```bash
curl "http://localhost:3000/api/admin/questions/placeholder-media?type=MELODY"
```

**Ожидаемый результат:**
- Возвращаются вопросы с placeholder медиа
- `mediaField` указывает на правильное поле (`clipId` для MELODY, `stillId` для SCENE)
- `placeholderValue` содержит placeholder ID

#### 3.2 Замена placeholder медиа
```bash
# 1. Получить список медиа-ассетов
curl "http://localhost:3000/api/admin/media/assets?type=AUDIO"

# 2. Заменить placeholder на реальный медиа-ассет
curl -X POST "http://localhost:3000/api/admin/questions/{questionId}/replace-media" \
  -H "Content-Type: application/json" \
  -d '{"mediaAssetId": "real-media-asset-id"}'
```

**Ожидаемый результат:**
- HTTP 200 OK
- `success: true` в ответе
- `question.payload.clipId` содержит реальный ID медиа-ассета
- `isPlaceholder: false` в payload

#### 3.3 Проверка воспроизведения
```bash
# 1. Запустить игру с MELODY/SCENE вопросом
# 2. Проверить, что медиа загружается и воспроизводится
# 3. Проверить, что URL подписанный и работает
```

**Ожидаемый результат:**
- Медиа загружается без ошибок
- URL содержит подпись и параметры TTL
- Воспроизведение начинается корректно

#### 3.4 Проверка совместимости типов
```bash
# Попытка заменить MELODY вопрос IMAGE медиа-ассетом
curl -X POST "http://localhost:3000/api/admin/questions/{melodyQuestionId}/replace-media" \
  -H "Content-Type: application/json" \
  -d '{"mediaAssetId": "image-asset-id"}'
```

**Ожидаемый результат:**
- HTTP 400 Bad Request
- Ошибка: "Invalid media type IMAGE for question type MELODY"

---

## 4. 🏆 Скоринг

### Критерии приемки
- ✅ BLITZ: 10 + бонус за скорость (до 5 очков)
- ✅ FACT_MYTH: 10 + 5 за объяснение
- ✅ TIMELINE: 5 за каждый правильный + 10 за полный порядок
- ✅ ODD_ONE_OUT: 10 + 5 за объяснение
- ✅ COMMON_LINK: 15 - 5 за подсказку
- ✅ GEOMAP: 15/12/9/6/3/0 в зависимости от расстояния
- ✅ FINAL: ставка при правильном ответе, -ставка при неправильном

### Тесты

#### 4.1 BLITZ скоринг
```javascript
// Тест быстрого ответа (максимальный бонус)
const result = scoreAnswer('BLITZ', {
  options: ['A', 'B', 'C', 'D'],
  answerIndex: 0,
  durationMs: 10000
}, {
  optionIndex: 0
}, { elapsedMs: 1000, totalMs: 10000 });

// Ожидаемый результат: correct: true, scoreDelta: 15 (10 + 5)
```

#### 4.2 FACT_MYTH скоринг
```javascript
// Тест с объяснением
const result = scoreAnswer('FACT_MYTH', {
  isFact: true
}, {
  value: true,
  explained: true
});

// Ожидаемый результат: correct: true, scoreDelta: 15 (10 + 5)
```

#### 4.3 TIMELINE скоринг
```javascript
// Тест частично правильного порядка
const result = scoreAnswer('TIMELINE', {
  items: [
    { id: 'a', correctPosition: 0 },
    { id: 'b', correctPosition: 1 },
    { id: 'c', correctPosition: 2 }
  ]
}, {
  positions: [
    { itemId: 'a', position: 0 }, // правильный
    { itemId: 'b', position: 2 }, // неправильный
    { itemId: 'c', position: 1 }  // неправильный
  ]
});

// Ожидаемый результат: correct: false, scoreDelta: 5 (1 правильный)
```

#### 4.4 GEOMAP скоринг
```javascript
// Тест различных расстояний
const testCases = [
  { distance: 2, expected: 15 },   // ≤5км
  { distance: 15, expected: 12 },  // ≤25км
  { distance: 50, expected: 9 },   // ≤100км
  { distance: 200, expected: 6 },  // ≤300км
  { distance: 500, expected: 3 },  // ≤1000км
  { distance: 2000, expected: 0 }  // >1000км
];

testCases.forEach(({ distance, expected }) => {
  const result = scoreAnswer('GEOMAP', {}, { distanceKm: distance });
  // Ожидаемый результат: scoreDelta: expected
});
```

#### 4.5 FINAL скоринг
```javascript
// Тест правильного ответа
const result = scoreAnswer('FINAL', {
  questionType: 'blitz',
  wager: 500
}, {
  wager: 500,
  answer: 'correct_answer'
}, { teamScore: 1000 });

// Ожидаемый результат: correct: true, scoreDelta: 500
```

---

## 5. 🌐 i18n (Локализация)

### Критерии приемки
- ✅ При создании ru-комнаты вопросы и UI на русском
- ✅ При создании en-комнаты вопросы и UI на английском
- ✅ Переключение языка работает корректно

### Тесты

#### 5.1 Создание русской комнаты
```bash
# 1. Открыть /create-room
# 2. Выбрать "🇷🇺 Русский" в селекте локали
# 3. Создать комнату
# 4. Проверить UI и вопросы
```

**Ожидаемый результат:**
- Все тексты интерфейса на русском языке
- Вопросы загружаются с `locale: "ru"`
- Переводы берутся из `src/i18n/ru.json`

#### 5.2 Создание английской комнаты
```bash
# 1. Открыть /create-room
# 2. Выбрать "🇺🇸 English" в селекте локали
# 3. Создать комнату
# 4. Проверить UI и вопросы
```

**Ожидаемый результат:**
- Все тексты интерфейса на английском языке
- Вопросы загружаются с `locale: "en"`
- Переводы берутся из `src/i18n/en.json`

#### 5.3 Переключение языка
```bash
# 1. В игре нажать на переключатель языка
# 2. Выбрать другой язык
# 3. Проверить, что UI обновился
```

**Ожидаемый результат:**
- UI мгновенно переключается на выбранный язык
- Настройка сохраняется в localStorage
- При перезагрузке страницы язык сохраняется

#### 5.4 Проверка API локализации
```bash
# Запрос вопросов на русском
curl "http://localhost:3000/api/questions?locale=ru&type=BLITZ"

# Запрос вопросов на английском
curl "http://localhost:3000/api/questions?locale=en&type=BLITZ"
```

**Ожидаемый результат:**
- Первый запрос возвращает только русские вопросы
- Второй запрос возвращает только английские вопросы
- `payload.question` содержит текст на соответствующем языке

---

## 6. 🔌 WebSocket события

### Критерии приемки
- ✅ `round:start` → `round:tick` → `answer:submit` → `round:result` работает
- ✅ Табло обновляется в реальном времени
- ✅ Синхронизация между клиентами

### Тесты

#### 6.1 Полный цикл раунда
```javascript
// 1. Подключиться к WebSocket
const socket = io('ws://localhost:3000');

// 2. Присоединиться к комнате
socket.emit('join', { roomId: 'test-room', teamId: 'team-1' });

// 3. Слушать события
socket.on('round:start', (data) => {
  console.log('Round started:', data);
  // Проверить: data.roundType, data.payload, data.endAtMs
});

socket.on('round:tick', (data) => {
  console.log('Round tick:', data);
  // Проверить: data.remainingMs уменьшается
});

socket.on('round:result', (data) => {
  console.log('Round result:', data);
  // Проверить: data.teams с обновленными счетами
});
```

**Ожидаемый результат:**
- События приходят в правильном порядке
- `round:tick` приходит каждую секунду
- `round:result` содержит актуальные счета команд

#### 6.2 Отправка ответа
```javascript
// Отправить ответ
socket.emit('answer:submit', {
  roomId: 'test-room',
  roundId: 'round-123',
  teamId: 'team-1',
  submission: { optionIndex: 0 }
}, (response) => {
  console.log('Answer submitted:', response);
  // Проверить: response.ok === true
});
```

**Ожидаемый результат:**
- Ответ принимается сервером
- Счет команды обновляется
- Другие клиенты получают обновление

#### 6.3 Синхронизация табло
```javascript
// На двух клиентах одновременно
// 1. Клиент A отправляет ответ
// 2. Клиент B должен увидеть обновление счета
```

**Ожидаемый результат:**
- Табло обновляется на всех клиентах одновременно
- Счет отображается корректно
- Нет задержек в обновлении

#### 6.4 Обработка ошибок
```javascript
// Отправить некорректный ответ
socket.emit('answer:submit', {
  roomId: 'invalid-room',
  roundId: 'invalid-round',
  teamId: 'team-1',
  submission: {}
}, (response) => {
  // Проверить обработку ошибки
});
```

**Ожидаемый результат:**
- Сервер возвращает ошибку
- Клиент получает понятное сообщение об ошибке
- Соединение не разрывается

---

## 7. 🛡️ Анти-чит

### Критерии приемки
- ✅ Seek блокируется (клавиатура, мышь, touch)
- ✅ Подписанные ссылки истекают по TTL
- ✅ Контекстное меню отключено
- ✅ Нативные контролы скрыты

### Тесты

#### 7.1 Блокировка seek
```javascript
// В браузере открыть консоль и попробовать:
const audio = document.querySelector('audio');
audio.currentTime = 10; // Должно быть заблокировано
audio.seek(5); // Должно быть заблокировано

// Попробовать клавиши:
// Space, стрелки, Page Up/Down - должны быть заблокированы
```

**Ожидаемый результат:**
- `currentTime` не изменяется
- События `seeking`, `seeked` не срабатывают
- Клавиши не работают

#### 7.2 Проверка TTL подписанных ссылок
```bash
# 1. Получить подписанную ссылку
curl -X POST "http://localhost:3000/api/media/play" \
  -H "Content-Type: application/json" \
  -d '{"mediaKey": "test-audio.m3u8"}'

# 2. Подождать 130 секунд (больше TTL 120с)

# 3. Попробовать использовать старую ссылку
curl "https://s3.amazonaws.com/bucket/old-signed-url"
```

**Ожидаемый результат:**
- Первый запрос возвращает подписанную ссылку
- Второй запрос возвращает 403 Forbidden
- URL содержит параметры `X-Amz-Expires`

#### 7.3 Проверка контекстного меню
```javascript
// Правый клик на медиа-элементе
// Должно быть заблокировано
```

**Ожидаемый результат:**
- Контекстное меню не появляется
- `contextmenu` событие заблокировано

#### 7.4 Проверка скрытия контролов
```css
/* Проверить CSS */
audio::-webkit-media-controls { display: none !important; }
video::-webkit-media-controls { display: none !important; }
```

**Ожидаемый результат:**
- Нативные контролы не отображаются
- Полноэкранный режим недоступен
- Скачивание заблокировано

#### 7.5 Проверка генерации новых URL
```bash
# 1. Получить первый URL
curl -X POST "http://localhost:3000/api/media/play" \
  -H "Content-Type: application/json" \
  -d '{"mediaKey": "test-audio.m3u8"}'

# 2. Получить второй URL
curl -X POST "http://localhost:3000/api/media/play" \
  -H "Content-Type: application/json" \
  -d '{"mediaKey": "test-audio.m3u8"}'
```

**Ожидаемый результат:**
- URL разные (разные подписи)
- Оба URL работают в течение TTL
- Старые URL перестают работать после истечения

---

## 8. 🧪 Интеграционные тесты

### 8.1 Полный сценарий игры
```bash
# 1. Создать русскую комнату
# 2. Присоединиться с двух команд
# 3. Запустить раунд BLITZ
# 4. Ответить на вопросы
# 5. Проверить скоринг
# 6. Запустить раунд MELODY
# 7. Проверить воспроизведение медиа
# 8. Завершить игру
```

### 8.2 Тест производительности
```bash
# 1. Создать 10 комнат одновременно
# 2. Запустить раунды во всех комнатах
# 3. Проверить стабильность WebSocket соединений
# 4. Проверить время отклика API
```

### 8.3 Тест отказоустойчивости
```bash
# 1. Прервать соединение во время игры
# 2. Восстановить соединение
# 3. Проверить восстановление состояния
# 4. Проверить синхронизацию
```

---

## 9. 📊 Критерии успеха

### Обязательные требования
- [ ] Все 7 разделов чеклиста пройдены
- [ ] Нет критических ошибок
- [ ] Производительность в пределах нормы
- [ ] Безопасность обеспечена

### Дополнительные требования
- [ ] Логирование работает корректно
- [ ] Мониторинг настроен
- [ ] Документация актуальна
- [ ] Тесты покрывают основные сценарии

---

## 10. 🚨 Известные проблемы

### Если что-то не работает:

1. **Импорт паков**: Проверить схему валидации в `server/schemas/pack.schema.ts`
2. **Фильтрация**: Проверить Redis подключение и кеширование
3. **Медиа**: Проверить S3 конфигурацию и подписи URL
4. **Скоринг**: Проверить логику в `server/src/scoring.ts`
5. **i18n**: Проверить файлы переводов в `src/i18n/`
6. **WebSocket**: Проверить соединение и обработчики событий
7. **Анти-чит**: Проверить TTL конфигурацию и блокировку событий

### Логи для отладки:
```bash
# Серверные логи
tail -f server/logs/app.log

# WebSocket логи
tail -f server/logs/websocket.log

# Redis логи
redis-cli monitor
```

---

**Дата создания**: $(date)  
**Версия**: 1.0  
**Статус**: Готов к тестированию


