# Руководство по доступности (A11y) для новых экранов

## Обзор

Это руководство описывает особенности доступности для новых экранов и компонентов приложения Erudit Battle.

## 🎯 Ключевые принципы

### 1. Семантическая разметка

Все компоненты используют семантические HTML5 теги для лучшей структуры:

```vue
<template>
  <main role="main" aria-labelledby="main-title">
    <header>
      <h1 id="main-title">{{ t('title') }}</h1>
    </header>
    
    <section aria-labelledby="section-title">
      <h2 id="section-title">{{ t('section') }}</h2>
      <!-- Контент -->
    </section>
    
    <aside>
      <!-- Дополнительный контент -->
    </aside>
  </main>
</template>
```

### 2. ARIA атрибуты

#### Landmark roles
- `role="main"` - основной контент
- `role="region"` - независимая область
- `role="complementary"` - дополнительный контент

#### Live regions
- `aria-live="polite"` - для некритичных обновлений
- `aria-live="assertive"` - для важных уведомлений
- `aria-atomic="true"` - объявлять весь регион

#### Labels и descriptions
- `aria-label` - текстовая метка для элемента
- `aria-labelledby` - связь с другим элементом-меткой
- `aria-describedby` - дополнительное описание

### 3. Клавиатурная навигация

Все интерактивные элементы доступны с клавиатуры:

```vue
<button
  @click="handleAction"
  @keydown.enter="handleAction"
  @keydown.space="handleAction"
  class="focus:ring-2 focus:ring-blue-500"
>
  {{ t('action') }}
</button>
```

### 4. Визуальные индикаторы фокуса

Все элементы имеют видимый индикатор фокуса:

```css
.focus-visible {
  outline: 2px solid #3b82f6;
  outline-offset: 2px;
}

/* Tailwind */
.focus:ring-2 {
  --tw-ring-offset-shadow: 0 0 0 2px var(--tw-ring-offset-color);
  --tw-ring-shadow: 0 0 0 4px var(--tw-ring-color);
}
```

## 🔧 Компоненты

### HostDashboard

**Особенности A11y:**

1. **Структура заголовков:**
   ```vue
   <h1 id="dashboard-title">{{ t('host.dashboard.title') }}</h1>
   <h2 id="round-management-title">{{ t('host.dashboard.roundManagement') }}</h2>
   <h3 id="current-round-title">{{ t('host.dashboard.currentRound') }}</h3>
   ```

2. **Формы:**
   ```vue
   <label for="pack-select">{{ t('host.dashboard.selectPack') }}</label>
   <select id="pack-select" v-model="selectedPackId">
     <option value="">{{ t('host.dashboard.selectPackPlaceholder') }}</option>
   </select>
   ```

3. **Динамический контент:**
   ```vue
   <div aria-live="polite">
     {{ t('host.dashboard.playersCount') }}: {{ playerCount }}
   </div>
   ```

4. **Ошибки:**
   ```vue
   <div role="alert" aria-live="assertive">
     <h3>{{ t('host.dashboard.error') }}</h3>
     <p>{{ error }}</p>
   </div>
   ```

**Клавиатурная навигация:**
- Tab - переход между элементами
- Enter/Space - активация кнопок
- Arrow keys - навигация в select

### RoundTimer

**Особенности A11y:**

1. **Прогресс-бар:**
   ```vue
   <div 
     role="progressbar" 
     :aria-valuenow="Math.floor(progress * 100)" 
     aria-valuemin="0" 
     aria-valuemax="100"
     :aria-label="`Round progress: ${Math.floor(progress * 100)}%`"
   >
     <div :style="{ width: `${progress * 100}%` }" aria-hidden="true"></div>
   </div>
   ```

2. **Статус синхронизации:**
   ```vue
   <div role="status" aria-live="polite">
     <span>{{ syncStatus === 'synced' ? t('host.roundTimer.synced') : t('host.roundTimer.syncing') }}</span>
   </div>
   ```

**Объявления скринридера:**
- Обновления времени каждую секунду (polite)
- Изменение прогресса (polite)
- Статус синхронизации (polite)

### ConnectionStatus

**Особенности A11y:**

1. **Статус подключения:**
   ```vue
   <div 
     role="status" 
     aria-live="polite" 
     :aria-label="`Connection status: ${statusText}${details ? ', ' + details : ''}`"
   >
     <div aria-hidden="true" class="status-indicator"></div>
     <span>{{ statusText }}</span>
   </div>
   ```

**Цветовое кодирование:**
- 🟢 Зеленый - подключено
- 🟡 Желтый - подключение
- 🔴 Красный - отключено

**Важно:** Не полагаться только на цвет, используется также текст и иконки.

### ReconnectingBanner

**Особенности A11y:**

1. **Критическое оповещение:**
   ```vue
   <div 
     role="alert" 
     aria-live="assertive" 
     aria-atomic="true"
   >
     <p>{{ t('reconnecting.title') }}</p>
     <p>{{ t('reconnecting.attempt') }} {{ reconnectAttempts }}/{{ maxReconnectAttempts }}</p>
     <button :aria-label="t('reconnecting.retry')">
       {{ t('reconnecting.retry') }}
     </button>
   </div>
   ```

