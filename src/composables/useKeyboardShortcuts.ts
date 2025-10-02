import { ref, onMounted, onUnmounted, type Ref } from 'vue';

export interface KeyboardShortcut {
  key: string;
  ctrlKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
  handler: (event: KeyboardEvent) => void;
  description?: string;
  preventDefault?: boolean;
  stopPropagation?: boolean;
  disabled?: boolean;
}

export interface KeyboardShortcutsOptions {
  shortcuts: KeyboardShortcut[];
  global?: boolean; // Whether to listen globally or on specific element
  disabled?: boolean;
}

export interface KeyboardShortcutsState {
  isEnabled: Ref<boolean>;
  activeShortcuts: Ref<KeyboardShortcut[]>;
  lastPressed: Ref<string | null>;
  enable: () => void;
  disable: () => void;
  addShortcut: (shortcut: KeyboardShortcut) => void;
  removeShortcut: (id: string) => void;
  updateShortcut: (id: string, updates: Partial<KeyboardShortcut>) => void;
}

/**
 * Composable for keyboard shortcuts
 */
export function useKeyboardShortcuts(
  element: Ref<HTMLElement | null> | null,
  options: KeyboardShortcutsOptions
): KeyboardShortcutsState {
  const { shortcuts, global = false, disabled = false } = options;

  const isEnabled = ref(!disabled);
  const activeShortcuts = ref<KeyboardShortcut[]>(shortcuts);
  const lastPressed = ref<string | null>(null);

  const handleKeyDown = (event: KeyboardEvent) => {
    if (!isEnabled.value) return;

    const pressedKey = event.key.toLowerCase();
    lastPressed.value = pressedKey;

    // Find matching shortcuts
    const matchingShortcuts = activeShortcuts.value.filter(shortcut => {
      if (shortcut.disabled) return false;

      const keyMatch = shortcut.key.toLowerCase() === pressedKey;
      const ctrlMatch = !!shortcut.ctrlKey === event.ctrlKey;
      const shiftMatch = !!shortcut.shiftKey === event.shiftKey;
      const altMatch = !!shortcut.altKey === event.altKey;
      const metaMatch = !!shortcut.metaKey === event.metaKey;

      return keyMatch && ctrlMatch && shiftMatch && altMatch && metaMatch;
    });

    // Execute matching shortcuts
    matchingShortcuts.forEach(shortcut => {
      if (shortcut.preventDefault) {
        event.preventDefault();
      }
      if (shortcut.stopPropagation) {
        event.stopPropagation();
      }
      shortcut.handler(event);
    });
  };

  onMounted(() => {
    if (global) {
      document.addEventListener('keydown', handleKeyDown);
    } else if (element?.value) {
      element.value.addEventListener('keydown', handleKeyDown);
    }
  });

  onUnmounted(() => {
    if (global) {
      document.removeEventListener('keydown', handleKeyDown);
    } else if (element?.value) {
      element.value.removeEventListener('keydown', handleKeyDown);
    }
  });

  const enable = () => {
    isEnabled.value = true;
  };

  const disable = () => {
    isEnabled.value = false;
  };

  const addShortcut = (shortcut: KeyboardShortcut) => {
    activeShortcuts.value.push(shortcut);
  };

  const removeShortcut = (key: string) => {
    activeShortcuts.value = activeShortcuts.value.filter(s => s.key !== key);
  };

  const updateShortcut = (key: string, updates: Partial<KeyboardShortcut>) => {
    const index = activeShortcuts.value.findIndex(s => s.key === key);
    if (index !== -1) {
      activeShortcuts.value[index] = { ...activeShortcuts.value[index], ...updates };
    }
  };

  return {
    isEnabled,
    activeShortcuts,
    lastPressed,
    enable,
    disable,
    addShortcut,
    removeShortcut,
    updateShortcut
  };
}

/**
 * Predefined keyboard shortcuts for common actions
 */
