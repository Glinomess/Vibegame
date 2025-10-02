# Эрудит-баттл (MVP)

Полнофункциональная система для проведения командных квиз-игр с поддержкой медиа-раундов, синхронизации времени и администрирования контента.

## 🎯 Основные возможности

- **Командные квиз-игры** с поддержкой до 4 игроков
- **Медиа-раунды** с HLS потоковым воспроизведением
- **Синхронизация времени** между клиентами (≤100ms точность)
- **Импорт паков вопросов** (JSON/CSV форматы)
- **Админ-панель** для управления контентом
- **Система модерации** и валидации контента
- **Мониторинг и алерты** в реальном времени

## 🏗️ Архитектура

### Frontend
- **Vue 3 + TypeScript** - современный фреймворк
- **Pinia** - управление состоянием
- **Vue Router** - маршрутизация
- **Tailwind CSS** - стилизация
- **Socket.IO** - WebSocket соединения

### Backend
- **Node.js + Express** - серверная часть
- **Socket.IO** - WebSocket сервер
- **Prisma ORM** - работа с базой данных
- **FFmpeg** - обработка медиафайлов
- **Redis** - кэширование и сессии

### База данных
- **PostgreSQL** - основная база данных
- **Redis** - кэш и сессии
- **S3** - хранение медиафайлов

## 📚 Документация

### Runbooks (Операционные процедуры)
- [Импорт паков вопросов](docs/runbooks/pack-import.md)
- [Загрузка медиа и HLS обработка](docs/runbooks/media-upload-hls.md)
- [Починка рассинхрона](docs/runbooks/resync-fix.md)
- [Деплой и rollback](docs/runbooks/deployment-rollback.md)
- [Эскалация инцидентов](docs/runbooks/incident-escalation.md)
- [Мониторинг и алерты](docs/runbooks/monitoring-alerts.md)

### API и архитектура
- [API документация](docs/api/README.md)
- [Архитектура системы](docs/architecture/README.md)

### Деплой и эксплуатация
- [Руководство по развертыванию](DEPLOYMENT-GUIDE.md)
- [План rollback](ROLLBACK-PLAN.md)
- [Безопасность](SECURITY-IMPLEMENTATION-COMPLETE.md)

## 🚀 Быстрый старт

### Предварительные требования
- Node.js 18+ и pnpm
- Docker Desktop
- Git (для Husky hooks)

### Установка и запуск

```bash
# Клонирование репозитория
git clone https://github.com/your-org/erudit-battle.git
cd erudit-battle

# Установка зависимостей
pnpm install

# Запуск preflight проверок
pnpm run preflight

# Запуск в режиме разработки
pnpm dev -- --port 5173
```

### Доступ к системе
- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:3000
- **Admin Panel**: http://localhost:5173/admin

## 🛠️ Разработка

### Основные команды

```bash
# Типизация
pnpm run typecheck          # Проверка типов Vue
pnpm --dir server exec tsc --noEmit  # Проверка типов сервера

# Сборка
pnpm run build              # Сборка фронтенда и сервера

# Тестирование
pnpm run e2e                # E2E тесты (Cypress)
pnpm run test               # Unit тесты (Vitest)

# База данных
pnpm --dir server run prisma:generate  # Генерация Prisma клиента
pnpm --dir server run prisma:migrate   # Миграции БД
pnpm --dir server run prisma:studio    # Prisma Studio

# Деплой
pnpm run deploy:staging     # Деплой в staging
pnpm run deploy:production  # Деплой в production
```

### Структура проекта

```
erudit-battle/
├── src/                    # Frontend (Vue 3)
│   ├── components/         # Vue компоненты
│   ├── pages/             # Страницы приложения
│   ├── stores/            # Pinia stores
│   ├── utils/             # Утилиты и хелперы
│   └── views/             # Основные представления
├── server/                # Backend (Node.js)
│   ├── src/               # Исходный код сервера
│   ├── prisma/            # Схема базы данных
│   └── media/             # Медиафайлы и HLS
├── docs/                  # Документация
│   ├── runbooks/          # Операционные процедуры
│   ├── api/               # API документация
│   └── architecture/      # Архитектурная документация
├── cypress/               # E2E тесты
├── scripts/               # Скрипты автоматизации
└── docker-compose*.yml    # Docker конфигурации
```

## 🔧 Конфигурация

### Переменные окружения

Скопируйте `env.example` в `.env` и настройте:

