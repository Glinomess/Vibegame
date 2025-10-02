# Руководство по отладке типовых ошибок Erudit Battle

## 1. Ошибки 400 при импорте вопросов

### Проблема
При импорте JSON/CSV файлов с вопросами возвращается ошибка 400 с неясным сообщением.

### Диагностика
**Проверьте поле `errors` в ответе сервера:**

```javascript
// Пример ответа при ошибке валидации
{
  "inserted": 0,
  "errors": [
    {
      "index": 0,
      "msg": "root: must have required property 'type'"
    },
    {
      "index": 1, 
      "msg": "root.payload: must have required property 'question'"
    }
  ],
  "packId": null,
  "packName": null,
  "packCatalogId": null
}
```

### Решение
1. **Исправьте JSON схему** согласно ошибкам в поле `errors`
2. **Проверьте обязательные поля:**
   - `type` - тип вопроса (TEXT, IMAGE, AUDIO, VIDEO, SCENE)
   - `payload` - данные вопроса
   - `locale` - язык (ru, en, etc.)
   - `category` - категория

3. **Пример правильной структуры:**
```json
{
  "questions": [
    {
      "type": "TEXT",
      "locale": "ru",
      "category": "general",
      "difficulty": 1,
      "payload": {
        "question": "Столица России?",
        "answer": "Москва"
      },
      "tags": ["география", "столицы"]
    }
  ]
}
```

### Код обработки ошибок
```typescript
// server/src/routes/admin.ts:44-172
router.post('/questions/import', strictRateLimit, async (req, res) => {
  try {
    const { questions: questionsData, packId, packName, packData } = req.body;
    
    if (!Array.isArray(questionsData)) {
      return res.status(400).json({ error: 'Questions must be an array' });
    }

    const valid: Question[] = [];
    const errors: Array<{ index: number; msg: string }> = [];

    questionsData.forEach((item, index) => {
      const isValid = validateQuestion(item);
      if (isValid) {
        // ... обработка валидного вопроса
      } else {
        const errorMessages = validateQuestion.errors?.map(err => 
          `${err.instancePath || 'root'}: ${err.message}`
        ).join(', ') || 'Validation failed';
        errors.push({ index, msg: errorMessages });
      }
    });

    res.json({ 
      inserted: valid.length, 
      errors,  // ← Поле с детальными ошибками
      packId: packId || null,
      packName: packName || null,
      packCatalogId
    });
  } catch (error) {
    console.error('Import error:', error);
    res.status(500).json({ error: 'Import failed' });
  }
});
```

---

## 2. Медиа не воспроизводится

### Проблема
Аудио/видео файлы не играют или показывают ошибку загрузки.

### Диагностика
**Проверьте соответствие `clipId` и `MediaAsset.id`:**

```typescript
// src/stores/media.ts:68-78
async handlePlay(payload: { clipId: string; serverTime: number; startMs: number; durationMs: number; signedUrl: string }) {
  const asset = this.assets[payload.clipId]; // ← Проверьте, что clipId существует в assets
  
  if (asset) {
    const updatedAsset = { ...asset, src: payload.signedUrl }; // ← URL должен быть подписанным
    this.assets = { ...this.assets, [payload.clipId]: updatedAsset };
    this.current = updatedAsset;
  } else {
    this.current = null; // ← Если asset не найден, медиа не будет играть
  }
}
```

### Решение
1. **Убедитесь, что `clipId` соответствует `MediaAsset.id`**
2. **Проверьте, что URL подписан и не истек:**
   - Подписанные URL имеют TTL 120 секунд
   - Проверьте поле `signedUrl` в payload
   - Убедитесь, что `expiresIn` не истек

3. **Проверьте prefetch:**
```typescript
// Убедитесь, что медиа было предзагружено
socket.on('media:prefetch', (payload) => {
  // payload.assets должен содержать MediaAsset с нужным id
  mediaStore.handlePrefetch(payload);
});
```

### Код генерации подписанных URL
```typescript
// server/src/index.ts:1597-1647
socket.on('media:play', async (payload) => {
  if (!socket.data.roomId) return;
  
  if (payload?.url) {
    try {
      const { mediaService } = await import('./media/index.js');
      const key = mediaService.extractS3Key(payload.url);
      const signedUrl = await mediaService.getMediaPlaySignedUrl(key);
      
      // Отправляем обновленный payload с подписанным URL
      io.to(socket.data.roomId).emit('media:play', {
        ...payload,
        url: signedUrl,
        signedUrl: true,
        expiresIn: 120, // 2 минуты
      });
    } catch (error) {
      console.error('Error generating signed URL for media:play:', error);
      // Отправляем оригинальный payload в случае ошибки
      io.to(socket.data.roomId).emit('media:play', payload);
    }
  }
});
```

