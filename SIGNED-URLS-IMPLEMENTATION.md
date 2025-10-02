# Система подписанных URL для защиты медиа

## Обзор

Реализована система подписанных URL с TTL для защиты медиафайлов от прямого скачивания и шэринга. Система обеспечивает:

- Генерацию коротких подписанных ссылок (TTL 60-180 секунд)
- Автоматическую выдачу новых ссылок при `media:play`
- Немедленное истечение ссылок при `media:stop`
- Кеширование на клиенте для оптимизации

## Архитектура

### Серверная часть

#### 1. Конфигурация S3 (`server/src/config/s3.ts`)

```typescript
export const signedUrlConfig = {
  defaultExpiration: 120, // 2 минуты (60-180с как требуется)
  maxExpiration: 180, // 3 минуты максимум
  minExpiration: 60, // 1 минута минимум
  mediaPlayExpiration: 120, // 2 минуты для media:play
  mediaStopExpiration: 0, // 0 секунд для media:stop
};
```

#### 2. MediaService (`server/src/media/index.ts`)

Новые методы:
- `getMediaPlaySignedUrl(key)` - генерация URL для воспроизведения
- `getMediaStopSignedUrl(key)` - генерация URL с истекшим TTL
- `isSignedUrl(url)` - проверка подписанного URL
- `extractS3Key(url)` - извлечение ключа S3

#### 3. API Endpoints (`server/src/routes/media.ts`)

- `POST /api/media/signed-url` - генерация подписанного URL
- `POST /api/media/validate-url` - проверка валидности URL

#### 4. WebSocket обработчики (`server/src/index.ts`)

- `media:play` - автоматически генерирует подписанный URL
- `media:stop` - генерирует URL с истекшим TTL

### Клиентская часть

#### 1. Утилиты (`src/utils/media.ts`)

- `isSignedUrl(url)` - проверка подписанного URL
- `getSignedUrl(url, action)` - получение подписанного URL
- `validateSignedUrl(url)` - валидация URL
- `SignedUrlCache` - кеш с TTL

#### 2. Медиа-плееры

- `AudioPlayer.vue` - поддержка подписанных URL
- `VideoPlayer.vue` - поддержка подписанных URL

#### 3. Медиа-стор (`src/stores/media.ts`)

- Обработка подписанных URL в `handlePlay`
- Очистка кеша в `handleStop`

## Использование

### 1. Автоматическая генерация

При отправке `media:play` события сервер автоматически:

```javascript
// Клиент отправляет
socket.emit('media:play', {
  clipId: 'audio-001',
  url: 'https://media.erudit-battle.com/audio/sample.mp3'
});

// Сервер отвечает с подписанным URL
socket.on('media:play', (payload) => {
  // payload.url теперь содержит подписанный URL
  // payload.signedUrl = true
  // payload.expiresIn = 120
});
```

### 2. Ручная генерация

```javascript
import { getSignedUrl } from '@/utils/media';

// Получение подписанного URL для воспроизведения
const signedUrl = await getSignedUrl(originalUrl, 'play');

// Получение URL с истекшим TTL
const expiredUrl = await getSignedUrl(originalUrl, 'stop');
```

### 3. Кеширование

```javascript
import { signedUrlCache } from '@/utils/media';

// Кеш автоматически управляется плеерами
// Ручная очистка при необходимости
signedUrlCache.clear();
```

## Безопасность

### 1. TTL настройки

- **Play URL**: 120 секунд (2 минуты)
- **Stop URL**: 0 секунд (немедленное истечение)
- **Максимум**: 180 секунд (3 минуты)
- **Минимум**: 60 секунд (1 минута)

### 2. Защита от шэринга

- URL истекают автоматически через 2 минуты
- При `media:stop` URL становятся недействительными немедленно
- Невозможно использовать старые ссылки

### 3. Валидация

- Проверка формата URL
- Валидация подписей AWS
- Обработка ошибок с fallback на оригинальные URL

## Тестирование

### 1. Unit тесты

```bash
cd server
npm test signed-urls.test.ts
```

### 2. API тесты

```bash
cd server
node test-signed-urls.js
```

### 3. Интеграционные тесты

1. Запустите сервер
2. Откройте браузер
3. Проверьте работу медиа-плееров
4. Убедитесь, что URL истекают через 2 минуты

## Мониторинг

### Логи

- Генерация подписанных URL
- Ошибки валидации
- Очистка кеша

### Метрики

- Количество сгенерированных URL
- Время жизни URL
- Частота ошибок

## Конфигурация

### Переменные окружения

```env
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_key
AWS_SECRET_ACCESS_KEY=your_secret
S3_BUCKET_NAME=erudit-battle-media
MEDIA_BASE_URL=https://media.erudit-battle.com
```

### Настройка TTL

Измените значения в `server/src/config/s3.ts`:

```typescript
export const signedUrlConfig = {
  mediaPlayExpiration: 120, // секунды
  mediaStopExpiration: 0,   // секунды
};
```

## Устранение неполадок

### 1. URL не генерируются

- Проверьте AWS credentials
- Убедитесь, что S3 bucket доступен
- Проверьте логи сервера

### 2. URL истекают слишком быстро

- Проверьте настройки TTL
- Убедитесь, что часы сервера синхронизированы

### 3. Плееры не воспроизводят

- Проверьте CORS настройки S3
- Убедитесь, что URL валидны
- Проверьте консоль браузера на ошибки

## Будущие улучшения

1. **Динамический TTL** - настройка TTL в зависимости от типа медиа
2. **Мониторинг** - дашборд для отслеживания использования
3. **Аналитика** - статистика по URL и их использованию
4. **Кеширование** - Redis для кеширования подписанных URL
5. **CDN интеграция** - поддержка CloudFront подписанных URL
