/**
 * WebSocket Orchestration Manager
 * 
 * Provides resilient WebSocket communication with proper event handling,
 * reconnection logic, and state recovery for round orchestration.
 */

import { ref, reactive, onUnmounted } from 'vue';
import { io, Socket } from 'socket.io-client';
import type { 
  WSEvent, 
  WSEventHandler, 
  EventListenerConfig, 
  RoundOrchestrationState,
  AnswerSubmitResponse
} from '@/types/ws-events';
import { EventPriority } from '@/types/ws-events';
import { setServerTimeOffset, addSyncSample } from './time';
import { clearStoredRoomState, getStoredRoomState } from './ws';
import { createWSReconnectionHandler } from './error-handling';

// Connection state
const isConnected = ref(false);
const isReconnecting = ref(false);
const lastError = ref<string | null>(null);
const reconnectAttempts = ref(0);
const maxReconnectAttempts = 5;
const reconnectDelay = ref(1000);
const maxReconnectDelay = 30000;

// Round orchestration state
const orchestrationState = reactive<RoundOrchestrationState>({
  activeRound: null,
  mediaState: {
    currentClip: null,
    isPlaying: false,
    syncRequired: false
  },
  connectionState: {
    isConnected: false,
    isReconnecting: false,
    lastError: null,
    reconnectAttempts: 0
  }
});

// Event listeners registry
const eventListeners = new Map<string, EventListenerConfig[]>();
const pendingEvents = new Map<string, WSEvent[]>();
const eventQueue = new Map<string, WSEvent[]>();

// Socket instance
let socket: Socket | null = null;
let heartbeatInterval: number | null = null;
let eventProcessingInterval: number | null = null;

// Configuration
const config = {
  heartbeatInterval: 10000, // Увеличиваем с 5000ms до 10000ms
  eventProcessingInterval: 500, // Увеличиваем с 100ms до 500ms
  maxPendingEvents: 50, // Уменьшаем с 100 до 50
  eventRetryAttempts: 3,
  eventRetryDelay: 1000
};

/**
 * Initialize WebSocket connection with orchestration
 */
export function initWSOrchestration(): Socket {
  if (socket) return socket;

  socket = io('/', {
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: maxReconnectAttempts,
    reconnectionDelay: reconnectDelay.value,
    reconnectionDelayMax: maxReconnectDelay,
    timeout: 20000,
    forceNew: false
  });

  setupConnectionHandlers();
  setupEventProcessing();
  startHeartbeat();

  return socket;
}

/**
 * Setup connection event handlers
 */