```bash
# База данных
DATABASE_URL="postgresql://erudit:password@localhost:5432/erudit"

# Redis
REDIS_URL="redis://localhost:6379"

# AWS S3 (для медиафайлов)
AWS_ACCESS_KEY_ID="your-access-key"
AWS_SECRET_ACCESS_KEY="your-secret-key"
AWS_REGION="us-east-1"
S3_BUCKET="erudit-battle-media"

# JWT секрет
JWT_SECRET="your-jwt-secret"

# Другие настройки
NODE_ENV="development"
PORT=3000
```

### Docker окружения

```bash
# Development
docker-compose up -d

# Staging
docker-compose -f docker-compose.staging.yml up -d

# Production
docker-compose -f docker-compose.prod.yml up -d
```

## 📊 Мониторинг

### Health Checks
- **API**: http://localhost:3000/api/health
- **Staging**: http://localhost:3001/api/health

### Логи
```bash
# Логи приложения
docker-compose logs -f app

# Логи базы данных
docker-compose logs -f postgres

# Логи Redis
docker-compose logs -f redis
```

### Метрики
- Response time < 2 секунд
- Error rate < 1%
- CPU usage < 80%
- Memory usage < 85%

## 🧪 Тестирование

### E2E тесты (Cypress)

```bash
# Запуск тестов в браузере
pnpm run cypress:open

# Запуск тестов в headless режиме
pnpm run cypress:run

# Запуск smoke тестов
pnpm run cypress:smoke

# Запуск в Docker
pnpm run cypress:docker
```

### Unit тесты (Vitest)

```bash
# Запуск всех тестов
pnpm run test

# Запуск с покрытием
pnpm run test:coverage

# Запуск в watch режиме
pnpm run test:watch
```

### Troubleshooting Cypress

Если возникают проблемы с Cypress на Windows:

1. **Проверка установки**:
   ```bash
   pnpm run cypress:verify
   ```

2. **Диагностика**:
   ```bash
   pnpm run cypress:diagnose
   ```

3. **Очистка кэша**:
   ```bash
   # Удалить кэш Cypress
   Remove-Item "%LOCALAPPDATA%\Cypress\Cache\15.3.0" -Recurse -Force
   
   # Переустановить
   pnpm add -D cypress@15.3.0
   ```

4. **Docker fallback**:
   ```bash
   pnpm run cypress:docker
   ```

## 🚨 On-Call процедуры

### Контакты для экстренных случаев
- **Горячая линия**: +7-XXX-XXX-XXXX
- **Slack**: #incidents, #alerts, #on-call
- **Email**: incidents@erudit-battle.com

### Эскалация инцидентов
1. **P0 (Критический)**: 15 минут реакции, 1 час восстановления
2. **P1 (Высокий)**: 1 час реакции, 4 часа восстановления
3. **P2 (Средний)**: 4 часа реакции, 1 день восстановления
4. **P3 (Низкий)**: 1 день реакции, 1 неделя восстановления

### Быстрые команды для диагностики
```bash
# Проверка здоровья системы
curl -f http://localhost:3000/api/health

# Проверка логов
docker-compose logs app | tail -50

# Проверка ресурсов
docker stats

# Перезапуск сервисов
docker-compose restart app
```

## 📈 Производительность

### Целевые метрики
- **Response Time**: < 2 секунд
- **Error Rate**: < 1%
- **Uptime**: > 99.9%
- **Sync Accuracy**: ≤ 100ms

### Мониторинг
- **Prometheus + Grafana** для метрик
- **ELK Stack** для логов
- **Custom dashboards** для бизнес-метрик

## 🔒 Безопасность

### Реализованные меры
- JWT аутентификация
- RBAC авторизация
- Rate limiting
- Валидация входных данных
- HTTPS для всех соединений
- Защита от CSRF и XSS

### Аудит безопасности
- Регулярные проверки зависимостей
- Сканирование уязвимостей
- Мониторинг подозрительной активности

## 🤝 Вклад в проект

### Процесс разработки
1. Создать feature branch
2. Внести изменения
3. Написать тесты
4. Запустить проверки: `pnpm run preflight`
5. Создать Pull Request
6. Code review
7. Merge в main

### Стандарты кода
- TypeScript для типизации
- ESLint + Prettier для форматирования
- Conventional Commits для сообщений
- Husky для pre-commit hooks

## 📄 Лицензия

MIT License - см. файл [LICENSE](LICENSE) для подробностей.

## 🙏 Благодарности

- Vue.js команде за отличный фреймворк
- Socket.IO за WebSocket функциональность
- Prisma за современный ORM
- Cypress за инструменты тестирования
