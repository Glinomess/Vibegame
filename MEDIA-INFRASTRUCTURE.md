# Медиа-инфраструктура Erudit Battle

Этот документ описывает медиа-инфраструктуру для проекта Erudit Battle, включая настройку S3, FFmpeg и HLS.

## 🏗️ Архитектура

### Компоненты

1. **S3 Storage** - Хранение медиафайлов
2. **FFmpeg** - Обработка видео и аудио
3. **HLS** - Адаптивная потоковая передача
4. **Nginx** - Раздача медиафайлов
5. **MinIO** - Локальная альтернатива S3 для разработки

### Структура файлов

```
server/
├── src/
│   ├── media/
│   │   └── index.ts          # Основной сервис медиа
│   ├── routes/
│   │   └── media.ts          # API эндпоинты
│   ├── config/
│   │   ├── s3.ts            # Конфигурация S3
│   │   └── ffmpeg.ts        # Конфигурация FFmpeg
│   ├── middleware/
│   │   └── media.ts         # Middleware для медиа
│   └── utils/
│       └── media-utils.ts   # Утилиты для медиа
├── temp/                    # Временные файлы
├── media/                   # Локальные медиафайлы
└── uploads/                 # Загруженные файлы
```

## 🚀 Быстрый старт

### 1. Установка зависимостей

```bash
# Установка зависимостей сервера
cd server
npm install

# Или с pnpm
pnpm install
```

### 2. Настройка переменных окружения

Скопируйте `server/env.example` в `server/.env` и настройте:

```env
# AWS S3 Configuration
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_access_key_here
AWS_SECRET_ACCESS_KEY=your_secret_key_here
S3_BUCKET_NAME=erudit-battle-media
MEDIA_BASE_URL=https://media.erudit-battle.com

# Server Configuration
PORT=3001
NODE_ENV=development
```

### 3. Запуск в режиме разработки

```bash
# Windows
.\scripts\media-setup.ps1 -Dev

# Linux/Mac
chmod +x scripts/media-setup.sh
./scripts/media-setup.sh dev
```

### 4. Запуск в режиме продакшена

```bash
# Windows
.\scripts\media-setup.ps1 -Prod

# Linux/Mac
./scripts/media-setup.sh prod
```

## 📡 API Эндпоинты

### Загрузка файла

```http
POST /api/media/upload
Content-Type: multipart/form-data

file: [файл]
folder: [папка в S3]
```

**Ответ:**
```json
{
  "success": true,
  "url": "https://media.erudit-battle.com/uploads/video.mp4",
  "filename": "video.mp4",
  "size": 1024000,
  "type": "video/mp4"
}
```

### Обработка видео

```http
POST /api/media/process
Content-Type: application/json

{
  "inputUrl": "https://media.erudit-battle.com/uploads/video.mp4",
  "quality": "medium",
  "format": "mp4",
  "duration": 30,
  "startTime": 0,
  "createHLS": false
}
```

### Создание HLS

```http
POST /api/media/process
Content-Type: application/json

{
  "inputUrl": "https://media.erudit-battle.com/uploads/video.mp4",
  "createHLS": true,
  "quality": "medium"
}
```

### Создание превью

```http
POST /api/media/thumbnail
Content-Type: application/json

{
  "inputUrl": "https://media.erudit-battle.com/uploads/video.mp4",
  "timeOffset": 5
}
```

### Извлечение аудио

```http
POST /api/media/extract-audio
Content-Type: application/json

{
  "inputUrl": "https://media.erudit-battle.com/uploads/video.mp4"
}
```

### Получение метаданных

```http
GET /api/media/metadata?url=https://media.erudit-battle.com/uploads/video.mp4
```

### Удаление файла

```http
DELETE /api/media/delete
Content-Type: application/json

{
  "url": "https://media.erudit-battle.com/uploads/video.mp4"
}
```

## 🎥 Поддерживаемые форматы

### Видео
- MP4 (H.264)
- WebM (VP9)
- AVI
- MOV

### Аудио
- MP3
- WAV
- AAC
- OGG