function setupConnectionHandlers() {
  if (!socket) return;

  // Connection events
  socket.on('connect', () => {
    console.log('WebSocket connected');
    isConnected.value = true;
    isReconnecting.value = false;
    reconnectAttempts.value = 0;
    reconnectDelay.value = 1000;
    lastError.value = null;
    
    updateConnectionState('connected');
    processPendingEvents();
  });

  socket.on('disconnect', (reason) => {
    console.log('WebSocket disconnected:', reason);
    isConnected.value = false;
    lastError.value = reason;
    updateConnectionState('disconnected');
  });

  socket.on('connect_error', (error) => {
    console.error('WebSocket connection error:', error);
    lastError.value = error.message;
    updateConnectionState('failed');
  });

  // Enhanced reconnection with error handling
  const reconnectionHandler = createWSReconnectionHandler(() => {
    // Reconnection logic
    isReconnecting.value = true;
    reconnectAttempts.value = reconnectionHandler.isReconnecting() ? reconnectAttempts.value + 1 : 1;
    updateConnectionState('reconnecting', { 
      attempt: reconnectAttempts.value, 
      maxAttempts: maxReconnectAttempts 
    });
    
    // Emit retry attempt event for UI feedback
    window.dispatchEvent(new CustomEvent('wsRetryAttempt', {
      detail: {
        context: {
          operation: 'websocket-reconnect',
          timestamp: Date.now(),
          retryCount: reconnectAttempts.value,
        },
        attempt: reconnectAttempts.value,
        error: lastError.value || 'Connection lost',
      }
    }));
  }, {
    operation: 'websocket-reconnect',
    timestamp: Date.now(),
    retryCount: 0,
  });

  socket.io.on('reconnect_attempt', (attemptNumber) => {
    console.log(`Reconnection attempt ${attemptNumber}/${maxReconnectAttempts}`);
    reconnectAttempts.value = attemptNumber;
    reconnectionHandler.start();
  });

  socket.io.on('reconnect', () => {
    console.log('WebSocket reconnected successfully');
    isReconnecting.value = false;
    reconnectAttempts.value = 0;
    reconnectDelay.value = 1000;
    lastError.value = null;
    updateConnectionState('connected');
    processPendingEvents();
    
    // Stop reconnection handler
    reconnectionHandler.stop();
    
    // Emit success event
    window.dispatchEvent(new CustomEvent('wsReconnected', {
      detail: {
        context: {
          operation: 'websocket-reconnect',
          timestamp: Date.now(),
          retryCount: 0,
        },
        attempt: reconnectAttempts.value,
      }
    }));
    
    // Attempt to recover room state after reconnection
    recoverRoomState();
  });

  socket.io.on('reconnect_error', (error) => {
    console.warn('Reconnection error:', error);
    lastError.value = error.message;
    // Exponential backoff is handled by the reconnection handler
  });

  socket.io.on('reconnect_failed', () => {
    console.error('Failed to reconnect after maximum attempts');
    isReconnecting.value = false;
    reconnectAttempts.value = 0;
    lastError.value = 'Maximum reconnection attempts exceeded';
    updateConnectionState('failed');
    
    // Emit failure event
    window.dispatchEvent(new CustomEvent('wsReconnectFailed', {
      detail: {
        context: {
          operation: 'websocket-reconnect',
          timestamp: Date.now(),
          retryCount: maxReconnectAttempts,
        },
        finalError: new Error(lastError.value),
      }
    }));
  });

  // Time synchronization
  socket.on('meta:time', (payload: { serverTime: number }) => {
    const t1 = Date.now();
    const serverTime = payload?.serverTime ?? t1;
    const skew = serverTime - t1;
    setServerTimeOffset(skew);
    addSyncSample(skew);
  });

  // Round events
  socket.on('round:start', (data) => {
    handleEvent({
      type: 'round:start',
      timestamp: Date.now(),
      eventId: generateEventId(),
      roomId: data.roomId || 'unknown',
      data
    });
  });

  socket.on('round:tick', (data) => {
    handleEvent({
      type: 'round:tick',
      timestamp: Date.now(),
      eventId: generateEventId(),
      roomId: data.roomId || 'unknown',
      data: {
        ...data,
        progress: data.totalMs ? (data.totalMs - data.remainingMs) / data.totalMs : 0
      }
    });
  });

  socket.on('round:result', (data) => {
    handleEvent({
      type: 'round:result',
      timestamp: Date.now(),
      eventId: generateEventId(),
      roomId: data.roomId || 'unknown',
      data
    });
  });

  // Media events
  socket.on('media:prefetch', (data) => {
    handleEvent({
      type: 'media:prefetch',
      timestamp: Date.now(),
      eventId: generateEventId(),
      roomId: data.roomId || 'unknown',
      data
    });
  });

  socket.on('media:play', (data) => {
    handleEvent({
      type: 'media:play',
      timestamp: Date.now(),
      eventId: generateEventId(),
      roomId: data.roomId || 'unknown',
      data
    });
  });

  socket.on('media:stop', (data) => {
    handleEvent({
      type: 'media:stop',
      timestamp: Date.now(),
      eventId: generateEventId(),
      roomId: data.roomId || 'unknown',
      data
    });
  });

  // Error events
  socket.on('error', (error) => {
    handleEvent({
      type: 'ws:error',
      timestamp: Date.now(),
      eventId: generateEventId(),
      roomId: 'system',
      data: {
        error: error.message || 'Unknown error',
        code: error.code || 'UNKNOWN',
        recoverable: true
      }
    });
  });
}

/**
 * Setup event processing system
 */
function setupEventProcessing() {
  eventProcessingInterval = setInterval(() => {
    processEventQueue();
  }, config.eventProcessingInterval);
}

/**
 * Start heartbeat for connection monitoring
 */
function startHeartbeat() {
  heartbeatInterval = setInterval(() => {
    if (socket?.connected) {
      socket.emit('ping', { timestamp: Date.now() });
    }
  }, config.heartbeatInterval);
}

/**
 * Handle incoming events
 */
function handleEvent(event: WSEvent) {
  console.log('🔔 WebSocket event received:', event.type, event);
  
  // Validate event structure
  if (!validateEvent(event)) {
    console.warn('Invalid event received:', event);
    return;
  }

  // Add to processing queue
  const eventType = event.type;
  if (!eventQueue.has(eventType)) {
    eventQueue.set(eventType, []);
  }
  
  const queue = eventQueue.get(eventType)!;
  queue.push(event);
  
  // Limit queue size
  if (queue.length > config.maxPendingEvents) {
    queue.shift(); // Remove oldest event
  }

  // Update orchestration state
  updateOrchestrationState(event);
  
  console.log(`📥 Event queued: ${eventType}, queue size: ${queue.length}`);
}

/**
 * Process event queue
 */
