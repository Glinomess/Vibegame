# TODO: Эрудит-баттл - План разработки

## Этап 1. Комнаты, роли, синхронизация времени

### 1.1 Комнаты и роли
- [ ] **Backend REST API**
  - [ ] POST /api/rooms → { id, code, locale }
  - [ ] POST /api/rooms/{id}/join → { membershipId, role: 'host'|'player' }
  - [ ] GET /api/rooms/{id} → текущее состояние
- [ ] **Redis состояние**
  - [ ] room:{id} (status, members, teams)
- [ ] **Frontend страницы**
  - [ ] /create → создаёт комнату и редиректит хоста в /room/:code/host
  - [ ] /room/:code/join → ввод никнейма → роль player (или viewer)
- [ ] **Store room.ts**
  - [ ] { id, code, status, teams, me }
  - [ ] методы setRoom(), setMe()

### 1.2 WebSocket: базовые события
- [ ] **Сервер (Socket.IO)**
  - [ ] room:state → снапшот состояния
  - [ ] room:participants → список участников
  - [ ] room:join (client→server) → добавить участника
- [ ] **Клиент (utils/ws.ts)**
  - [ ] Инициализация сокета, авто-reconnect, heartbeat
  - [ ] Хелперы: on(event, cb), emit(event, payload)

### 1.3 Синхронизация времени
- [ ] **Клиент**
  - [ ] 10 пингов на коннекте → offset = median((t_server - t_client) - rtt/2)
  - [ ] Функция serverNow() возвращает «серверное» время
- [ ] **Сервер**
  - [ ] Эндпоинт/ивент time:ping отвечает serverTime
  - [ ] «Быстрый ресинк» (3 пинга) при |дрейфа|>60 мс

## Этап 2. Раунды v1: Blitz, Fact/Myth, Timeline

### 2.1 Схемы и импорт контента
- [ ] **JSON Schema (AJV)**
  - [ ] QuestionBase + payload нужных типов
- [ ] **Admin**
  - [ ] /admin — загрузка JSON, валидация, предпросмотр
  - [ ] GET /api/questions?type=&locale=

### 2.2 Компоненты раундов
- [ ] **Общий контракт**
  - [ ] defineProps<{ roundId: string; payload: any }>()
  - [ ] defineEmits<{ (e:'answerSubmit', payload:any): void }>()
- [ ] **Blitz.vue**
  - [ ] UI: вопрос + поле ответа; таймер
  - [ ] Скоринг: 10 + линейный бонус за скорость (до +5)
- [ ] **FactMyth.vue**
  - [ ] UI: «Факт/Миф», (опция) поле объяснения
  - [ ] Скоринг: +10 за верный выбор, +5 за объяснение
- [ ] **Timeline.vue**
  - [ ] UI: drag-&-drop карточек в порядок
  - [ ] Скоринг: +5 за правильные позиции, +10 за полностью верный порядок

### 2.3 Серверная оркестрация раунда
- [ ] **Ивенты**
  - [ ] round:start (host→server) → рассылаем round:start {roundId, type, payload, remainingMs} всем
  - [ ] round:tick (server→clients, 1 раз/с) — авторитетный таймер
  - [ ] answer:submit (player→server) → валидация; запись; расчёт очков
  - [ ] round:result (server→clients) → результаты, обновление табло
- [ ] **Логи**
  - [ ] Сохранять события в БД (простые таблицы Answer, ScoreEvent)

## Этап 3. Раунды v2 + i18n + Geo

### 3.1 Раунды
- [ ] **OddOneOut.vue**
  - [ ] Выбрать «лишнее», опция «объяснение»
  - [ ] Скоринг: +10 + +5
- [ ] **CommonLink.vue**
  - [ ] Ввести «связь»; подсказка = -5
- [ ] **GeoMap.vue**
  - [ ] Leaflet/Maplibre, точка на карте
  - [ ] Скоринг по порогам дистанции (5/25/100/300/1000 км)
- [ ] **Final.vue**
  - [ ] Ставка 10–50% текущего счёта, ±ставка

### 3.2 Полная i18n
- [ ] **Локализация**
  - [ ] Вынести все строки в src/i18n/{ru,en}.json
  - [ ] Добавить LanguageSwitch