---

## 3. Разные языки в комнате

### Проблема
В одной комнате появляются вопросы на разных языках.

### Диагностика
**Проверьте фильтрацию по `locale` при выборе вопросов:**

```typescript
// server/src/index.ts:1181-1286
app.get('/api/questions', async (req: Request, res: Response, next: NextFunction) => {
  const filters = questionQuerySchema.parse(req.query);
  
  const questions = await prisma.question.findMany({
    where: {
      ...(filters.type ? { type: filters.type } : {}),
      ...(filters.locale ? { locale: filters.locale } : {}), // ← Фильтрация по locale
      ...(filters.category ? { category: { equals: filters.category, mode: 'insensitive' } } : {}),
    },
    orderBy: { createdAt: 'desc' },
  });
});
```

### Решение
1. **Форсируйте фильтрацию по `locale` при выборе вопросов:**
```typescript
// src/stores/questions.ts:42-58
async fetchByType(type: string, locale?: string, packId?: string) {
  this.loading = true;
  this.error = null;
  try {
    const params = new URLSearchParams();
    params.set('type', type);
    if (locale) params.set('locale', locale); // ← Обязательно передавайте locale
    if (packId) params.set('packId', packId);
    const data = await apiFetch<QuestionRecord[]>(`/api/questions?${params.toString()}`);
    this.setQuestions(type, data);
  } catch (error: any) {
    this.error = error?.body?.error ?? error?.message ?? 'Не удалось загрузить вопросы';
    throw error;
  } finally {
    this.loading = false;
  }
}
```

2. **Убедитесь, что `locale` передается из комнаты:**
```typescript
// При создании комнаты или выборе вопросов
const roomLocale = roomStore.room?.locale || 'ru';
await questionStore.fetchByType('TEXT', roomLocale, packId);
```

---

## 4. Сильный рассинхрон медиа

### Проблема
Медиа воспроизводится с заметной задержкой между клиентами.

### Диагностика
**Проверьте быстрый ресинк перед `media:play`:**

```typescript
// src/stores/media.ts:84-104
async handlePlay(payload: { clipId: string; serverTime: number; startMs: number; durationMs: number; signedUrl: string }) {
  // Check if we need to resync before playing
  let resyncDuration = 0;
  if (shouldResyncBeforeMedia()) {
    console.log('Time drift detected, performing fast resync before media play...');
    
    // Track media desync event
    const roomStore = useRoomStore();
    if (roomStore.room && asset) {
      const driftMs = Math.abs(getServerTime() - payload.serverTime);
      trackMediaDesync({
        room_id: roomStore.room.id,
        room_code: roomStore.room.code,
        clip_id: payload.clipId,
        media_type: asset.kind,
        drift_ms: driftMs,
        sync_latency_ms: Date.now() - payload.serverTime,
      });
    }
    
    resyncDuration = await performFastResync(); // ← 3 пинга для быстрого ресинка
  }
}
```

### Решение
1. **Система автоматически выполняет быстрый ресинк (3 пинга) перед воспроизведением:**
```typescript
// src/utils/ws.ts:319-372
export async function performFastResync(): Promise<number> {
  if (!socket || fastResyncInProgress) return 0;
  
  fastResyncInProgress = true;
  const startTime = Date.now();
  console.log('Starting fast resync (3 quick pings)...');
  
  const pingPromises: Promise<number>[] = [];
  
  // Send all 3 pings almost simultaneously for maximum speed
  for (let i = 0; i < 3; i++) {
    const promise = new Promise<number>((resolve) => {
      const clientTime = Date.now();
      socket!.emit('time:ping', { clientTime }, (response: { serverTime: number; rtt: number }) => {
        const rtt = Date.now() - clientTime;
        const offset = (response.serverTime - clientTime) - (rtt / 2);
        resolve(offset);
      });
    });
    pingPromises.push(promise);
    
    // Minimal delay between pings (10ms) to avoid overwhelming the server
    if (i < 2) {
      await new Promise(resolve => setTimeout(resolve, 10));
    }
  }
  
  try {
    const offsets = await Promise.all(pingPromises);
    
    // Calculate median offset for better accuracy
    const sortedOffsets = [...offsets].sort((a, b) => a - b);
    const medianOffset = sortedOffsets.length % 2 === 0 
      ? (sortedOffsets[sortedOffsets.length / 2 - 1] + sortedOffsets[sortedOffsets.length / 2]) / 2
      : sortedOffsets[Math.floor(sortedOffsets.length / 2)];
    
    // Update time sync with the median offset
    addSyncSample(medianOffset);
    
    const duration = Date.now() - startTime;
    console.log(`Fast resync completed in ${duration}ms. New offset: ${serverSkewMs.value}ms`);
    
    return duration;
  } catch (error) {
    console.warn('Fast resync failed:', error);
    return 0;
  } finally {
    fastResyncInProgress = false;
  }
}
```

