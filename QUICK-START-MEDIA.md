# 🎬 Быстрый старт медиа-инфраструктуры

Этот документ поможет вам быстро запустить медиа-инфраструктуру для проекта Erudit Battle.

## 🚀 Быстрый запуск

### 1. Установка зависимостей

```bash
# Установка зависимостей сервера
cd server
npm install

# Или с pnpm
pnpm install
```

### 2. Настройка переменных окружения

Скопируйте пример конфигурации:

```bash
cp server/env.example server/.env
```

Отредактируйте `server/.env`:

```env
# AWS S3 Configuration (для продакшена)
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_access_key_here
AWS_SECRET_ACCESS_KEY=your_secret_key_here
S3_BUCKET_NAME=erudit-battle-media
MEDIA_BASE_URL=https://media.erudit-battle.com

# Для локальной разработки с MinIO
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=minioadmin
AWS_SECRET_ACCESS_KEY=minioadmin123
S3_BUCKET_NAME=erudit-battle-media
MEDIA_BASE_URL=http://localhost:9000/erudit-battle-media

# Server Configuration
PORT=3001
NODE_ENV=development
```

### 3. Запуск в режиме разработки

#### Windows:
```powershell
.\scripts\media-setup.ps1 -Dev
```

#### Linux/Mac:
```bash
chmod +x scripts/media-setup.sh
./scripts/media-setup.sh dev
```

### 4. Проверка работы

Откройте браузер и перейдите по адресам:

- **MinIO Console**: http://localhost:9001 (admin/admin123)
- **API Server**: http://localhost:3001
- **Nginx**: http://localhost

### 5. Тестирование API

#### Windows:
```powershell
.\scripts\test-media.ps1
```

#### Linux/Mac:
```bash
# Создайте тестовый файл
echo "test content" > test.txt

# Тест загрузки
curl -X POST -F "file=@test.txt" http://localhost:3001/api/media/upload

# Тест метаданных
curl "http://localhost:3001/api/media/metadata?url=http://localhost:9000/erudit-battle-media/uploads/test.txt"
```

## 📡 API Эндпоинты

### Загрузка файла
```http
POST /api/media/upload
Content-Type: multipart/form-data

file: [файл]
folder: [папка в S3]
```

### Обработка видео
```http
POST /api/media/process
Content-Type: application/json

{
  "inputUrl": "https://media.erudit-battle.com/uploads/video.mp4",
  "quality": "medium",
  "format": "mp4",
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

## 🐳 Docker

### Запуск всей инфраструктуры
```bash
docker-compose -f docker-compose.media.yml up -d
```

### Остановка
```bash
docker-compose -f docker-compose.media.yml down
```

### Очистка
```bash
docker-compose -f docker-compose.media.yml down -v
docker system prune -f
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

2. Создайте bucket `erudit-battle-media` в MinIO Console

3. Запустите сервер:
```bash
cd server
npm run dev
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

### Переменные окружения для продакшена

```env
# AWS S3
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_access_key_here
AWS_SECRET_ACCESS_KEY=your_secret_key_here
S3_BUCKET_NAME=erudit-battle-media
MEDIA_BASE_URL=https://media.erudit-battle.com

# Server
PORT=3001
NODE_ENV=production

# CORS
CORS_ORIGIN=https://yourdomain.com
```

## 🐛 Устранение неполадок

### FFmpeg не найден

```bash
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

- [Полная документация](./MEDIA-INFRASTRUCTURE.md)
- [FFmpeg документация](https://ffmpeg.org/documentation.html)
- [AWS S3 SDK](https://docs.aws.amazon.com/sdk-for-javascript/v3/developer-guide/)
- [HLS спецификация](https://tools.ietf.org/html/rfc8216)
- [Nginx документация](https://nginx.org/en/docs/)
