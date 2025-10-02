import { ref, onMounted, onUnmounted } from 'vue';
import { useKeyboardShortcuts, GAME_SHORTCUTS, COMMON_SHORTCUTS } from '@/composables/useKeyboardShortcuts';

export interface GlobalShortcutAction {
  id: string;
  handler: () => void;
  description: string;
  enabled?: boolean;
}

export interface GlobalShortcutState {
  isEnabled: boolean;
  activeShortcuts: string[];
  lastAction: string | null;
  showHelp: boolean;
}

/**
 * Global keyboard shortcuts manager for the entire application
 */
export function useGlobalKeyboardShortcuts() {
  const isEnabled = ref(true);
  const activeShortcuts = ref<string[]>([]);
  const lastAction = ref<string | null>(null);
  const showHelp = ref(false);

  // Navigation shortcuts
  const navigationShortcuts = [
    {
      key: 'h',
      handler: () => {
        // Navigate to home
        window.location.href = '/';
        lastAction.value = 'navigate-home';
      },
      description: 'Перейти на главную страницу'
    },
    {
      key: 'g',
      handler: () => {
        // Navigate to game
        window.location.href = '/play';
        lastAction.value = 'navigate-game';
      },
      description: 'Перейти к игре'
    },
    {
      key: 's',
      handler: () => {
        // Navigate to settings
        window.location.href = '/settings';
        lastAction.value = 'navigate-settings';
      },
      description: 'Открыть настройки'
    },
    {
      key: '?',
      handler: () => {
        // Toggle help
        showHelp.value = !showHelp.value;
        lastAction.value = 'toggle-help';
      },
      description: 'Показать/скрыть справку'
    }
  ];

  // Game control shortcuts
  const gameControlShortcuts = [
    {
      key: ' ',
      handler: () => {
        // Toggle game pause/play
        const event = new CustomEvent('game-toggle-pause');
        window.dispatchEvent(event);
        lastAction.value = 'game-toggle-pause';
      },
      description: 'Пауза/продолжить игру'
    },
    {
      key: 'Escape',
      handler: () => {
        // Stop game or close modal
        const event = new CustomEvent('game-stop');
        window.dispatchEvent(event);
        lastAction.value = 'game-stop';
      },
      description: 'Остановить игру или закрыть модальное окно'
    },
    {
      key: 'Enter',
      handler: () => {
        // Confirm action
        const event = new CustomEvent('game-confirm');
        window.dispatchEvent(event);
        lastAction.value = 'game-confirm';
      },
      description: 'Подтвердить действие'
    }
  ];

  // Media control shortcuts
  const mediaControlShortcuts = [
    {
      key: 'm',
      handler: () => {
        // Toggle mute
        const event = new CustomEvent('media-toggle-mute');
        window.dispatchEvent(event);
        lastAction.value = 'media-toggle-mute';
      },
      description: 'Включить/выключить звук'
    },
    {
      key: 'f',
      handler: () => {
        // Toggle fullscreen
        const event = new CustomEvent('media-toggle-fullscreen');
        window.dispatchEvent(event);
        lastAction.value = 'media-toggle-fullscreen';
      },
      description: 'Полноэкранный режим'
    },
    {
      key: 'ArrowLeft',
      handler: () => {
        // Previous media
        const event = new CustomEvent('media-previous');
        window.dispatchEvent(event);
        lastAction.value = 'media-previous';
      },
      description: 'Предыдущий медиафайл'
    },
    {
      key: 'ArrowRight',
      handler: () => {
        // Next media
        const event = new CustomEvent('media-next');
        window.dispatchEvent(event);
        lastAction.value = 'media-next';
      },
      description: 'Следующий медиафайл'
    }
  ];

  // Accessibility shortcuts
  const accessibilityShortcuts = [
    {
      key: 'Tab',
      handler: () => {
        // Focus next element (browser default)
        lastAction.value = 'focus-next';
      },
      description: 'Перейти к следующему элементу'
    },
    {
      key: 'Tab',
      shiftKey: true,
      handler: () => {
        // Focus previous element (browser default)
        lastAction.value = 'focus-previous';
      },
      description: 'Перейти к предыдущему элементу'
    },
    {
      key: 'Home',
      handler: () => {
        // Focus first element
        const firstFocusable = document.querySelector('button, input, select, textarea, [tabindex]:not([tabindex="-1"])');
        if (firstFocusable) {
          (firstFocusable as HTMLElement).focus();
          lastAction.value = 'focus-first';
        }
      },
      description: 'Перейти к первому элементу'
    },
    {
      key: 'End',
      handler: () => {
        // Focus last element
        const focusableElements = document.querySelectorAll('button, input, select, textarea, [tabindex]:not([tabindex="-1"])');
        const lastFocusable = focusableElements[focusableElements.length - 1];
        if (lastFocusable) {
          (lastFocusable as HTMLElement).focus();
          lastAction.value = 'focus-last';
        }
      },
      description: 'Перейти к последнему элементу'
    }
  ];

  // Combine all shortcuts
  const allShortcuts = [
    ...navigationShortcuts,
    ...gameControlShortcuts,
    ...mediaControlShortcuts,
    ...accessibilityShortcuts
  ];

  // Initialize keyboard shortcuts
  const keyboardState = useKeyboardShortcuts(null, {
    shortcuts: allShortcuts.map(shortcut => ({
      key: shortcut.key,
      ctrlKey: shortcut.ctrlKey,
      shiftKey: shortcut.shiftKey,
      altKey: shortcut.altKey,
      metaKey: shortcut.metaKey,
      handler: shortcut.handler,
      description: shortcut.description,
      preventDefault: true,
      stopPropagation: false
    })),
    global: true
  });

  // Update active shortcuts
  const updateActiveShortcuts = () => {
    activeShortcuts.value = allShortcuts
      .filter(shortcut => shortcut.enabled !== false)
      .map(shortcut => shortcut.key);
  };

  // Enable/disable shortcuts
  const enable = () => {
    isEnabled.value = true;
    keyboardState.enable();
    updateActiveShortcuts();
  };

  const disable = () => {
    isEnabled.value = false;
    keyboardState.disable();
    activeShortcuts.value = [];
  };

  // Toggle shortcuts
  const toggle = () => {
    if (isEnabled.value) {
      disable();
    } else {
      enable();
    }
  };

  // Get help text
  const getHelpText = () => {
    const categories = [
      { name: 'Навигация', shortcuts: navigationShortcuts },
      { name: 'Управление игрой', shortcuts: gameControlShortcuts },
      { name: 'Медиа', shortcuts: mediaControlShortcuts },
      { name: 'Доступность', shortcuts: accessibilityShortcuts }
    ];

    let helpText = 'Клавиатурные сокращения:\n\n';
    
    categories.forEach(category => {
      helpText += `${category.name}:\n`;
      category.shortcuts.forEach(shortcut => {
        const keyCombo = [
          shortcut.ctrlKey ? 'Ctrl' : '',
          shortcut.shiftKey ? 'Shift' : '',
          shortcut.altKey ? 'Alt' : '',
          shortcut.metaKey ? 'Cmd' : '',
          shortcut.key
        ].filter(Boolean).join(' + ');
        
        helpText += `  ${keyCombo} - ${shortcut.description}\n`;
      });
      helpText += '\n';
    });

    return helpText;
  };

  // Initialize
  onMounted(() => {
    updateActiveShortcuts();
  });

  return {
    isEnabled,
    activeShortcuts,
    lastAction,
    showHelp,
    enable,
    disable,
    toggle,
    getHelpText
  };
}

/**
 * Predefined global shortcuts for common actions
 */
export const GLOBAL_SHORTCUTS = {
  // Navigation
  HOME: 'h',
  GAME: 'g',
  SETTINGS: 's',
  HELP: '?',
  
  // Game controls
  PAUSE_PLAY: ' ',
  STOP: 'Escape',
  CONFIRM: 'Enter',
  
  // Media controls
  MUTE: 'm',
  FULLSCREEN: 'f',
  PREVIOUS: 'ArrowLeft',
  NEXT: 'ArrowRight',
  
  // Accessibility
  FOCUS_NEXT: 'Tab',
  FOCUS_PREVIOUS: 'Shift+Tab',
  FOCUS_FIRST: 'Home',
  FOCUS_LAST: 'End'
} as const;
