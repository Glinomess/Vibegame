import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useGlobalKeyboardShortcuts } from '@/composables/useGlobalKeyboardShortcuts';
import { useGlobalVoiceCommands } from '@/composables/useGlobalVoiceCommands';

export interface InteractivitySettings {
  keyboardShortcuts: boolean;
  voiceCommands: boolean;
  dragAndDrop: boolean;
  swipeGestures: boolean;
  hapticFeedback: boolean;
  soundEffects: boolean;
}

export interface InteractivityState {
  isEnabled: boolean;
  settings: InteractivitySettings;
  lastAction: string | null;
  actionHistory: Array<{
    type: 'keyboard' | 'voice' | 'drag' | 'swipe' | 'touch';
    action: string;
    timestamp: number;
  }>;
}

/**
 * Central manager for all interactivity features
 */
export function useInteractivityManager() {
  const isEnabled = ref(true);
  const lastAction = ref<string | null>(null);
  const actionHistory = ref<Array<{
    type: 'keyboard' | 'voice' | 'drag' | 'swipe' | 'touch';
    action: string;
    timestamp: number;
  }>>([]);

  const settings = ref<InteractivitySettings>({
    keyboardShortcuts: true,
    voiceCommands: false,
    dragAndDrop: true,
    swipeGestures: true,
    hapticFeedback: true,
    soundEffects: true
  });

  // Initialize managers
  const keyboardManager = useGlobalKeyboardShortcuts();
  const voiceManager = useGlobalVoiceCommands();

  // Computed properties
  const isKeyboardEnabled = computed(() => 
    isEnabled.value && settings.value.keyboardShortcuts
  );

  const isVoiceEnabled = computed(() => 
    isEnabled.value && settings.value.voiceCommands && voiceManager.isSupported.value
  );

  const isDragDropEnabled = computed(() => 
    isEnabled.value && settings.value.dragAndDrop
  );

  const isSwipeEnabled = computed(() => 
    isEnabled.value && settings.value.swipeGestures
  );

  // Helper functions
  const addToHistory = (type: 'keyboard' | 'voice' | 'drag' | 'swipe' | 'touch', action: string) => {
    actionHistory.value.unshift({
      type,
      action,
      timestamp: Date.now()
    });
    
    // Keep only last 50 actions
    if (actionHistory.value.length > 50) {
      actionHistory.value = actionHistory.value.slice(0, 50);
    }
    
    lastAction.value = action;
  };

  const enable = () => {
    isEnabled.value = true;
    if (settings.value.keyboardShortcuts) {
      keyboardManager.enable();
    }
    if (settings.value.voiceCommands) {
      voiceManager.enable();
    }
  };

  const disable = () => {
    isEnabled.value = false;
    keyboardManager.disable();
    voiceManager.disable();
  };

  const toggle = () => {
    if (isEnabled.value) {
      disable();
    } else {
      enable();
    }
  };

  const updateSettings = (newSettings: Partial<InteractivitySettings>) => {
    settings.value = { ...settings.value, ...newSettings };
    
    // Apply settings
    if (newSettings.keyboardShortcuts !== undefined) {
      if (newSettings.keyboardShortcuts) {
        keyboardManager.enable();
      } else {
        keyboardManager.disable();
      }
    }
    
    if (newSettings.voiceCommands !== undefined) {
      if (newSettings.voiceCommands) {
        voiceManager.enable();
      } else {
        voiceManager.disable();
      }
    }
  };

  const resetSettings = () => {
    settings.value = {
      keyboardShortcuts: true,
      voiceCommands: false,
      dragAndDrop: true,
      swipeGestures: true,
      hapticFeedback: true,
      soundEffects: true
    };
  };

  const clearHistory = () => {
    actionHistory.value = [];
    lastAction.value = null;
  };

  const getHistory = () => {
    return actionHistory.value;
  };

  const getSettings = () => {
    return settings.value;
  };

  const saveSettings = () => {
    localStorage.setItem('interactivity-settings', JSON.stringify(settings.value));
  };

  const loadSettings = () => {
    const saved = localStorage.getItem('interactivity-settings');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        updateSettings(parsed);
      } catch (error) {
        console.warn('Failed to load interactivity settings:', error);
      }
    }
  };

  // Initialize
  onMounted(() => {
    loadSettings();
    enable();
  });

  onUnmounted(() => {
    saveSettings();
  });

  return {
    isEnabled,
    settings,
    lastAction,
    actionHistory,
    isKeyboardEnabled,
    isVoiceEnabled,
    isDragDropEnabled,
    isSwipeEnabled,
    keyboardManager,
    voiceManager,
    enable,
    disable,
    toggle,
    updateSettings,
    resetSettings,
    clearHistory,
    getHistory,
    getSettings,
    saveSettings,
    loadSettings,
    addToHistory
  };
}
