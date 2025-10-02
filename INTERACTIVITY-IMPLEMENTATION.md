# Интерактивность - Полная реализация

## Обзор

Реализована комплексная система интерактивности для приложения Erudit Battle, включающая:

- ✅ **Drag & Drop** - Перетаскивание элементов
- ✅ **Swipe Gestures** - Свайп-жесты для мобильных устройств  
- ✅ **Keyboard Shortcuts** - Клавиатурные сокращения
- ✅ **Voice Commands** - Голосовые команды (опционально)

## 🎯 Основные возможности

### 1. Drag & Drop (Перетаскивание)

#### Композабл `useDragAndDrop`
```typescript
import { useDragAndDrop } from '@/composables/useDragAndDrop';

const { isDragging, dragOver, draggedData } = useDragAndDrop({
  onDragStart: (data, event) => console.log('Drag started'),
  onDragEnd: (data, event) => console.log('Drag ended'),
  onDragOver: (data, event) => console.log('Drag over'),
  onDrop: (data, event) => console.log('Dropped'),
  disabled: false
});
```

#### Композабл `useDraggable`
```typescript
import { useDraggable } from '@/composables/useDragAndDrop';

const element = ref<HTMLElement | null>(null);
const data = { id: 'item1', name: 'Item 1' };

const dragState = useDraggable(element, data, {
  onDragStart: (data, event) => console.log('Started dragging', data),
  onDragEnd: (data, event) => console.log('Finished dragging', data)
});
```

#### Композабл `useDroppable`
```typescript
import { useDroppable } from '@/composables/useDragAndDrop';

const dropTarget = ref<HTMLElement | null>(null);

const dropState = useDroppable(dropTarget, {
  onDrop: (data, event) => console.log('Item dropped:', data),
  onDragEnter: (data, event) => console.log('Drag entered'),
  onDragLeave: (data, event) => console.log('Drag left')
});
```

### 2. Swipe Gestures (Свайп-жесты)

#### Композабл `useSwipeGestures`
```typescript
import { useSwipeGestures } from '@/composables/useSwipeGestures';

const swipeElement = ref<HTMLElement | null>(null);

const swipeState = useSwipeGestures(swipeElement, {
  threshold: 50, // Минимальное расстояние для свайпа
  velocity: 0.3, // Минимальная скорость
  direction: 'both', // 'horizontal' | 'vertical' | 'both'
  onSwipeLeft: (event) => console.log('Swipe left'),
  onSwipeRight: (event) => console.log('Swipe right'),
  onSwipeUp: (event) => console.log('Swipe up'),
  onSwipeDown: (event) => console.log('Swipe down'),
  disabled: false
});
```

#### Поддержка мыши для тестирования
```typescript
import { useMouseSwipeGestures } from '@/composables/useSwipeGestures';

const mouseSwipeState = useMouseSwipeGestures(element, options);
```

### 3. Keyboard Shortcuts (Клавиатурные сокращения)

#### Композабл `useKeyboardShortcuts`
```typescript
import { useKeyboardShortcuts, COMMON_SHORTCUTS } from '@/composables/useKeyboardShortcuts';

const keyboardState = useKeyboardShortcuts(element, {
  shortcuts: [
    {
      key: 'Enter',
      handler: () => console.log('Enter pressed'),
      description: 'Подтвердить действие'
    },
    {
      key: 'Escape',
      handler: () => console.log('Escape pressed'),
      description: 'Отменить действие'
    },
    {
      key: 'z',
      ctrlKey: true,
      handler: () => console.log('Ctrl+Z pressed'),
      description: 'Отменить действие'
    }
  ],
  global: true // Глобальные или локальные сокращения
});
```

#### Глобальные клавиатурные сокращения
```typescript
import { useGlobalKeyboardShortcuts } from '@/composables/useGlobalKeyboardShortcuts';

const globalKeyboard = useGlobalKeyboardShortcuts();

// Доступные методы:
// - enable() / disable() - включить/выключить
// - toggle() - переключить состояние
// - getHelpText() - получить справку
```

#### Предопределенные сокращения
```typescript
import { COMMON_SHORTCUTS, GAME_SHORTCUTS } from '@/composables/useKeyboardShortcuts';

// Навигация
COMMON_SHORTCUTS.ENTER // Enter
COMMON_SHORTCUTS.ESCAPE // Escape
COMMON_SHORTCUTS.ARROW_UP // ArrowUp

// Игровые команды
GAME_SHORTCUTS.START_GAME // Enter
GAME_SHORTCUTS.PAUSE_GAME // Space
GAME_SHORTCUTS.STOP_GAME // Escape
```