### Изображения
- JPEG
- PNG
- GIF
- WebP

## ⚙️ Конфигурация

### FFmpeg настройки

```typescript
// server/src/config/ffmpeg.ts
export const ffmpegConfig = {
  hls: {
    segmentDuration: 10,    // Длительность сегмента в секундах
    playlistSize: 0,        // Размер плейлиста (0 = бесконечный)
    bitrate: {
      low: '500k',
      medium: '1500k',
      high: '3000k'
    },
    resolution: {
      low: '640x360',
      medium: '1280x720',
      high: '1920x1080'
    }
  }
};
```

### S3 настройки

```typescript
// server/src/config/s3.ts
export const s3Config = {
  region: 'us-east-1',
  bucketName: 'erudit-battle-media',
  baseUrl: 'https://media.erudit-battle.com'
};
```

## 🔧 Разработка

### Локальная разработка с MinIO

1. Запустите MinIO:
```bash
docker run -p 9000:9000 -p 9001:9001 \
  -e MINIO_ROOT_USER=minioadmin \
  -e MINIO_ROOT_PASSWORD=minioadmin123 \
  minio/minio server /data --console-address ":9001"
```

2. Создайте bucket `erudit-battle-media`

3. Настройте переменные окружения:
```env
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=minioadmin
AWS_SECRET_ACCESS_KEY=minioadmin123
S3_BUCKET_NAME=erudit-battle-media
MEDIA_BASE_URL=http://localhost:9000/erudit-battle-media
```

### Тестирование

```bash
# Запуск тестов
npm test

# Запуск с покрытием
npm run test:coverage
```

## 🚀 Деплой

### Docker

```bash
# Сборка образа
docker build -f server/Dockerfile.media -t erudit-battle-media .

# Запуск контейнера
docker run -p 3001:3001 \
  -e AWS_ACCESS_KEY_ID=your_key \
  -e AWS_SECRET_ACCESS_KEY=your_secret \
  -e S3_BUCKET_NAME=your_bucket \
  erudit-battle-media
```

### Docker Compose

```bash
# Запуск всей инфраструктуры
docker-compose -f docker-compose.media.yml up -d

# Остановка
docker-compose -f docker-compose.media.yml down
```

## 📊 Мониторинг

### Логи

```bash
# Логи медиа-сервера
docker logs erudit-media-server

# Логи Nginx
docker logs erudit-nginx

# Логи MinIO
docker logs erudit-minio
```

### Метрики

- Размер загруженных файлов
- Время обработки видео
- Количество ошибок
- Использование дискового пространства

## 🔒 Безопасность

### CORS

Настроен CORS для всех доменов в режиме разработки. В продакшене ограничьте домены:

```nginx
add_header Access-Control-Allow-Origin "https://yourdomain.com";
```

### Аутентификация

Добавьте аутентификацию для API эндпоинтов:

```typescript
// Пример middleware для аутентификации
export const authenticateToken = (req: Request, res: Response, next: NextFunction) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    return res.status(401).json({ error: 'Токен не предоставлен' });
  }
  // Проверка токена
  next();
};
```

## 🐛 Устранение неполадок

### FFmpeg не найден

```bash
# Установка FFmpeg
# Ubuntu/Debian
sudo apt update && sudo apt install ffmpeg

# macOS
brew install ffmpeg

# Windows
# Скачайте с https://ffmpeg.org/download.html
```

### Ошибки S3

1. Проверьте переменные окружения
2. Убедитесь, что bucket существует
3. Проверьте права доступа

### Проблемы с HLS

1. Убедитесь, что сегменты загружены в S3
2. Проверьте CORS настройки
3. Убедитесь, что MIME типы настроены правильно

## 📚 Дополнительные ресурсы

- [FFmpeg документация](https://ffmpeg.org/documentation.html)
- [AWS S3 SDK](https://docs.aws.amazon.com/sdk-for-javascript/v3/developer-guide/)
- [HLS спецификация](https://tools.ietf.org/html/rfc8216)
- [Nginx документация](https://nginx.org/en/docs/)
