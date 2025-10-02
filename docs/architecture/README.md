# Архитектура системы - Erudit Battle

## Обзор

Erudit Battle - это система для проведения командных квиз-игр с поддержкой медиа-раундов, синхронизации времени и администрирования контента.

## Высокоуровневая архитектура

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │   Backend       │    │   Database      │
│   (Vue 3)       │◄──►│   (Node.js)     │◄──►│   (PostgreSQL)  │
│                 │    │                 │    │                 │
│ - Game UI       │    │ - REST API      │    │ - Game Data     │
│ - Admin Panel   │    │ - WebSocket     │    │ - Questions     │
│ - Media Player  │    │ - Media Proc    │    │ - Media Assets  │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         │                       │                       │
         ▼                       ▼                       ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   CDN/Storage   │    │   Redis Cache   │    │   File System   │
│   (S3)          │    │                 │    │                 │
│                 │    │ - Session Store │    │ - Temp Files    │
│ - Media Files   │    │ - Game State    │    │ - HLS Segments  │
│ - HLS Streams   │    │ - Time Sync     │    │ - Logs          │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

## Компоненты системы

### Frontend (Vue 3)

#### Основные модули
- **Game Engine** - логика игры и состояние
- **Media Player** - воспроизведение HLS потоков
- **Time Sync** - синхронизация времени между клиентами
- **Admin Panel** - управление контентом

#### Технологии
- Vue 3 + TypeScript
- Pinia для управления состоянием
- Vue Router для навигации
- Tailwind CSS для стилизации
- Socket.IO клиент для WebSocket

### Backend (Node.js)

#### Основные модули
- **Game Engine** - серверная логика игры
- **Media Processing** - обработка медиафайлов
- **Time Synchronization** - синхронизация времени
- **Admin API** - управление контентом

#### Технологии
- Node.js + Express
- Socket.IO для WebSocket
- Prisma ORM для работы с БД
- FFmpeg для обработки медиа
- Redis для кэширования

### Database (PostgreSQL)

#### Основные таблицы
- **Game** - информация об играх
- **Question** - вопросы и паки
- **MediaAsset** - медиафайлы и метаданные
- **Player** - игроки и сессии
- **GameSession** - активные игровые сессии

### Cache (Redis)

#### Назначение
- **Session Store** - хранение сессий пользователей
- **Game State** - состояние активных игр
- **Time Sync** - данные синхронизации времени
- **Rate Limiting** - ограничение частоты запросов

### Storage (S3)

#### Назначение
- **Media Files** - исходные медиафайлы
- **HLS Streams** - обработанные HLS потоки
- **Static Assets** - статические файлы
- **Backups** - резервные копии

## Потоки данных

### 1. Создание игры

```
User → Frontend → REST API → Backend → Database
  ↑                                    ↓
  └────────── WebSocket ←──────────────┘
```

### 2. Воспроизведение медиа

```
Admin → Upload → Backend → FFmpeg → HLS → S3
  ↓                                    ↓
  └─── Database ←─── Metadata ←────────┘
  ↓
  └─── WebSocket → Frontend → Media Player
```

### 3. Синхронизация времени

```
Client → WebSocket → Backend → Time Sync → Redis
  ↑                                        ↓
  └────────── Response ←───────────────────┘
```

## Медиа-обработка

### HLS Pipeline

```
Input File → FFmpeg → HLS Segments → S3 Upload → CDN
     ↓           ↓           ↓            ↓
  Validation  Processing  Packaging   Distribution
```

### Поддерживаемые форматы

#### Входные
- **Видео**: MP4, AVI, MOV, MKV, WebM
- **Аудио**: MP3, WAV, AAC, OGG, FLAC
- **Изображения**: JPG, PNG, GIF, WebP

#### Выходные
- **HLS**: .m3u8 плейлисты + .ts сегменты
- **MP4**: для прямого воспроизведения

## Синхронизация времени

### Алгоритм синхронизации

1. **Клиент** отправляет ping с локальным временем
2. **Сервер** отвечает с серверным временем и RTT
3. **Клиент** вычисляет offset: `(serverTime - clientTime) - (RTT / 2)`
4. **Клиент** применяет offset для синхронизации

### Быстрый ресинк

- 3 параллельных ping'а
- Медианное значение для стабильности
- Время выполнения < 200ms
- Точность ≤ 100ms

## Безопасность

### Аутентификация
- JWT токены для API
- Сессионные куки для веб-интерфейса
- WebSocket аутентификация по сессии

### Авторизация
- Роли: Admin, Player, Guest
- RBAC для админ-функций
- Rate limiting для API

### Защита данных
- Шифрование паролей (bcrypt)
- HTTPS для всех соединений
- Валидация входных данных
- CORS настройки

## Масштабирование

### Горизонтальное масштабирование
- Load balancer для фронтенда
- Multiple backend instances
- Database read replicas
- Redis cluster

### Вертикальное масштабирование
- Увеличение ресурсов контейнеров
- Оптимизация запросов к БД
- Кэширование часто используемых данных
- CDN для статических файлов

## Мониторинг

### Метрики приложения
- Response time
- Error rate
- Throughput
- Active connections

### Метрики инфраструктуры
- CPU/Memory usage
- Disk I/O
- Network traffic
- Database performance

### Алерты
- Critical: System down, High error rate
- Warning: High response time, Resource usage
- Info: Deployment completed, New features

## Развертывание

### Окружения
- **Development**: локальная разработка
- **Staging**: тестирование перед продакшеном
- **Production**: рабочая среда

### CI/CD Pipeline
1. Code commit → GitHub
2. Automated tests → CI
3. Build & Deploy → Staging
4. Smoke tests → Staging
5. Manual approval → Production
6. Deploy → Production
7. Monitoring → Production

### Контейнеризация
- Docker для всех сервисов
- Docker Compose для локальной разработки
- Kubernetes для продакшена (планируется)

## Документация

- [API Documentation](../api/)
- [Runbooks](../runbooks/)
- [Deployment Guide](../../DEPLOYMENT-GUIDE.md)
- [Security Implementation](../../SECURITY-IMPLEMENTATION-COMPLETE.md)
