# Настройка Sentry для Erudit Battle

## Обзор

Sentry настроен для мониторинга ошибок и производительности как на фронтенде (Vue.js), так и на бэкенде (Node.js/Express).

## Конфигурация

### Переменные окружения

Создайте файл `.env` в корне проекта со следующими переменными:

```env
# Sentry Configuration
VITE_SENTRY_DSN=https://your-dsn@sentry.io/project-id
VITE_SENTRY_RELEASE=erudit-battle@1.0.0
SENTRY_ORG=your-org
SENTRY_PROJECT=erudit-battle
SENTRY_AUTH_TOKEN=your-auth-token
SENTRY_DSN=https://your-dsn@sentry.io/project-id
SENTRY_RELEASE=erudit-battle@1.0.0
```

### Конфигурация Sentry CLI

Создайте файл `.sentryclirc` в корне проекта:

```ini
[defaults]
url=https://sentry.io/
org=your-org
project=erudit-battle

[auth]
token=your-auth-token
```

## Функциональность

### Фронтенд (Vue.js)

- **Автоматический захват ошибок**: Все необработанные ошибки JavaScript
- **Performance мониторинг**: Отслеживание производительности Vue Router
- **Source Maps**: Автоматическая загрузка source maps для отладки
- **Пользовательский контекст**: Информация о пользователе и сессии
- **Breadcrumbs**: История действий пользователя

### Бэкенд (Node.js/Express)

- **Автоматический захват ошибок**: Все необработанные ошибки сервера
- **HTTP трейсинг**: Мониторинг HTTP запросов
- **Performance мониторинг**: Отслеживание производительности Express
- **Source Maps**: Автоматическая загрузка source maps для отладки
- **Профилирование**: CPU профилирование для оптимизации

## Использование

### Создание релиза

```bash
# Сборка с загрузкой source maps в Sentry
pnpm run build:sentry

# Деплой релиза в production
pnpm run deploy:sentry
```

### Ручное создание релиза

```bash
# Создание релиза
npx @sentry/cli releases new erudit-battle@1.0.0

# Загрузка source maps для фронтенда
npx @sentry/cli releases files erudit-battle@1.0.0 upload-sourcemaps dist --dist frontend

# Загрузка source maps для бэкенда
npx @sentry/cli releases files erudit-battle@1.0.0 upload-sourcemaps server/dist --dist backend

# Финализация релиза
npx @sentry/cli releases finalize erudit-battle@1.0.0

# Деплой в production
npx @sentry/cli releases deploys erudit-battle@1.0.0 new -e production
```

## Тестирование

### Фронтенд

В режиме разработки доступен компонент `TestSentry` с кнопками для тестирования:

- **Тестовая ошибка**: Создает исключение и отправляет в Sentry
- **Тестовое сообщение**: Отправляет информационное сообщение
- **Тестовый breadcrumb**: Добавляет breadcrumb в историю
- **Тестовый контекст**: Устанавливает пользовательский контекст

### Бэкенд

Доступны тестовые эндпоинты:

```bash
# Тест ошибки (GET)
curl http://localhost:8787/api/test-sentry

# Тест сообщения и контекста (POST)
curl -X POST http://localhost:8787/api/test-sentry
```

## Структура файлов

```
├── src/
│   ├── utils/sentry.ts          # Конфигурация Sentry для фронтенда
│   └── components/TestSentry.vue # Тестовый компонент
├── server/src/
│   └── config/sentry.ts         # Конфигурация Sentry для бэкенда
├── scripts/
│   ├── sentry-release.js        # Скрипт создания релиза
│   └── sentry-deploy.js         # Скрипт деплоя
├── .sentryclirc                 # Конфигурация Sentry CLI
└── env.example                  # Пример переменных окружения
```

## Мониторинг

### Дашборд Sentry

После настройки вы сможете видеть:

- **Issues**: Все ошибки с полным стеком вызовов
- **Performance**: Метрики производительности
- **Releases**: История релизов с source maps
- **Users**: Информация о пользователях, столкнувшихся с ошибками
- **Breadcrumbs**: История действий перед ошибкой

### Фильтрация

Настроена фильтрация для исключения незначительных ошибок:

- Сетевые ошибки (кроме 500)
- Ошибки подключения (ECONNRESET, EPIPE, ENOTFOUND)
- Ошибки в режиме разработки

## Безопасность

- DSN токены не должны попадать в публичные репозитории
- Используйте `.env` файлы для хранения чувствительных данных
- Регулярно ротируйте auth токены Sentry

## Troubleshooting

### Проблемы с source maps

1. Убедитесь, что source maps включены в конфигурации сборки
2. Проверьте правильность загрузки source maps в Sentry
3. Убедитесь, что версия релиза совпадает

### Проблемы с аутентификацией

1. Проверьте правильность `SENTRY_AUTH_TOKEN`
2. Убедитесь, что токен имеет права на создание релизов
3. Проверьте настройки организации в `.sentryclirc`

### Проблемы с DSN

1. Убедитесь, что DSN правильный и активный
2. Проверьте, что проект существует в Sentry
3. Убедитесь, что переменные окружения загружаются корректно
