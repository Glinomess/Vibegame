# Runbook: Загрузка медиа и HLS обработка

## Обзор

Этот runbook описывает процедуры загрузки медиафайлов и их обработки в HLS формат для воспроизведения в Erudit Battle.

## Поддерживаемые форматы

### Входные форматы
- **Видео**: MP4, AVI, MOV, MKV, WebM
- **Аудио**: MP3, WAV, AAC, OGG, FLAC
- **Изображения**: JPG, PNG, GIF, WebP

### Выходные форматы
- **HLS** (HTTP Live Streaming) - основной формат для воспроизведения
- **MP4** - для прямого воспроизведения

## Процедуры

### 1. Загрузка через админ-панель

1. **Откройте админ-панель**: `http://localhost:3000/admin`
2. **Перейдите в раздел "Медиа"**
3. **Выберите файл** для загрузки
4. **Заполните метаданные**:
   - Название
   - Автор
   - Источник
   - Лицензия
   - Разрешение на коммерческое использование
5. **Нажмите "Загрузить"**

### 2. Загрузка через API

#### POST /api/admin/media/upload

```bash
curl -X POST http://localhost:3000/api/admin/media/upload \
  -F "file=@video.mp4" \
  -F "type=VIDEO" \
  -F "title=Sample Video" \
  -F "author=John Doe" \
  -F "source=Internal" \
  -F "license=CC BY 4.0" \
  -F "commercialUse=true"
```

#### Ответ API

```json
{
  "success": true,
  "mediaAsset": {
    "id": "clx1234567890",
    "type": "VIDEO",
    "url": "https://s3.amazonaws.com/bucket/media/video/1234567890/playlist.m3u8",
    "meta": {
      "title": "Sample Video",
      "author": "John Doe",
      "source": "Internal",
      "license": "CC BY 4.0",
      "commercialUse": true,
      "originalName": "video.mp4",
      "size": 1048576,
      "mimeType": "video/mp4"
    }
  }
}
```

### 3. HLS обработка

#### Автоматическая обработка

При загрузке видео/аудио файлов система автоматически:
1. Конвертирует в HLS формат
2. Создает сегменты по 2 секунды
3. Генерирует плейлист (.m3u8)
4. Загружает все файлы в S3

#### Ручная обработка

```bash
curl -X POST http://localhost:3000/api/media/process \
  -H "Content-Type: application/json" \
  -d '{
    "inputUrl": "https://s3.amazonaws.com/bucket/input/video.mp4",
    "quality": "medium",
    "createHLS": true,
    "duration": 60,
    "startTime": 0
  }'
```

## Конфигурация HLS

### Параметры сегментации
- **Длительность сегмента**: 2 секунды
- **Размер плейлиста**: 0 (бесконечный)
- **Битрейт видео**: 1500k (medium), 3000k (high), 500k (low)
- **Разрешение**: 1280x720 (medium), 1920x1080 (high), 640x360 (low)

### Кодеки
- **Видео**: H.264 (libx264)
- **Аудио**: AAC
- **Контейнер**: MPEG-TS (.ts сегменты)

## Структура HLS файлов

```
media/
├── video/
│   └── 1234567890/
│       ├── playlist.m3u8
│       ├── segment_000.ts
│       ├── segment_001.ts
│       └── ...
└── audio/
    └── 1234567890/
        ├── playlist.m3u8
        ├── segment_000.ts
        └── ...
```

## Мониторинг обработки

### Проверка статуса

```bash
# Проверить логи обработки
docker-compose logs app | grep "HLS"

# Проверить файлы в S3
aws s3 ls s3://your-bucket/media/video/1234567890/

# Проверить доступность плейлиста
curl -I https://s3.amazonaws.com/bucket/media/video/1234567890/playlist.m3u8
```

### Метрики

- Время обработки файла
- Размер выходных файлов
- Количество сегментов
- Успешность загрузки в S3

## Troubleshooting

### Проблема: Ошибка конвертации

**Симптомы:**
- Ошибка "FFmpeg process failed"
- Неполные HLS файлы
- Ошибки в логах

**Решение:**
1. Проверьте формат входного файла
2. Убедитесь, что FFmpeg установлен
3. Проверьте доступное место на диске
4. Проверьте права доступа к временным файлам

```bash
# Проверить FFmpeg
docker-compose exec app ffmpeg -version

# Проверить место на диске
docker-compose exec app df -h

# Проверить права доступа
docker-compose exec app ls -la /app/temp/
```

### Проблема: Медленная обработка

**Симптомы:**
- Время обработки > 5 минут
- Высокая нагрузка на CPU
- Таймауты

**Решение:**
1. Уменьшите качество (bitrate)
2. Увеличьте ресурсы контейнера
3. Оптимизируйте входной файл

### Проблема: Ошибки загрузки в S3

**Симптомы:**
- Ошибка "S3 upload failed"
- Неполные файлы в S3
- 403/404 ошибки при воспроизведении

**Решение:**
1. Проверьте AWS credentials
2. Убедитесь в правильности bucket name
3. Проверьте права доступа к S3
4. Проверьте сетевую связность

```bash
# Проверить AWS credentials
docker-compose exec app aws sts get-caller-identity

# Проверить доступность S3
docker-compose exec app aws s3 ls s3://your-bucket/
```

## Оптимизация

### Рекомендации по входным файлам

1. **Видео**:
   - Разрешение: 1280x720 или 1920x1080
   - Битрейт: 1-3 Mbps
   - Формат: MP4 с H.264

2. **Аудио**:
   - Битрейт: 128-320 kbps
   - Формат: MP3 или AAC
   - Частота: 44.1 kHz

### Настройки производительности

```yaml
# docker-compose.yml
services:
  app:
    environment:
      - FFMPEG_THREADS=4
      - HLS_SEGMENT_DURATION=2
      - HLS_PLAYLIST_SIZE=0
    deploy:
      resources:
        limits:
          cpus: '2.0'
          memory: 4G
```

## Безопасность

### Проверка лицензий

Система автоматически проверяет:
- Разрешение на коммерческое использование
- Требования к атрибуции
- Ограничения на модификацию

### Очистка временных файлов

```bash
# Очистить временные файлы
docker-compose exec app rm -rf /app/temp/*

# Автоматическая очистка (настроена в коде)
# Файлы удаляются через 1 час после обработки
```

## Контакты

- **Разработчик**: dev-team@erudit-battle.com
- **DevOps**: devops@erudit-battle.com
- **Экстренная связь**: +7-XXX-XXX-XXXX