- [ ] **Пакеты вопросов**
  - [ ] С locale и fallback; фильтрация по языку комнаты

## Этап 4. Медиа-раунды: Melody и Scene

### 4.1 Хранилище и ссылки
- [ ] **S3-совместимое**
  - [ ] MinIO локально + временные (signed) ссылки (TTL 60–180с)
- [ ] **FFmpeg-обрезка**
  - [ ] POST /api/admin/media/upload → генерить HLS (2с сегменты)

### 4.2 Клиентские плееры
- [ ] **shared/AudioPlayer.vue + VideoPlayer.vue**
  - [ ] Hls.isSupported() → HLS.js, иначе нативно
  - [ ] controls скрыты; seek заблокирован; contextmenu off
  - [ ] сброс src при unmount
- [ ] **Prefetch**
  - [ ] media:prefetch { assets: MediaAsset[] } → кэшировать
- [ ] **Синхронный старт**
  - [ ] media:play { clipId, serverTime, startMs, durationMs } → локальный play() по serverTime+offset
  - [ ] media:stop → жёсткий pause(), очистка буфера

## Сквозные задачи

### A) Скоринг и утилиты
- [ ] **utils/scoring.ts**
  - [ ] Все формулы (Blitz, Geo, Media, Final и т.д.)
- [ ] **utils/time.ts**
  - [ ] median, serverOffset, «быстрый ресинк»

### B) Тесты
- [ ] **Unit (Vitest)**
  - [ ] Скоринг, таймеры, валидация ответов
- [ ] **E2E (Cypress)**
  - [ ] Создать комнату → подключить 2 игрока → Blitz → результат
  - [ ] Melody: префетч → play → обе вкладки слышат синхронно → результат
- [ ] **Нагрузочные**
  - [ ] Artillery/k6: 10 комнат × 10–20 клиентов, round:tick ≤200мс

### C) Безопасность/обвязка
- [ ] **Rate-limit** на WS и REST
- [ ] **Фильтр ников**, анти-спам ответов
- [ ] **Signed CDN URLs**, CORS, noindex для ассетов
- [ ] **Sentry + PostHog/GA4** (минимальные события)

### D) CI/CD
- [ ] **GitHub Actions**
  - [ ] линт + типы + unit + cypress (web, docker-smoke)
  - [ ] build & preview artifact
- [ ] **Деплой**
  - [ ] Railway/Fly/Render + Cloudflare встать перед фронтом и CDN

## Конкретные «тикеты» для коллеги

1. **Room API + WS: join/state**
   - Реализовать эндпоинты, Redis-состояние
   - Ивенты room:join, room:state, room:participants
   - Обновить room.ts
   - DoD: 2 вкладки видят друг друга в лобби

2. **Time sync**
   - time:ping, клиентский offset, «быстрый ресинк»
   - DoD: дрейф ≤200мс по логу

3. **Раунды Blitz/FactMyth/Timeline**
   - Компоненты + серверная оркестрация + скоринг
   - DoD: сыграть набор из этих 3 без падений, очки корректны

4. **Импорт паков (admin)**
   - Загрузка JSON, AJV-валидация, предпросмотр, запись в БД/память
   - DoD: загруженный пак виден на фронте

5. **Scoreboard + журнал**
   - Отрисовка очков по командам, лог событий матча
   - DoD: очки совпадают с расчётом из событий

6. **OddOneOut/CommonLink/GeoMap/Final**
   - Компоненты + скоринг; Geo — Leaflet
   - DoD: happy-path для каждого раунда

7. **Медиа-инфра**
   - S3/MinIO + signed URLs + FFmpeg HLS
   - DoD: админ заливает клип → в базе asset + HLS-плейлист доступен

8. **Плееры + media: события**
   - Prefetch → Play/Stop, блок seek
   - DoD: синхронный старт на 2 клиентах, без скачивания

9. **E2E сценарий «матч»**
   - Создание комнаты → 2 игрока → Blitz + Melody + Scene → результаты
   - DoD: CI гоняет тесты «зелёно»

10. **i18n полный**
    - Все строки через ключи; переключатель языка
    - DoD: RU/EN полностью