function processEventQueue() {
  for (const [eventType, events] of eventQueue) {
    if (events.length === 0) continue;

    const listeners = eventListeners.get(eventType) || [];
    console.log(`🔄 Processing ${events.length} events of type ${eventType}, ${listeners.length} listeners`);
    
    if (listeners.length === 0) {
      console.warn(`⚠️ No listeners for event type: ${eventType}`);
      continue;
    }

    // Sort listeners by priority (higher first)
    const sortedListeners = listeners.sort((a, b) => (b.priority || EventPriority.NORMAL) - (a.priority || EventPriority.NORMAL));

    for (const event of events) {
      for (const listener of sortedListeners) {
        try {
          console.log(`🎯 Executing handler for ${eventType}:`, listener);
          if (listener.once) {
            // Remove one-time listeners
            removeEventListener(eventType as any, listener.handler);
          }
          listener.handler(event as any);
          console.log(`✅ Handler executed successfully for ${eventType}`);
        } catch (error) {
          console.error(`❌ Error in event handler for ${eventType}:`, error);
        }
      }
    }

    // Clear processed events
    eventQueue.set(eventType, []);
  }
}

/**
 * Process pending events after reconnection
 */
function processPendingEvents() {
  for (const [, events] of pendingEvents) {
    for (const event of events) {
      handleEvent(event);
    }
  }
  pendingEvents.clear();
}

/**
 * Add event listener
 */
export function addEventListener<T extends WSEvent>(
  eventType: T['type'],
  handler: WSEventHandler<T>,
  config: Partial<EventListenerConfig> = {}
): void {
  const eventConfig: EventListenerConfig = {
    event: eventType,
    handler: handler as WSEventHandler,
    once: false,
    priority: EventPriority.NORMAL,
    ...config
  };

  if (!eventListeners.has(eventType)) {
    eventListeners.set(eventType, []);
  }

  eventListeners.get(eventType)!.push(eventConfig);
}

/**
 * Remove event listener
 */
export function removeEventListener(
  eventType: WSEvent['type'],
  handler: WSEventHandler
): void {
  const listeners = eventListeners.get(eventType);
  if (!listeners) {
    return;
  }

  const index = listeners.findIndex((listener) => listener.handler === handler);
  if (index !== -1) {
    listeners.splice(index, 1);
  }

  if (listeners.length === 0) {
    eventListeners.delete(eventType);
  }
}
/**
 * Emit event to server
 */
export function emitEvent<T = any>(
  eventName: string,
  data: T,
  ack?: (response: any) => void
): Promise<any> {
  return new Promise((resolve, reject) => {
    if (!socket?.connected) {
      const error = new Error('Socket not connected');
      reject(error);
      return;
    }

    socket.emit(eventName, data, (response: any) => {
      if (ack) ack(response);
      if (response?.ok) {
        resolve(response);
      } else {
        reject(new Error(response?.error || 'Event failed'));
      }
    });
  });
}

/**
 * Round orchestration methods
 */
export const roundOrchestration = {
  async startRound(params: {
    roomId: string;
    round: {
      type: string;
      payload?: Record<string, unknown>;
      durationMs: number;
      questionId?: string;
    };
  }): Promise<{ roundId: string; matchId: string; endAtMs: number }> {
    return emitEvent('round:start', params);
  },

  async submitAnswer(params: {
    roomId: string;
    roundId: string;
    teamId: string;
    submission: Record<string, unknown>;
  }): Promise<AnswerSubmitResponse> {
    return emitEvent('answer:submit', {
      ...params,
      clientTime: Date.now()
    });
  },

  async finishRound(roundId: string): Promise<void> {
    return emitEvent('round:finish', roundId);
  }
};

/**
 * Media orchestration methods
 */
export const mediaOrchestration = {
  async prefetchMedia(params: {
    roomId: string;
    clipId: string;
    url: string;
    mediaType: 'audio' | 'video';
    priority?: 'high' | 'normal' | 'low';
  }): Promise<void> {
    return emitEvent('media:prefetch', {
      ...params,
      priority: params.priority || 'normal'
    });
  },

  async playMedia(params: {
    roomId: string;
    clipId: string;
    url: string;
    serverTimeMs: number;
    syncRequired?: boolean;
  }): Promise<void> {
    return emitEvent('media:play', {
      ...params,
      syncRequired: params.syncRequired ?? true
    });
  },

  async stopMedia(params: {
    roomId: string;
    reason: 'round_end' | 'manual' | 'error' | 'timeout';
    clipId?: string;
  }): Promise<void> {
    return emitEvent('media:stop', params);
  }
};

/**
 * Update connection state
 */
function updateConnectionState(
  state: 'connecting' | 'connected' | 'reconnecting' | 'disconnected' | 'failed',
  data?: { attempt?: number; maxAttempts?: number; nextRetry?: number }
) {
  orchestrationState.connectionState = {
    isConnected: state === 'connected',
    isReconnecting: state === 'reconnecting',
    lastError: state === 'failed' ? lastError.value : null,
    reconnectAttempts: reconnectAttempts.value
  };

  // Emit connection state event
  handleEvent({
    type: 'connection:state',
    timestamp: Date.now(),
    eventId: generateEventId(),
    roomId: 'system',
    data: {
      state,
      ...data
    }
  });
}