export const COMMON_SHORTCUTS = {
  // Navigation
  ESCAPE: { key: 'Escape', description: 'Close modal or cancel action' },
  ENTER: { key: 'Enter', description: 'Confirm or submit' },
  SPACE: { key: ' ', description: 'Toggle or activate' },
  TAB: { key: 'Tab', description: 'Navigate to next element' },
  SHIFT_TAB: { key: 'Tab', shiftKey: true, description: 'Navigate to previous element' },

  // Arrow keys
  ARROW_UP: { key: 'ArrowUp', description: 'Move up or previous' },
  ARROW_DOWN: { key: 'ArrowDown', description: 'Move down or next' },
  ARROW_LEFT: { key: 'ArrowLeft', description: 'Move left or previous' },
  ARROW_RIGHT: { key: 'ArrowRight', description: 'Move right or next' },

  // Modifier combinations
  CTRL_Z: { key: 'z', ctrlKey: true, description: 'Undo' },
  CTRL_Y: { key: 'y', ctrlKey: true, description: 'Redo' },
  CTRL_S: { key: 's', ctrlKey: true, description: 'Save' },
  CTRL_A: { key: 'a', ctrlKey: true, description: 'Select all' },
  CTRL_C: { key: 'c', ctrlKey: true, description: 'Copy' },
  CTRL_V: { key: 'v', ctrlKey: true, description: 'Paste' },
  CTRL_X: { key: 'x', ctrlKey: true, description: 'Cut' },

  // Game specific
  F1: { key: 'F1', description: 'Help' },
  F2: { key: 'F2', description: 'Settings' },
  F5: { key: 'F5', description: 'Refresh' },
  F11: { key: 'F11', description: 'Toggle fullscreen' },

  // Media controls
  MEDIA_PLAY_PAUSE: { key: ' ', description: 'Play/Pause media' },
  MEDIA_STOP: { key: 'Escape', description: 'Stop media' },
  MEDIA_NEXT: { key: 'ArrowRight', description: 'Next media' },
  MEDIA_PREV: { key: 'ArrowLeft', description: 'Previous media' },
  MEDIA_VOLUME_UP: { key: 'ArrowUp', description: 'Volume up' },
  MEDIA_VOLUME_DOWN: { key: 'ArrowDown', description: 'Volume down' }
} as const;

/**
 * Game-specific keyboard shortcuts
 */
export const GAME_SHORTCUTS = {
  // Game navigation
  START_GAME: { key: 'Enter', description: 'Start game' },
  PAUSE_GAME: { key: ' ', description: 'Pause/Resume game' },
  STOP_GAME: { key: 'Escape', description: 'Stop game' },
  NEXT_ROUND: { key: 'ArrowRight', description: 'Next round' },
  PREV_ROUND: { key: 'ArrowLeft', description: 'Previous round' },

  // Answer submission
  SUBMIT_ANSWER: { key: 'Enter', description: 'Submit answer' },
  CLEAR_ANSWER: { key: 'Escape', description: 'Clear answer' },

  // Team management
  TEAM_1: { key: '1', description: 'Select team 1' },
  TEAM_2: { key: '2', description: 'Select team 2' },
  TEAM_3: { key: '3', description: 'Select team 3' },
  TEAM_4: { key: '4', description: 'Select team 4' },

  // Scoring
  ADD_POINTS: { key: '+', description: 'Add points' },
  SUBTRACT_POINTS: { key: '-', description: 'Subtract points' },

  // Media controls
  PLAY_MEDIA: { key: 'p', description: 'Play media' },
  STOP_MEDIA: { key: 's', description: 'Stop media' },
  MUTE_MEDIA: { key: 'm', description: 'Mute/Unmute media' },

  // Host controls
  HOST_MENU: { key: 'h', description: 'Open host menu' },
  PLAYER_MENU: { key: 'p', description: 'Open player menu' },
  SETTINGS: { key: 'F2', description: 'Open settings' },
  HELP: { key: 'F1', description: 'Open help' }
} as const;

/**
 * Utility function to create keyboard shortcut
 */
export function createShortcut(
  key: string,
  handler: (event: KeyboardEvent) => void,
  options: Partial<KeyboardShortcut> = {}
): KeyboardShortcut {
  return {
    key,
    handler,
    preventDefault: true,
    stopPropagation: false,
    disabled: false,
    ...options
  };
}

/**
 * Utility function to create modifier combination shortcut
 */
export function createModifierShortcut(
  key: string,
  handler: (event: KeyboardEvent) => void,
  modifiers: {
    ctrlKey?: boolean;
    shiftKey?: boolean;
    altKey?: boolean;
    metaKey?: boolean;
  } = {},
  options: Partial<KeyboardShortcut> = {}
): KeyboardShortcut {
  return createShortcut(key, handler, {
    ...modifiers,
    ...options
  });
}
