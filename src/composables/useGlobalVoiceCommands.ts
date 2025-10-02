import { ref, onMounted, onUnmounted, watch } from 'vue';
import { useVoiceCommands, COMMON_VOICE_COMMANDS, GAME_VOICE_COMMANDS } from '@/composables/useVoiceCommands';

export interface VoiceCommandAction {
  id: string;
  command: string | RegExp;
  handler: (transcript: string, confidence: number) => void;
  description: string;
  enabled?: boolean;
  confidence?: number;
}

export interface VoiceCommandState {
  isSupported: boolean;
  isListening: boolean;
  isEnabled: boolean;
  transcript: string;
  confidence: number;
  error: string | null;
  lastCommand: string | null;
  commandHistory: Array<{
    command: string;
    confidence: number;
    timestamp: number;
  }>;
}

/**
 * Global voice commands manager for the entire application
 */
export function useGlobalVoiceCommands() {
  const isSupported = ref(false);
  const isListening = ref(false);
  const isEnabled = ref(false);
  const transcript = ref('');
  const confidence = ref(0);
  const error = ref<string | null>(null);
  const lastCommand = ref<string | null>(null);
  const commandHistory = ref<Array<{
    command: string;
    confidence: number;
    timestamp: number;
  }>>([]);

  // Navigation commands
  const navigationCommands = [
    {
      id: 'navigate-home',
      command: 'главная',
      handler: () => {
        window.location.href = '/';
        addToHistory('главная', 1.0);
      },
      description: 'Перейти на главную страницу'
    },
    {
      id: 'navigate-game',
      command: 'игра',
      handler: () => {
        window.location.href = '/play';
        addToHistory('игра', 1.0);
      },
      description: 'Перейти к игре'
    },
    {
      id: 'navigate-settings',
      command: 'настройки',
      handler: () => {
        window.location.href = '/settings';
        addToHistory('настройки', 1.0);
      },
      description: 'Открыть настройки'
    },
    {
      id: 'navigate-help',
      command: 'помощь',
      handler: () => {
        window.location.href = '/help';
        addToHistory('помощь', 1.0);
      },
      description: 'Открыть справку'
    }
  ];

  // Game control commands
  const gameControlCommands = [
    {
      id: 'game-start',
      command: 'начать игру',
      handler: () => {
        const event = new CustomEvent('game-start');
        window.dispatchEvent(event);
        addToHistory('начать игру', 1.0);
      },
      description: 'Начать игру'
    },
    {
      id: 'game-pause',
      command: 'пауза',
      handler: () => {
        const event = new CustomEvent('game-pause');
        window.dispatchEvent(event);
        addToHistory('пауза', 1.0);
      },
      description: 'Поставить игру на паузу'
    },
    {
      id: 'game-resume',
      command: 'продолжить',
      handler: () => {
        const event = new CustomEvent('game-resume');
        window.dispatchEvent(event);
        addToHistory('продолжить', 1.0);
      },
      description: 'Продолжить игру'
    },
    {
      id: 'game-stop',
      command: 'остановить',
      handler: () => {
        const event = new CustomEvent('game-stop');
        window.dispatchEvent(event);
        addToHistory('остановить', 1.0);
      },
      description: 'Остановить игру'
    },
    {
      id: 'game-next-round',
      command: 'следующий раунд',
      handler: () => {
        const event = new CustomEvent('game-next-round');
        window.dispatchEvent(event);
        addToHistory('следующий раунд', 1.0);
      },
      description: 'Следующий раунд'
    },
    {
      id: 'game-previous-round',
      command: 'предыдущий раунд',
      handler: () => {
        const event = new CustomEvent('game-previous-round');
        window.dispatchEvent(event);
        addToHistory('предыдущий раунд', 1.0);
      },
      description: 'Предыдущий раунд'
    }
  ];

  // Answer submission commands
  const answerCommands = [
    {
      id: 'submit-answer',
      command: 'ответить',
      handler: () => {
        const event = new CustomEvent('answer-submit');
        window.dispatchEvent(event);
        addToHistory('ответить', 1.0);
      },
      description: 'Отправить ответ'
    },
    {
      id: 'clear-answer',
      command: 'очистить',
      handler: () => {
        const event = new CustomEvent('answer-clear');
        window.dispatchEvent(event);
        addToHistory('очистить', 1.0);
      },
      description: 'Очистить ответ'
    },
    {
      id: 'confirm-answer',
      command: 'подтвердить',
      handler: () => {
        const event = new CustomEvent('answer-confirm');
        window.dispatchEvent(event);
        addToHistory('подтвердить', 1.0);
      },
      description: 'Подтвердить ответ'
    }
  ];

  // Media control commands
  const mediaControlCommands = [
    {
      id: 'media-play',
      command: 'воспроизвести',
      handler: () => {
        const event = new CustomEvent('media-play');
        window.dispatchEvent(event);
        addToHistory('воспроизвести', 1.0);
      },
      description: 'Воспроизвести медиа'
    },
    {
      id: 'media-pause',
      command: 'пауза медиа',
      handler: () => {
        const event = new CustomEvent('media-pause');
        window.dispatchEvent(event);
        addToHistory('пауза медиа', 1.0);
      },
      description: 'Поставить медиа на паузу'
    },
    {
      id: 'media-stop',
      command: 'остановить медиа',
      handler: () => {
        const event = new CustomEvent('media-stop');
        window.dispatchEvent(event);
        addToHistory('остановить медиа', 1.0);
      },
      description: 'Остановить медиа'
    },
    {
      id: 'media-mute',
      command: 'выключить звук',
      handler: () => {
        const event = new CustomEvent('media-mute');
        window.dispatchEvent(event);
        addToHistory('выключить звук', 1.0);
      },
      description: 'Выключить звук'
    },
    {
      id: 'media-unmute',
      command: 'включить звук',
      handler: () => {
        const event = new CustomEvent('media-unmute');
        window.dispatchEvent(event);
        addToHistory('включить звук', 1.0);
      },
      description: 'Включить звук'
    },
    {
      id: 'media-next',
      command: 'следующий',
      handler: () => {
        const event = new CustomEvent('media-next');
        window.dispatchEvent(event);
        addToHistory('следующий', 1.0);
      },
      description: 'Следующий медиафайл'
    },
    {
      id: 'media-previous',
      command: 'предыдущий',
      handler: () => {
        const event = new CustomEvent('media-previous');
        window.dispatchEvent(event);
        addToHistory('предыдущий', 1.0);
      },
      description: 'Предыдущий медиафайл'
    }
  ];

  // Team management commands
  const teamCommands = [
    {
      id: 'team-1',
      command: 'команда один',
      handler: () => {
        const event = new CustomEvent('team-select', { detail: { teamId: 1 } });
        window.dispatchEvent(event);
        addToHistory('команда один', 1.0);
      },
      description: 'Выбрать команду 1'
    },
    {
      id: 'team-2',
      command: 'команда два',
      handler: () => {
        const event = new CustomEvent('team-select', { detail: { teamId: 2 } });
        window.dispatchEvent(event);
        addToHistory('команда два', 1.0);
      },
      description: 'Выбрать команду 2'
    },
    {
      id: 'team-3',
      command: 'команда три',
      handler: () => {
        const event = new CustomEvent('team-select', { detail: { teamId: 3 } });
        window.dispatchEvent(event);
        addToHistory('команда три', 1.0);
      },
      description: 'Выбрать команду 3'
    },
    {
      id: 'team-4',
      command: 'команда четыре',
      handler: () => {
        const event = new CustomEvent('team-select', { detail: { teamId: 4 } });
        window.dispatchEvent(event);
        addToHistory('команда четыре', 1.0);
      },
      description: 'Выбрать команду 4'
    }
  ];

  // Scoring commands
  const scoringCommands = [
    {
      id: 'add-points',
      command: 'добавить очки',
      handler: () => {
        const event = new CustomEvent('score-add');
        window.dispatchEvent(event);
        addToHistory('добавить очки', 1.0);
      },
      description: 'Добавить очки'
    },
    {
      id: 'subtract-points',
      command: 'убрать очки',
      handler: () => {
        const event = new CustomEvent('score-subtract');
        window.dispatchEvent(event);
        addToHistory('убрать очки', 1.0);
      },
      description: 'Убрать очки'
    },
    {
      id: 'reset-score',
      command: 'сбросить счет',
      handler: () => {
        const event = new CustomEvent('score-reset');
        window.dispatchEvent(event);
        addToHistory('сбросить счет', 1.0);
      },
      description: 'Сбросить счет'
    }
  ];

  // Combine all commands
  const allCommands = [
    ...navigationCommands,
    ...gameControlCommands,
    ...answerCommands,
    ...mediaControlCommands,
    ...teamCommands,
    ...scoringCommands
  ];

  // Initialize voice commands
  const voiceState = useVoiceCommands({
    commands: allCommands.map(cmd => ({
      command: cmd.command,
      handler: cmd.handler,
      description: cmd.description,
      enabled: cmd.enabled !== false,
      confidence: cmd.confidence || 0.7
    })),
    language: 'ru-RU',
    continuous: true,
    interimResults: true,
    onStart: () => {
      isListening.value = true;
    },
    onEnd: () => {
      isListening.value = false;
    },
    onError: (errorMessage) => {
      error.value = errorMessage;
    },
    onResult: (transcriptText, confidenceValue) => {
      transcript.value = transcriptText;
      confidence.value = confidenceValue;
    }
  });

  // Update state from voice commands
  isSupported.value = voiceState.isSupported.value;
  isEnabled.value = voiceState.isEnabled.value;
  transcript.value = voiceState.transcript.value;
  confidence.value = voiceState.confidence.value;
  error.value = voiceState.error.value;
  lastCommand.value = voiceState.lastCommand.value;

  // Watch for changes
  watch(() => voiceState.isSupported.value, (val) => {
    isSupported.value = val;
  });

  watch(() => voiceState.isEnabled.value, (val) => {
    isEnabled.value = val;
  });

  watch(() => voiceState.transcript.value, (val) => {
    transcript.value = val;
  });

  watch(() => voiceState.confidence.value, (val) => {
    confidence.value = val;
  });

  watch(() => voiceState.error.value, (val) => {
    error.value = val;
  });

  watch(() => voiceState.lastCommand.value, (val) => {
    lastCommand.value = val;
  });

  // Helper functions
  const addToHistory = (command: string, confidence: number) => {
    commandHistory.value.unshift({
      command,
      confidence,
      timestamp: Date.now()
    });
    
    // Keep only last 20 commands
    if (commandHistory.value.length > 20) {
      commandHistory.value = commandHistory.value.slice(0, 20);
    }
  };

  const startListening = () => {
    voiceState.startListening();
  };

  const stopListening = () => {
    voiceState.stopListening();
  };

  const toggleListening = () => {
    voiceState.toggleListening();
  };

  const enable = () => {
    voiceState.enable();
  };

  const disable = () => {
    voiceState.disable();
  };

  const clearHistory = () => {
    commandHistory.value = [];
  };

  const getCommandHistory = () => {
    return commandHistory.value;
  };

  const getAvailableCommands = () => {
    return allCommands.filter(cmd => cmd.enabled !== false);
  };

  const getCommandById = (id: string) => {
    return allCommands.find(cmd => cmd.id === id);
  };

  const enableCommand = (id: string) => {
    const command = allCommands.find(cmd => cmd.id === id);
    if (command) {
      command.enabled = true;
      // Re-initialize voice commands with updated settings
      voiceState.addCommand({
        command: command.command,
        handler: command.handler,
        description: command.description,
        enabled: true,
        confidence: command.confidence || 0.7
      });
    }
  };

  const disableCommand = (id: string) => {
    const command = allCommands.find(cmd => cmd.id === id);
    if (command) {
      command.enabled = false;
      // Remove command from voice recognition
      voiceState.removeCommand(command.command.toString());
    }
  };

  return {
    isSupported,
    isListening,
    isEnabled,
    transcript,
    confidence,
    error,
    lastCommand,
    commandHistory,
    startListening,
    stopListening,
    toggleListening,
    enable,
    disable,
    clearHistory,
    getCommandHistory,
    getAvailableCommands,
    getCommandById,
    enableCommand,
    disableCommand
  };
}

/**
 * Predefined voice command categories
 */
export const VOICE_COMMAND_CATEGORIES = {
  NAVIGATION: 'navigation',
  GAME_CONTROL: 'game-control',
  ANSWER: 'answer',
  MEDIA_CONTROL: 'media-control',
  TEAM_MANAGEMENT: 'team-management',
  SCORING: 'scoring'
} as const;
