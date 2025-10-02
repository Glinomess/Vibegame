import { ref, onMounted, onUnmounted, type Ref } from 'vue';

// Speech Recognition types
interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onstart: (() => void) | null;
  onend: (() => void) | null;
}

interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
  resultIndex: number;
}

interface SpeechRecognitionResultList {
  length: number;
  item(index: number): SpeechRecognitionResult;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionResult {
  length: number;
  item(index: number): SpeechRecognitionAlternative;
  [index: number]: SpeechRecognitionAlternative;
  isFinal: boolean;
}

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string;
  message: string;
}

declare global {
  interface Window {
    SpeechRecognition: typeof SpeechRecognition;
    webkitSpeechRecognition: typeof SpeechRecognition;
  }
}

export interface VoiceCommand {
  command: string | RegExp;
  handler: (transcript: string, confidence: number) => void;
  description?: string;
  enabled?: boolean;
  confidence?: number; // Minimum confidence threshold (0-1)
}

export interface VoiceCommandsOptions {
  commands: VoiceCommand[];
  language?: string;
  continuous?: boolean;
  interimResults?: boolean;
  maxAlternatives?: number;
  autoStart?: boolean;
  disabled?: boolean;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (error: string) => void;
  onResult?: (transcript: string, confidence: number) => void;
}

export interface VoiceCommandsState {
  isSupported: Ref<boolean>;
  isListening: Ref<boolean>;
  isEnabled: Ref<boolean>;
  transcript: Ref<string>;
  confidence: Ref<number>;
  error: Ref<string | null>;
  lastCommand: Ref<string | null>;
}

/**
 * Composable for voice commands using Web Speech API
 */
export function useVoiceCommands(
  options: VoiceCommandsOptions = {}
): VoiceCommandsState {
  const {
    commands = [],
    language = 'ru-RU',
    continuous = true,
    interimResults = false,
    maxAlternatives = 1,
    autoStart = false,
    disabled = false,
    onStart,
    onEnd,
    onError,
    onResult
  } = options;

  const isSupported = ref(false);
  const isListening = ref(false);
  const isEnabled = ref(!disabled);
  const transcript = ref('');
  const confidence = ref(0);
  const error = ref<string | null>(null);
  const lastCommand = ref<string | null>(null);

  let recognition: SpeechRecognition | null = null;
  let activeCommands = ref<VoiceCommand[]>(commands);

  // Check if Speech Recognition is supported
  const checkSupport = () => {
    const SpeechRecognition = window.SpeechRecognition || (window as any).webkitSpeechRecognition;
    isSupported.value = !!SpeechRecognition;
    return isSupported.value;
  };

  // Initialize speech recognition
  const initializeRecognition = () => {
    if (!checkSupport()) {
      error.value = 'Speech recognition is not supported in this browser';
      return false;
    }

    const SpeechRecognition = window.SpeechRecognition || (window as any).webkitSpeechRecognition;
    recognition = new SpeechRecognition();

    recognition.continuous = continuous;
    recognition.interimResults = interimResults;
    recognition.lang = language;
    recognition.maxAlternatives = maxAlternatives;

    recognition.onstart = () => {
      isListening.value = true;
      error.value = null;
      onStart?.();
    };

    recognition.onend = () => {
      isListening.value = false;
      onEnd?.();
    };

    recognition.onerror = (event) => {
      isListening.value = false;
      error.value = event.error;
      onError?.(event.error);
    };

    recognition.onresult = (event) => {
      const result = event.results[event.results.length - 1];
      const transcriptText = result[0].transcript.trim();
      const confidenceValue = result[0].confidence;

      transcript.value = transcriptText;
      confidence.value = confidenceValue;

      onResult?.(transcriptText, confidenceValue);

      // Process commands
      processCommands(transcriptText, confidenceValue);
    };

    return true;
  };

  // Process voice commands
  const processCommands = (transcriptText: string, confidenceValue: number) => {
    const lowerTranscript = transcriptText.toLowerCase();

    for (const command of activeCommands.value) {
      if (!command.enabled) continue;
      if (command.confidence && confidenceValue < command.confidence) continue;

      let matches = false;

      if (typeof command.command === 'string') {
        matches = lowerTranscript.includes(command.command.toLowerCase());
      } else if (command.command instanceof RegExp) {
        matches = command.command.test(lowerTranscript);
      }

      if (matches) {
        lastCommand.value = command.command.toString();
        command.handler(transcriptText, confidenceValue);
        break; // Only execute the first matching command
      }
    }
  };

  // Start listening
  const startListening = () => {
    if (!isEnabled.value || !isSupported.value || isListening.value) return;

    if (!recognition) {
      if (!initializeRecognition()) return;
    }

    try {
      recognition.start();
    } catch (err) {
      error.value = 'Failed to start voice recognition';
      onError?.('Failed to start voice recognition');
    }
  };

  // Stop listening
  const stopListening = () => {
    if (!recognition || !isListening.value) return;

    try {
      recognition.stop();
    } catch (err) {
      error.value = 'Failed to stop voice recognition';
      onError?.('Failed to stop voice recognition');
    }
  };

  // Toggle listening
  const toggleListening = () => {
    if (isListening.value) {
      stopListening();
    } else {
      startListening();
    }
  };

  // Add command
  const addCommand = (command: VoiceCommand) => {
    activeCommands.value.push(command);
  };

  // Remove command
  const removeCommand = (commandText: string) => {
    activeCommands.value = activeCommands.value.filter(
      cmd => cmd.command.toString() !== commandText
    );
  };

  // Update command
  const updateCommand = (commandText: string, updates: Partial<VoiceCommand>) => {
    const index = activeCommands.value.findIndex(
      cmd => cmd.command.toString() === commandText
    );
    if (index !== -1) {
      activeCommands.value[index] = { ...activeCommands.value[index], ...updates };
    }
  };

  // Enable/disable voice commands
  const enable = () => {
    isEnabled.value = true;
  };

  const disable = () => {
    isEnabled.value = false;
    if (isListening.value) {
      stopListening();
    }
  };

  // Initialize on mount
  onMounted(() => {
    checkSupport();
    if (autoStart && isEnabled.value) {
      initializeRecognition();
    }
  });

  // Cleanup on unmount
  onUnmounted(() => {
    if (isListening.value) {
      stopListening();
    }
  });

  return {
    isSupported,
    isListening,
    isEnabled,
    transcript,
    confidence,
    error,
    lastCommand,
    startListening,
    stopListening,
    toggleListening,
    addCommand,
    removeCommand,
    updateCommand,
    enable,
    disable
  };
}