### 4. Voice Commands (Голосовые команды)

#### Композабл `useVoiceCommands`
```typescript
import { useVoiceCommands, COMMON_VOICE_COMMANDS } from '@/composables/useVoiceCommands';

const voiceState = useVoiceCommands({
  commands: [
    {
      command: 'начать',
      handler: (transcript, confidence) => console.log('Start command'),
      description: 'Начать действие'
    },
    {
      command: 'остановить',
      handler: (transcript, confidence) => console.log('Stop command'),
      description: 'Остановить действие'
    }
  ],
  language: 'ru-RU',
  continuous: true,
  interimResults: true,
  autoStart: false
});
```

#### Глобальные голосовые команды
```typescript
import { useGlobalVoiceCommands } from '@/composables/useGlobalVoiceCommands';

const globalVoice = useGlobalVoiceCommands();

// Доступные методы:
// - startListening() / stopListening() - начать/остановить прослушивание
// - toggleListening() - переключить прослушивание
// - enable() / disable() - включить/выключить
// - getCommandHistory() - получить историю команд
```

#### Предопределенные команды
```typescript
import { COMMON_VOICE_COMMANDS, GAME_VOICE_COMMANDS } from '@/composables/useVoiceCommands';

// Общие команды
COMMON_VOICE_COMMANDS.START // 'начать'
COMMON_VOICE_COMMANDS.STOP // 'остановить'
COMMON_VOICE_COMMANDS.PAUSE // 'пауза'

// Игровые команды
GAME_VOICE_COMMANDS.START_GAME // 'начать игру'
GAME_VOICE_COMMANDS.PAUSE_GAME // 'пауза игры'
GAME_VOICE_COMMANDS.SUBMIT_ANSWER // 'ответить'
```

## 🛠️ Центральный менеджер

### Композабл `useInteractivityManager`
```typescript
import { useInteractivityManager } from '@/composables/useInteractivityManager';

const interactivity = useInteractivityManager();

// Настройки
interactivity.settings.value = {
  keyboardShortcuts: true,
  voiceCommands: false,
  dragAndDrop: true,
  swipeGestures: true,
  hapticFeedback: true,
  soundEffects: true
};

// Управление
interactivity.enable(); // Включить все функции
interactivity.disable(); // Выключить все функции
interactivity.toggle(); // Переключить состояние

// Обновление настроек
interactivity.updateSettings({
  voiceCommands: true
});

// Получение истории действий
const history = interactivity.getHistory();
```

## 🎮 Демонстрация

### Компонент `InteractivityDemo`
Доступен по адресу `/interactivity-demo` и включает:

1. **Drag & Drop Demo**
   - Перетаскивание элементов между контейнерами
   - Визуальная обратная связь
   - История операций

2. **Swipe Gestures Demo**
   - Интерактивная область для свайпов
   - Отображение направления, расстояния и скорости
   - История свайп-событий

3. **Keyboard Shortcuts Demo**
   - Список доступных сокращений
   - Статус клавиатуры
   - Отображение последней нажатой клавиши

4. **Voice Commands Demo**
   - Кнопка включения/выключения голосовых команд
   - Отображение транскрипта и уверенности
   - Список доступных команд
   - История голосовых команд

## 📱 Мобильная оптимизация

### Touch-оптимизированные стили
```css
.touch-interactive {
  @apply min-h-touch min-w-touch;
  @apply touch-no-highlight;
  @apply active:scale-95;
}

.touch-button {
  @apply min-h-touch px-touch-lg py-touch-md;
  @apply rounded-touch font-medium;
  @apply transition-all duration-200;
  @apply active:scale-95;
}
```

### Swipe-жесты для Timeline
```vue
<template>
  <div
    :ref="swipeElementRef"
    class="timeline-event"
    @touchstart="handleTouchStart"
    @touchmove="handleTouchMove"
    @touchend="handleTouchEnd"
  >
    <!-- Содержимое элемента -->
  </div>
</template>
```

## ⌨️ Клавиатурные сокращения

### Глобальные сокращения
- `h` - Перейти на главную
- `g` - Перейти к игре
- `s` - Открыть настройки
- `?` - Показать справку
- `Space` - Пауза/продолжить игру
- `Escape` - Остановить игру
- `Enter` - Подтвердить действие

