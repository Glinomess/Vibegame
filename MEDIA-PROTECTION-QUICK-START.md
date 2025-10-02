# Media Protection - Quick Start Guide

## 🚀 Быстрый старт

### Запуск тестов
```bash
# Автоматические тесты (5 тестов, ~2 минуты с TTL тестом)
node test-media-protection.js

# Быстрые тесты (без TTL теста, ~5 секунд)
SERVER_URL=http://localhost:8787 node test-media-protection.js
```

### Использование в коде

#### Клиент: Воспроизведение медиа
```vue
<template>
  <!-- Аудио -->
  <AudioPlayer :src="audioUrl" :playing="isPlaying" />
  
  <!-- Видео -->
  <VideoPlayer :src="videoUrl" :playing="isPlaying" :poster="posterUrl" />
</template>

<script setup>
import AudioPlayer from '@/components/shared/AudioPlayer.vue';
import VideoPlayer from '@/components/shared/VideoPlayer.vue';

// Компоненты автоматически:
// ✅ Выполняют fast resync (3 пинга, ≤100мс дрейф)
// ✅ Получают signed URL
// ✅ Блокируют перемотку
// ✅ Очищают src при unmount
</script>
```

#### Сервер: Генерация signed URL
```typescript
import { mediaUrlsService } from './services/mediaUrls.js';

// Генерация signed URL для воспроизведения
const signedUrl = await mediaUrlsService.generatePlaySignedUrl(
  'audio/song.mp3', // S3 key
  120 // TTL в секундах (опционально, по умолчанию 120)
);

// Генерация истекшего URL для остановки
const expiredUrl = await mediaUrlsService.generateStopSignedUrl('audio/song.mp3');
```

#### REST API
```bash
# Получить signed URL
curl -X POST http://localhost:8787/api/media/play \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://media.erudit-battle.com/audio/song.mp3",
    "ttl": 120
  }'

# Ответ:
# {
#   "success": true,
#   "signedUrl": "https://...?X-Amz-Signature=...",
#   "expiresIn": 120,
#   "expiresAt": 1738275600000
# }

# Валидация URL
curl -X POST http://localhost:8787/api/media/validate \
  -H "Content-Type: application/json" \
  -d '{"url": "https://...signed-url..."}'

# Синхронизация времени
curl -X POST http://localhost:8787/api/time-sync \
  -H "Content-Type: application/json" \
  -d '{"clientTime": 1738275600000}'
```

## ✅ Критерии приемки (DoD)

### 1. Старые URL недействительны (TTL 60-180с)
**Проверка:**
```bash
# Запустить test-media-protection.js
node test-media-protection.js
# Тест "TTL Expiration" займет 61 секунду
```
**Ожидается:**
- URL работает сразу после генерации ✅
- После истечения TTL (60s): 403 Forbidden ❌

---

### 2. Новый play → новый URL
**Проверка:**
```javascript
const url1 = await fetch('/api/media/play', {
  method: 'POST',
  headers: {'Content-Type': 'application/json'},
  body: JSON.stringify({url: 'https://media.example.com/test.mp3'})
}).then(r => r.json());

const url2 = await fetch('/api/media/play', {
  method: 'POST',
  headers: {'Content-Type': 'application/json'},
  body: JSON.stringify({url: 'https://media.example.com/test.mp3'})
}).then(r => r.json());

console.log('Unique URLs:', url1.signedUrl !== url2.signedUrl); // true
```
**Ожидается:** Каждый запрос возвращает уникальный URL ✅

---

### 3. Перемотка блокируется
**Проверка:**
1. Откройте страницу с AudioPlayer/VideoPlayer
2. Начните воспроизведение
3. Попробуйте:
   - Нажать стрелки ←/→ ❌
   - Нажать Space ❌
   - Нажать Home/End ❌
   - Нажать J/K/L ❌
   - Прокрутить колесом мыши ❌
   - Сделать свайп на мобильном ❌
   - Нажать правую кнопку мыши ❌
   - Перетащить progress bar ❌

**В консоли браузера:**
```javascript
const audio = document.querySelector('audio');
const before = audio.currentTime;
audio.currentTime = 30; // Попытка перемотать
setTimeout(() => {
  console.log('Seek blocked:', Math.abs(audio.currentTime - before) < 0.2);
  // Expected: true
}, 100);
```
**Ожидается:** Все попытки перемотки заблокированы ✅