/**
 * Log event for debugging and monitoring
 */
function logEvent(type: string, data: any) {
  const event = {
    timestamp: Date.now(),
    type,
    data
  };
  
  console.log('🔔 Orchestration Event:', event);
  
  // Store in orchestration state for debugging
  if (!orchestrationState.eventLog) {
    orchestrationState.eventLog = [];
  }
  
  orchestrationState.eventLog.push(event);
  
  // Limit log size
  if (orchestrationState.eventLog.length > 100) {
    orchestrationState.eventLog.shift();
  }
}

/**
 * Recover room state after reconnection
 */
async function recoverRoomState() {
  const stored = getStoredRoomState();
  if (!stored || !socket) return;
  
  try {
    console.log('Attempting to recover room state in orchestration...', {
      roomCode: stored.roomCode,
      membershipId: stored.membershipId,
      participantId: stored.participantId
    });
    
    // Emit room:recover event to server with timeout
    const recoveryTimeout = setTimeout(() => {
      console.warn('Room recovery timeout in orchestration - clearing stored state');
      clearStoredRoomState();
    }, 10000); // 10 second timeout

    socket.emit('room:recover', {
      roomCode: stored.roomCode,
      membershipId: stored.membershipId,
      participantId: stored.participantId
    }, (response: any) => {
      clearTimeout(recoveryTimeout);
      
      if (response?.ok) {
        console.log('Room state recovered successfully in orchestration');
        // The server will send room:update and other necessary events
        logEvent('room:recovered', {
          roomCode: stored.roomCode,
          membershipId: stored.membershipId,
          participantId: stored.participantId
        });
      } else {
        console.warn('Failed to recover room state in orchestration:', response?.error);
        // Clear stored state if recovery fails
        clearStoredRoomState();
        logEvent('room:recovery_failed', {
          error: response?.error,
          roomCode: stored.roomCode
        });
      }
    });
  } catch (error) {
    console.error('Error during room state recovery in orchestration:', error);
    clearStoredRoomState();
    logEvent('room:recovery_error', {
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Update orchestration state based on events
 */
function updateOrchestrationState(event: WSEvent) {
  switch (event.type) {
    case 'round:start':
      orchestrationState.activeRound = {
        roundId: event.data.roundId,
        matchId: event.data.matchId,
        type: event.data.roundType,
        endAtMs: event.data.endAtMs,
        remainingMs: event.data.totalMs,
        isActive: true
      };
      break;

    case 'round:tick':
      if (orchestrationState.activeRound?.roundId === event.data.roundId) {
        orchestrationState.activeRound.remainingMs = event.data.remainingMs;
      }
      break;

    case 'round:result':
      if (orchestrationState.activeRound?.roundId === event.data.roundId) {
        orchestrationState.activeRound.isActive = false;
      }
      break;

    case 'media:play':
      orchestrationState.mediaState = {
        currentClip: event.data.clipId,
        isPlaying: true,
        syncRequired: false
      };
      break;

    case 'media:stop':
      orchestrationState.mediaState = {
        currentClip: null,
        isPlaying: false,
        syncRequired: false
      };
      break;
  }
}

/**
 * Validate event structure
 */
function validateEvent(event: WSEvent): boolean {
  // Basic validation - can be extended with schema validation
  return !!(event.type && event.timestamp && event.eventId && event.data);
}

/**
 * Generate unique event ID
 */
function generateEventId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Get current orchestration state
 */
export function getOrchestrationState(): Readonly<RoundOrchestrationState> {
  return orchestrationState;
}

/**
 * Check if connection is healthy
 */
export function isConnectionHealthy(): boolean {
  return isConnected.value && !isReconnecting.value && !lastError.value;
}

/**
 * Force reconnection
 */
export function forceReconnect(): void {
  if (socket) {
    socket.disconnect();
    socket.connect();
  }
}

/**
 * Cleanup resources
 */
export function cleanupOrchestration(): void {
  if (heartbeatInterval) {
    clearInterval(heartbeatInterval);
    heartbeatInterval = null;
  }
  
  if (eventProcessingInterval) {
    clearInterval(eventProcessingInterval);
    eventProcessingInterval = null;
  }
  
  if (socket) {
    socket.disconnect();
    socket = null;
  }
  
  eventListeners.clear();
  pendingEvents.clear();
  eventQueue.clear();
}

// Auto-cleanup on unmount
onUnmounted(() => {
  cleanupOrchestration();
});

// Export reactive state
export {
  isConnected,
  isReconnecting,
  lastError,
  reconnectAttempts,
  orchestrationState
};