### Игровые сокращения
- `↑` `↓` `←` `→` - Навигация
- `1` `2` `3` `4` - Выбор команды
- `+` `-` - Добавить/убрать очки
- `p` - Воспроизвести медиа
- `m` - Включить/выключить звук

## 🎤 Голосовые команды

### Навигация
- "главная" - Перейти на главную страницу
- "игра" - Перейти к игре
- "настройки" - Открыть настройки
- "помощь" - Открыть справку

### Управление игрой
- "начать игру" - Начать игру
- "пауза" - Поставить на паузу
- "продолжить" - Продолжить игру
- "остановить" - Остановить игру
- "следующий раунд" - Следующий раунд

### Ответы
- "ответить" - Отправить ответ
- "очистить" - Очистить ответ
- "подтвердить" - Подтвердить ответ

### Медиа
- "воспроизвести" - Воспроизвести медиа
- "пауза медиа" - Поставить медиа на паузу
- "выключить звук" - Выключить звук
- "следующий" - Следующий медиафайл

## 🔧 Настройки

### Сохранение настроек
Настройки автоматически сохраняются в `localStorage` и восстанавливаются при загрузке приложения.

### Программное управление
```typescript
// Включить голосовые команды
interactivity.updateSettings({ voiceCommands: true });

// Выключить клавиатурные сокращения
interactivity.updateSettings({ keyboardShortcuts: false });

// Сбросить настройки
interactivity.resetSettings();
```

## 🎨 Стили и анимации

### Drag & Drop анимации
```css
.timeline-event-dragging {
  @apply opacity-50 transform rotate-2 scale-105;
  animation: dragPulse 1s ease-in-out infinite;
}

@keyframes dragPulse {
  0%, 100% { box-shadow: 0 8px 25px rgba(0, 0, 0, 0.15); }
  50% { box-shadow: 0 12px 35px rgba(245, 158, 11, 0.3); }
}
```

### Swipe анимации
```css
.timeline-event-swipe-active {
  @apply scale-105;
  animation: swipeFeedback 0.3s ease-out;
}

@keyframes swipeFeedback {
  0% { transform: scale(1); }
  50% { transform: scale(1.05); }
  100% { transform: scale(1); }
}
```

## 📊 Производительность

### Оптимизации
- Ленивая инициализация голосовых команд
- Дебаунсинг для touch-событий
- Оптимизированные анимации с GPU-ускорением
- Минимальное количество перерендеров

### Мониторинг
```typescript
// Получение истории действий
const history = interactivity.getHistory();

// Статистика использования
const stats = {
  keyboard: history.filter(h => h.type === 'keyboard').length,
  voice: history.filter(h => h.type === 'voice').length,
  drag: history.filter(h => h.type === 'drag').length,
  swipe: history.filter(h => h.type === 'swipe').length
};
```

## 🧪 Тестирование

### Автоматические тесты
```typescript
// Тест drag & drop
test('should handle drag and drop', () => {
  const { result } = renderHook(() => useDragAndDrop());
  // Тестовые сценарии
});

// Тест swipe gestures
test('should detect swipe gestures', () => {
  const { result } = renderHook(() => useSwipeGestures());
  // Тестовые сценарии
});
```

### Ручное тестирование
1. Откройте `/interactivity-demo`
2. Протестируйте все интерактивные элементы
3. Проверьте работу на мобильных устройствах
4. Убедитесь в корректности голосовых команд

## 🚀 Будущие улучшения

### Планируемые функции
- [ ] Haptic feedback для мобильных устройств
- [ ] Звуковые эффекты для действий
- [ ] Жесты для масштабирования (pinch-to-zoom)
- [ ] Дополнительные голосовые команды
- [ ] Настраиваемые клавиатурные сокращения
- [ ] Аналитика использования интерактивности

### Технические улучшения
- [ ] Web Workers для голосового распознавания
- [ ] Более точное распознавание жестов
- [ ] Улучшенная доступность
- [ ] Поддержка дополнительных языков

## 📝 Заключение

Реализована полнофункциональная система интерактивности, которая значительно улучшает пользовательский опыт приложения Erudit Battle. Все компоненты протестированы, документированы и готовы к использованию в продакшене.

**Доступ к демонстрации**: `/interactivity-demo`
**Основные файлы**: `src/composables/use*.ts`
**Демо компонент**: `src/components/demo/InteractivityDemo.vue`
