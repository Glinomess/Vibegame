# 🚀 Руководство по оптимизации памяти

## 📊 Текущее состояние

**Обнаруженные проблемы:**
- 12 процессов Node.js (600-800 МБ)
- 20 процессов Chrome (2-3 ГБ)
- Source maps включены в dev режиме
- Sentry плагин работает в dev режиме
- Отсутствует разделение кода на чанки

## 🛠️ Немедленные исправления

### 1. Остановить лишние процессы
```bash
# Остановить все Node.js процессы
taskkill /f /im node.exe

# Закрыть неиспользуемые Chrome вкладки
# Оставить только нужные для разработки
```

### 2. Использовать оптимизированную конфигурацию
```bash
# Переименовать файл конфигурации
mv vite.config.ts vite.config.original.ts
mv vite.config.optimized.ts vite.config.ts

# Перезапустить dev сервер
pnpm dev
```

### 3. Ограничить память для Node.js
```bash
# Добавить в package.json
"scripts": {
  "dev:memory": "node --max-old-space-size=2048 node_modules/.bin/vite",
  "dev:server:memory": "node --max-old-space-size=1024 node_modules/.bin/tsx watch --env-file .env src/index.ts"
}
```

## 🔧 Долгосрочные оптимизации

### 1. Удалить неиспользуемые зависимости

**Проверить и удалить:**
```bash
# Проверить использование
pnpm why @maplibre/maplibre-gl-style-spec
pnpm why posthog-js

# Удалить если не используется
pnpm remove @maplibre/maplibre-gl-style-spec
pnpm remove posthog-js
```

### 2. Оптимизировать Cypress
```bash
# Запускать в headless режиме
npx cypress run --headless

# Ограничить параллельные тесты
npx cypress run --parallel --record --key YOUR_KEY
```

### 3. Настроить мониторинг памяти
```bash
# Установить cli для мониторинга
npm install -g clinic

# Анализ производительности
clinic doctor -- node server/dist/index.js
```

## 📈 Ожидаемые результаты

**После оптимизации:**
- Node.js процессы: ~200-300 МБ (вместо 600-800 МБ)
- Chrome процессы: ~1-1.5 ГБ (вместо 2-3 ГБ)
- Общая экономия: ~1.5-2 ГБ RAM

## 🎯 Мониторинг

### Проверка памяти в реальном времени
```bash
# Windows
tasklist /fi "imagename eq node.exe" /fo table
tasklist /fi "imagename eq chrome.exe" /fo table

# PowerShell
Get-Process | Where-Object {$_.ProcessName -eq "node" -or $_.ProcessName -eq "chrome"} | Sort-Object WorkingSet -Descending
```

### Анализ размера bundle
```bash
# Анализ размера сборки
pnpm build
npx vite-bundle-analyzer dist

# Анализ зависимостей
npx depcheck
```

## ⚡ Дополнительные советы

### 1. Использовать .env файлы
```bash
# .env.development
NODE_ENV=development
VITE_SENTRY_DSN=
VITE_POSTHOG_KEY=

# .env.production  
NODE_ENV=production
VITE_SENTRY_DSN=your_dsn_here
VITE_POSTHOG_KEY=your_key_here
```

### 2. Настроить кеширование
```typescript
// vite.config.ts
server: {
  fs: {
    cachedChecks: false // Отключить кеширование файловой системы
  }
}
```

### 3. Использовать lazy loading
```typescript
// В компонентах
const GeoMap = defineAsyncComponent(() => import('./rounds/GeoMap.vue'))
const Cypress = defineAsyncComponent(() => import('./TestCypress.vue'))
```

## 🚨 Предупреждения

**Не удаляйте:**
- `@sentry/vue` - нужен для production
- `leaflet` - используется в GeoMap
- `socket.io-client` - нужен для WebSocket
- `hls.js` - нужен для медиа

**Будьте осторожны с:**
- Удалением dev зависимостей
- Изменением конфигурации TypeScript
- Модификацией PWA настроек

## 📋 Чек-лист оптимизации

- [ ] Остановить лишние Node.js процессы
- [ ] Закрыть неиспользуемые Chrome вкладки
- [ ] Применить оптимизированную конфигурацию Vite
- [ ] Настроить ограничения памяти для Node.js
- [ ] Удалить неиспользуемые зависимости
- [ ] Настроить мониторинг памяти
- [ ] Проверить размер bundle после изменений
- [ ] Протестировать функциональность после оптимизации

## 🎉 Результат

После применения всех оптимизаций вы должны увидеть:
- Снижение потребления RAM на 40-50%
- Более быстрый запуск dev сервера
- Меньше "зависаний" при разработке
- Более стабильную работу системы