**Поведение:**
- Появляется поверх всего контента (z-index: 50)
- Объявляется немедленно скринридером (assertive)
- Анимация не мешает чтению (prefers-reduced-motion)

### RoundController

**Особенности A11y:**

1. **Группа кнопок:**
   ```vue
   <div role="group" aria-label="Round controls">
     <button 
       @click="$emit('start')"
       :aria-label="t('host.roundController.start')"
       class="focus:ring-2"
     >
       {{ t('host.roundController.start') }}
     </button>
   </div>
   ```

**Клавиатурная навигация:**
- Tab - переход между кнопками
- Shift+Tab - переход назад
- Enter/Space - активация

## 🎨 CSS классы для A11y

### .sr-only (Screen Reader Only)

Визуально скрывает контент, оставляя его доступным для скринридеров:

```css
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border-width: 0;
}
```

**Использование:**
```vue
<span class="sr-only">{{ t('accessibility.loading') }}</span>
<div class="spinner" aria-hidden="true"></div>
```

### Focus styles

```css
/* Базовый фокус */
.focus:ring-2 {
  @apply focus:ring-2 focus:ring-blue-500 focus:ring-offset-2;
}

/* Видимый только при фокусе с клавиатуры */
.focus-visible:ring-2 {
  @apply focus-visible:ring-2 focus-visible:ring-blue-500;
}
```

## 📱 Адаптивность и A11y

### Размеры touch targets

Минимальный размер кликабельной области: 44×44px (WCAG 2.1 AAA)

```vue
<button class="min-w-11 min-h-11 px-4 py-2">
  {{ t('action') }}
</button>
```

### Контрастность

Минимальный контраст для текста: 4.5:1 (WCAG 2.1 AA)

```css
/* Хороший контраст */
.text-gray-900 { color: #111827; } /* на белом фоне: 16.8:1 */
.text-gray-600 { color: #4b5563; } /* на белом фоне: 7.0:1 */

/* Плохой контраст (избегайте) */
.text-gray-400 { color: #9ca3af; } /* на белом фоне: 2.8:1 ❌ */
```

## 🧪 Тестирование A11y

### Автоматическое тестирование

1. **axe DevTools** - расширение для браузера
2. **Lighthouse** - встроено в Chrome DevTools
3. **WAVE** - онлайн инструмент

### Ручное тестирование

#### Клавиатурная навигация
```
✅ Tab - навигация вперед
✅ Shift+Tab - навигация назад
✅ Enter - активация ссылок/кнопок
✅ Space - активация кнопок
✅ Escape - закрытие модальных окон
✅ Arrow keys - навигация в списках
```

#### Скринридеры
- **Windows:** NVDA (бесплатно), JAWS
- **macOS:** VoiceOver (встроено)
- **Linux:** Orca

**Основные команды NVDA:**
- Insert+Down - читать всё
- Insert+T - прочитать заголовок
- H - следующий заголовок
- B - следующая кнопка
- F - следующая форма

#### Проверка контрастности

1. Chrome DevTools → Elements → Computed → Contrast
2. Онлайн: https://webaim.org/resources/contrastchecker/

## ✅ Чек-лист доступности

При создании нового компонента проверьте:

- [ ] Используются семантические HTML теги
- [ ] Добавлены необходимые ARIA атрибуты
- [ ] Все интерактивные элементы доступны с клавиатуры
- [ ] Видимые индикаторы фокуса
- [ ] Правильная структура заголовков
- [ ] Формы имеют связанные labels
- [ ] Динамический контент использует live regions
- [ ] Декоративные элементы скрыты от скринридеров
- [ ] Контрастность текста ≥ 4.5:1
- [ ] Размеры touch targets ≥ 44×44px
- [ ] Все текстовые строки используют i18n
- [ ] Проверено со скринридером
- [ ] Проверено с клавиатурной навигацией

## 📚 Ресурсы

### Спецификации
- [WCAG 2.1](https://www.w3.org/WAI/WCAG21/quickref/)
- [ARIA Authoring Practices](https://www.w3.org/WAI/ARIA/apg/)
- [MDN Accessibility](https://developer.mozilla.org/en-US/docs/Web/Accessibility)

### Инструменты
- [axe DevTools](https://www.deque.com/axe/devtools/)
- [WAVE](https://wave.webaim.org/)
- [Lighthouse](https://developers.google.com/web/tools/lighthouse)
- [Color Contrast Analyzer](https://www.tpgi.com/color-contrast-checker/)

### Обучение
- [Web Accessibility Initiative (WAI)](https://www.w3.org/WAI/)
- [WebAIM](https://webaim.org/)
- [The A11Y Project](https://www.a11yproject.com/)

## 🎓 Лучшие практики

1. **Начинайте с семантики** - используйте правильные HTML теги
2. **ARIA - последнее средство** - используйте только когда семантики недостаточно
3. **Тестируйте с реальными пользователями** - автоматизация не покрывает всё
4. **Доступность - это не галочка** - это непрерывный процесс
5. **Включайте доступность в дизайн** - не добавляйте потом

---

**Помните:** Доступность делает ваше приложение лучше для всех!