---

### 4. Старт 2 клиентов синхронен (≤100 мс)
**Проверка:**
1. Откройте 2 вкладки браузера с одной комнатой
2. Запустите воспроизведение медиа
3. **Проверка в логах:**
```
Starting fast resync before media:play...
Fast resync completed. Drift: 45ms, Stable: true
```
4. **Проверка на слух:**
   - Включите звук на обеих вкладках
   - Слушайте одновременно
   - Не должно быть эха или задержки

**В консоли браузера (на обоих клиентах):**
```javascript
import { fastResyncBeforeMediaPlay, getTimeDrift, isTimeSyncStable } from '@/utils/time';

await fastResyncBeforeMediaPlay();
console.log({
  drift: getTimeDrift(),      // Expected: ≤100ms
  stable: isTimeSyncStable()  // Expected: true
});
```
**Ожидается:**
- Дрейф ≤100мс на обоих клиентах ✅
- Синхронизация стабильна ✅
- Нет слышимой задержки ✅

---

## 🔍 Отладка

### Проверка signed URL
```javascript
// В консоли браузера
const url = 'https://...signed-url...';
console.log('Is signed:', url.includes('X-Amz-Signature')); // true
console.log('Has expiration:', url.includes('X-Amz-Expires')); // true
```

### Проверка time sync
```javascript
import { getTimeDrift, isTimeSyncStable, getSyncQuality } from '@/utils/time';

console.log({
  drift: getTimeDrift(),           // Текущий дрейф в мс
  stable: isTimeSyncStable(),      // true/false
  quality: getSyncQuality()        // 'poor'|'good'|'excellent'
});
```

### Проверка preventSeek
```javascript
const audio = document.querySelector('audio');
// Если preventSeek активен, видно в стилях:
console.log(audio.style.userSelect);     // 'none'
console.log(audio.oncontextmenu);        // function returning false
```

### Логи сервера
```bash
# Включить отладку
DEBUG=media:* node server/dist/src/index.js

# Проверить WebSocket события
tail -f server.log | grep "media:play\|media:stop"
```

## 📊 Метрики

### Нормальные значения
- **Fast resync**: 100-500ms
- **Time drift**: 10-100ms
- **Signed URL gen**: 10-50ms
- **API response**: < 200ms
- **Sync variance**: < 100ms

### Проблемные значения
- **Drift > 100ms**: Нужна ресинхронизация
- **Fast resync > 1s**: Проблемы с сетью
- **Variance > 200ms**: Нестабильное соединение

## 🛠️ Конфигурация

### Изменить TTL (сервер)
```typescript
// server/src/config/s3.ts
export const signedUrlConfig = {
  mediaPlayExpiration: 120,  // Измените на нужное значение (60-180)
  mediaStopExpiration: 0,
  minExpiration: 60,
  maxExpiration: 180,
};
```

### Изменить порог дрейфа (клиент)
```typescript
// src/utils/time.ts
export function needsResync(): boolean {
  // ...
  return Math.abs(avgOffset) > 60; // Измените порог
}

export function isTimeSyncStable(): boolean {
  // ...
  return variance < 100; // Измените порог вариации
}
```

## 📚 Документация

- **Полная DoD**: `MEDIA-PROTECTION-DOD.md`
- **Архитектура**: `MEDIA-PROTECTION-SUMMARY.md`
- **Тесты**: `test-media-protection.js`
- **Этот файл**: `MEDIA-PROTECTION-QUICK-START.md`

## ❓ FAQ

**Q: URL не работает после генерации**  
A: Проверьте AWS credentials и CORS настройки S3 bucket

**Q: Клиенты не синхронизируются**  
A: Проверьте `/api/time-sync` endpoint и сетевую задержку

**Q: Перемотка не блокируется**  
A: Убедитесь что `preventSeek()` вызывается и cleanup выполняется

**Q: Тесты падают**  
A: Убедитесь что сервер запущен на `localhost:8787` и AWS настроен

---

**Дата:** 30 января 2025  
**Версия:** 1.0.0