2. **Старт по `serverTime + offset`:**
```typescript
// src/stores/media.ts:106-152
// Calculate synchronized play time using serverTime + offset
if (asset) {
  const currentServerTime = getServerTime();
  const delay = Math.max(0, payload.serverTime - currentServerTime);
  
  this.scheduledPlayTime = payload.serverTime;
  this.isSynchronized = true;
  
  console.log(`Scheduling media play in ${delay}ms (target: ${payload.serverTime}, current: ${currentServerTime}, offset: ${getServerTime() - Date.now()}ms)`);
  
  // Schedule the actual play with precise timing
  setTimeout(() => {
    this.playing = true;
    const actualPlayTime = getServerTime();
    const syncAccuracy = Math.abs(actualPlayTime - payload.serverTime);
    console.log(`Media play triggered at ${actualPlayTime}ms (target: ${payload.serverTime}ms, accuracy: ${syncAccuracy}ms)`);
  }, delay);
}
```

### Мониторинг синхронизации
```typescript
// Проверьте качество синхронизации
export function getSyncQuality(): 'poor' | 'good' | 'excellent' {
  const drift = getTimeDrift();
  if (drift < 30) return 'excellent';
  if (drift < 60) return 'good';
  return 'poor';
}

// Проверьте стабильность синхронизации
export function isTimeSyncStable(): boolean {
  if (syncSamples.length < 3) return false;
  
  const recent = syncSamples.slice(-3);
  const variance = calculateOffsetVariance(recent);
  
  return variance < 100; // Less than 100ms variance
}
```

---

## Дополнительные инструменты отладки

### 1. Логи синхронизации
```javascript
// В консоли браузера
console.log('Server time:', getServerTime());
console.log('Time drift:', getTimeDrift());
console.log('Sync quality:', getSyncQuality());
console.log('Sync stable:', isTimeSyncStable());
```

### 2. Аналитика медиа
```javascript
// События отслеживаются автоматически:
// - trackMediaPlay - при воспроизведении
// - trackMediaDesync - при рассинхроне
// - trackMediaSync - при синхронизации
```

### 3. Тестирование синхронизации
```bash
# Запустите тест синхронизации
node scripts/test-server-sync.js
```

---

## Быстрые команды для отладки

```bash
# Проверка импорта с детальными ошибками
curl -X POST http://localhost:3000/api/admin/questions/import \
  -H "Content-Type: application/json" \
  -d @questions.json | jq '.errors'

# Проверка медиа ассетов
curl http://localhost:3000/api/admin/media/ASSET_ID

# Проверка вопросов с фильтрацией
curl "http://localhost:3000/api/questions?type=TEXT&locale=ru&category=general"
```

---

## ✅ Улучшения в коде (2024)

### 1. Улучшенная диагностика медиа ошибок
- **Добавлены детальные логи** в `src/stores/media.ts` для отладки `clipId` vs `MediaAsset.id`
- **Проверка подписанных URL** - предупреждения о неподписанных URL
- **Улучшенная обработка ошибок** в `AudioPlayer.vue` и `VideoPlayer.vue`
- **Безопасность** - неиспользование оригинальных URL при ошибке получения подписанных

### 2. Принудительная фильтрация по locale
- **Исправлен хардкод** `'ru'` в `HostDashboard.vue` - теперь используется `roomStore.room?.locale`
- **Добавлены предупреждения** в `questionStore.fetchByType()` при отсутствии locale
- **Детальное логирование** загрузки вопросов с указанием locale
- **Автоматическая фильтрация** по locale комнаты во всех операциях с вопросами

### 3. Улучшенная диагностика синхронизации
- **Детальные логи** быстрого ресинка с указанием времени выполнения
- **Диагностика точности** синхронизации с предупреждениями:
  - `≤50ms` - отличная синхронизация ✅
  - `51-100ms` - умеренная синхронизация ⚠️
  - `>100ms` - плохая синхронизация ⚠️
- **Расширенная аналитика** с отслеживанием всех параметров синхронизации

### 4. Консольные команды для отладки
```javascript
// Проверка состояния синхронизации
console.log('Server time:', getServerTime());
console.log('Time drift:', getTimeDrift());
console.log('Sync quality:', getSyncQuality());
console.log('Sync stable:', isTimeSyncStable());

// Проверка медиа ассетов
console.log('Current media:', mediaStore.current);
console.log('Available assets:', Object.keys(mediaStore.assets));

// Проверка вопросов
console.log('Questions by type:', questionStore.byType);
console.log('Room locale:', roomStore.room?.locale);
```