/**
 * Predefined voice commands for common actions
 */
export const COMMON_VOICE_COMMANDS = {
  // Navigation
  GO_BACK: { command: 'назад', description: 'Go back' },
  GO_FORWARD: { command: 'вперед', description: 'Go forward' },
  GO_HOME: { command: 'домой', description: 'Go to home' },
  GO_MENU: { command: 'меню', description: 'Open menu' },

  // Actions
  START: { command: 'начать', description: 'Start action' },
  STOP: { command: 'остановить', description: 'Stop action' },
  PAUSE: { command: 'пауза', description: 'Pause action' },
  RESUME: { command: 'продолжить', description: 'Resume action' },
  SUBMIT: { command: 'отправить', description: 'Submit' },
  CANCEL: { command: 'отменить', description: 'Cancel' },
  CONFIRM: { command: 'подтвердить', description: 'Confirm' },

  // Game specific
  START_GAME: { command: 'начать игру', description: 'Start game' },
  PAUSE_GAME: { command: 'пауза игры', description: 'Pause game' },
  STOP_GAME: { command: 'остановить игру', description: 'Stop game' },
  NEXT_ROUND: { command: 'следующий раунд', description: 'Next round' },
  PREV_ROUND: { command: 'предыдущий раунд', description: 'Previous round' },

  // Answer submission
  SUBMIT_ANSWER: { command: 'ответить', description: 'Submit answer' },
  CLEAR_ANSWER: { command: 'очистить ответ', description: 'Clear answer' },

  // Team management
  TEAM_1: { command: 'команда один', description: 'Select team 1' },
  TEAM_2: { command: 'команда два', description: 'Select team 2' },
  TEAM_3: { command: 'команда три', description: 'Select team 3' },
  TEAM_4: { command: 'команда четыре', description: 'Select team 4' },

  // Media controls
  PLAY_MEDIA: { command: 'воспроизвести', description: 'Play media' },
  STOP_MEDIA: { command: 'остановить медиа', description: 'Stop media' },
  MUTE_MEDIA: { command: 'выключить звук', description: 'Mute media' },
  UNMUTE_MEDIA: { command: 'включить звук', description: 'Unmute media' },

  // Help
  HELP: { command: 'помощь', description: 'Open help' },
  SETTINGS: { command: 'настройки', description: 'Open settings' }
} as const;

/**
 * Game-specific voice commands
 */
export const GAME_VOICE_COMMANDS = {
  // Round types
  BLITZ: { command: 'блиц', description: 'Blitz round' },
  FACT_MYTH: { command: 'факт миф', description: 'Fact or Myth round' },
  TIMELINE: { command: 'временная линия', description: 'Timeline round' },
  MELODY: { command: 'мелодия', description: 'Melody round' },
  ODD_ONE_OUT: { command: 'лишний', description: 'Odd One Out round' },
  COMMON_LINK: { command: 'общая связь', description: 'Common Link round' },
  GEOMAP: { command: 'геокарта', description: 'Geomap round' },
  SCENE: { command: 'сцена', description: 'Scene round' },
  FINAL: { command: 'финал', description: 'Final round' },

  // Scoring
  ADD_POINTS: { command: 'добавить очки', description: 'Add points' },
  SUBTRACT_POINTS: { command: 'убрать очки', description: 'Subtract points' },
  RESET_SCORE: { command: 'сбросить счет', description: 'Reset score' },

  // Host controls
  HOST_MENU: { command: 'меню ведущего', description: 'Open host menu' },
  PLAYER_MENU: { command: 'меню игрока', description: 'Open player menu' },
  SHOW_SCORES: { command: 'показать счет', description: 'Show scores' },
  HIDE_SCORES: { command: 'скрыть счет', description: 'Hide scores' },

  // Timer controls
  START_TIMER: { command: 'запустить таймер', description: 'Start timer' },
  STOP_TIMER: { command: 'остановить таймер', description: 'Stop timer' },
  RESET_TIMER: { command: 'сбросить таймер', description: 'Reset timer' }
} as const;

/**
 * Utility function to create voice command
 */
export function createVoiceCommand(
  command: string | RegExp,
  handler: (transcript: string, confidence: number) => void,
  options: Partial<VoiceCommand> = {}
): VoiceCommand {
  return {
    command,
    handler,
    enabled: true,
    confidence: 0.5,
    ...options
  };
}

/**
 * Utility function to create game voice command
 */
export function createGameVoiceCommand(
  command: string,
  handler: (transcript: string, confidence: number) => void,
  options: Partial<VoiceCommand> = {}
): VoiceCommand {
  return createVoiceCommand(command, handler, {
    confidence: 0.7, // Higher confidence for game commands
    ...options
  });
}
