import { ref, onUnmounted } from 'vue';
import { io, Socket } from 'socket.io-client';
import { setServerTimeOffset, addSyncSample, needsResync, getServerTime } from './time';
import { retryWithBackoff } from './error-handling';
import { reportError, ErrorSeverity, ErrorCategory } from './error-monitoring';

let socket: Socket | null = null;
const isReconnecting = ref(false);
const serverSkewMs = ref(0);
const timeSyncSamples: number[] = [];
const maxTimeSyncSamples = 10;
let fastResyncInProgress = false;

// Reconnection state
const reconnectAttempts = ref(0);
const maxReconnectAttempts = 5;
const reconnectDelay = ref(1000); // Start with 1 second
const maxReconnectDelay = 30000; // Max 30 seconds
const lastError = ref<string | null>(null);
const roomState = ref<{
  roomCode: string | null;
  membershipId: string | null;
  participantId: string | null;
}>({
  roomCode: null,
  membershipId: null,
  participantId: null
});

// Connection health monitoring
const lastPingTime = ref<number | null>(null);
const connectionHealth = ref<'healthy' | 'degraded' | 'unhealthy'>('healthy');
const healthCheckInterval = ref<number | null>(null);

// Store reconnection state in localStorage
const RECONNECT_STORAGE_KEY = 'erudit-reconnect-state';

function bindCommonHandlers(instance: Socket) {
  instance.io.on('reconnect_attempt', (attemptNumber: number) => {
    isReconnecting.value = true;
    reconnectAttempts.value = attemptNumber;
    lastError.value = null; // Clear previous error on new attempt
    console.log(`Reconnection attempt ${attemptNumber}/${maxReconnectAttempts}`);
  });
  
  instance.io.on('reconnect', () => {
    isReconnecting.value = false;
    reconnectAttempts.value = 0;
    reconnectDelay.value = 1000; // Reset delay
    lastError.value = null; // Clear any previous error
    connectionHealth.value = 'healthy';
    console.log('Successfully reconnected');
    
    // Start health monitoring
    startHealthMonitoring();
    
    // Attempt to recover room state
    recoverRoomState();
  });
  
  instance.io.on('reconnect_error', (error: Error) => {
    console.warn('Reconnection error:', error);
    lastError.value = `Reconnection failed: ${error.message}`;
    // Exponential backoff
    reconnectDelay.value = Math.min(reconnectDelay.value * 2, maxReconnectDelay);
  });
  
  instance.io.on('reconnect_failed', () => {
    isReconnecting.value = false;
    reconnectAttempts.value = 0;
    connectionHealth.value = 'unhealthy';
    console.error('Failed to reconnect after maximum attempts');
    // Clear stored state after failed reconnection
    clearStoredRoomState();
    // Show user-friendly error message
    lastError.value = 'Failed to reconnect. Please refresh the page.';
  });
  
  instance.on('connect', () => {
    console.log('Socket connected');
    connectionHealth.value = 'healthy';
    lastPingTime.value = Date.now();
    startHealthMonitoring();
  });
  
  instance.on('disconnect', (reason: string) => {
    console.log('Socket disconnected:', reason);
    connectionHealth.value = 'unhealthy';
    stopHealthMonitoring();
    
    // If it's not a manual disconnect, start reconnection process
    if (reason !== 'io client disconnect') {
      isReconnecting.value = true;
    }
  });
  
  instance.on('meta:time', (payload: { serverTime: number }) => {
    const t1 = Date.now();
    const serverTime = payload?.serverTime ?? t1;
    const skew = serverTime - t1;
    serverSkewMs.value = skew;
    setServerTimeOffset(skew);
    lastPingTime.value = t1;
    connectionHealth.value = 'healthy';
  });
}

// Health monitoring functions
function startHealthMonitoring() {
  if (healthCheckInterval.value) {
    clearInterval(healthCheckInterval.value);
  }
  
  healthCheckInterval.value = setInterval(() => {
    if (!socket || !socket.connected) {
      connectionHealth.value = 'unhealthy';
      return;
    }
    
    const now = Date.now();
    const timeSinceLastPing = lastPingTime.value ? now - lastPingTime.value : Infinity;
    
    if (timeSinceLastPing > 10000) { // 10 seconds without ping
      connectionHealth.value = 'unhealthy';
      console.warn('Connection appears unhealthy, no ping received for', timeSinceLastPing, 'ms');
    } else if (timeSinceLastPing > 5000) { // 5 seconds without ping
      connectionHealth.value = 'degraded';
    } else {
      connectionHealth.value = 'healthy';
    }
  }, 2000); // Check every 2 seconds
}

function stopHealthMonitoring() {
  if (healthCheckInterval.value) {
    clearInterval(healthCheckInterval.value);
    healthCheckInterval.value = null;
  }
}

// Room state management functions
export function storeRoomState(roomCode: string, membershipId: string, participantId: string) {
  const state = { roomCode, membershipId, participantId, timestamp: Date.now() };
  localStorage.setItem(RECONNECT_STORAGE_KEY, JSON.stringify(state));
  roomState.value = { roomCode, membershipId, participantId };
}

export function clearStoredRoomState() {
  localStorage.removeItem(RECONNECT_STORAGE_KEY);
  roomState.value = { roomCode: null, membershipId: null, participantId: null };
}

export function getStoredRoomState() {
  try {
    const stored = localStorage.getItem(RECONNECT_STORAGE_KEY);
    if (!stored) return null;
    
    const state = JSON.parse(stored);
    // Check if state is not too old (1 hour)
    if (Date.now() - state.timestamp > 60 * 60 * 1000) {
      clearStoredRoomState();
      return null;
    }
    
    return state;
  } catch (error) {
    console.warn('Failed to parse stored room state:', error);
    clearStoredRoomState();
    return null;
  }
}

async function recoverRoomState() {
  const stored = getStoredRoomState();
  if (!stored || !socket) return;
  
  try {
    console.log('Attempting to recover room state...', {
      roomCode: stored.roomCode,
      membershipId: stored.membershipId,
      participantId: stored.participantId
    });
    
    // Emit room:recover event to server with timeout
    const recoveryTimeout = setTimeout(() => {
      console.warn('Room recovery timeout - clearing stored state');
      clearStoredRoomState();
    }, 10000); // 10 second timeout

    socket.emit('room:recover', {
      roomCode: stored.roomCode,
      membershipId: stored.membershipId,
      participantId: stored.participantId
    }, (response: any) => {
      clearTimeout(recoveryTimeout);
      
      if (response?.ok) {
        console.log('Room state recovered successfully');
        // The server will send room:update and other necessary events
      } else {
        console.warn('Failed to recover room state:', response?.error);
        // Clear stored state if recovery fails
        clearStoredRoomState();
      }
    });
  } catch (error) {
    console.error('Error during room state recovery:', error);
    clearStoredRoomState();
  }
}

export function initWS(): Socket {
  if (!socket) {
    socket = io('/', { 
      autoConnect: true, 
      reconnection: true,
      reconnectionAttempts: maxReconnectAttempts,
      reconnectionDelay: reconnectDelay.value,
      reconnectionDelayMax: maxReconnectDelay,
      timeout: 20000,
      forceNew: false
    });
    bindCommonHandlers(socket);
    
    // Try to recover room state on initial connection
    socket.on('connect', () => {
      const stored = getStoredRoomState();
      if (stored) {
        roomState.value = {
          roomCode: stored.roomCode,
          membershipId: stored.membershipId,
          participantId: stored.participantId
        };
        recoverRoomState();
      }
    });
  }
  return socket as Socket;
}

export function useWS(): { 
  socket: Socket; 
  isReconnecting: typeof isReconnecting; 
  serverSkewMs: typeof serverSkewMs;
  reconnectAttempts: typeof reconnectAttempts;
  roomState: typeof roomState;
  lastError: typeof lastError;
  connectionHealth: typeof connectionHealth;
} {
  const s = initWS();
  onUnmounted(() => {
    /* keep singleton */
  });
  return { 
    socket: s, 
    isReconnecting, 
    serverSkewMs,
    reconnectAttempts,
    roomState,
    lastError,
    connectionHealth
  };
}

export function serverNow(): number {
  return getServerTime();
}

export function startTimeSync(): void {
  if (!socket) return;
  
  const syncInterval = setInterval(() => {
    if (!socket) {
      clearInterval(syncInterval);
      return;
    }
    
    const clientTime = Date.now();
    socket.emit('time:ping', { clientTime }, (response: { serverTime: number; rtt: number }) => {
      const rtt = Date.now() - clientTime;
      const offset = (response.serverTime - clientTime) - (rtt / 2);
      
      timeSyncSamples.push(offset);
      if (timeSyncSamples.length > maxTimeSyncSamples) {
        timeSyncSamples.shift();
      }
      
      // Calculate median offset
      const sorted = [...timeSyncSamples].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      const medianOffset = sorted.length % 2 === 0 
        ? (sorted[mid - 1] + sorted[mid]) / 2 
        : sorted[mid];
      
      serverSkewMs.value = medianOffset;
      addSyncSample(medianOffset);
    });
  }, 2000); // Sync every 2 seconds
}

export function needsTimeResync(): boolean {
  if (timeSyncSamples.length < 3) return true;
  
  const recent = timeSyncSamples.slice(-3);
  const avgOffset = recent.reduce((a, b) => a + b, 0) / recent.length;
  return Math.abs(avgOffset) > 60; // More than 60ms drift
}

export function isTimeSyncStable(): boolean {
  if (timeSyncSamples.length < 3) return false;
  
  const recent = timeSyncSamples.slice(-3);
  const variance = recent.reduce((sum, offset) => {
    const mean = recent.reduce((a, b) => a + b, 0) / recent.length;
    return sum + Math.pow(offset - mean, 2);
  }, 0) / recent.length;
  
  return variance < 100; // Less than 100ms variance
}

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
    
    // Log synchronization quality
    const variance = calculateOffsetVariance(offsets);
    console.log(`Sync quality - variance: ${variance.toFixed(2)}ms, median: ${medianOffset.toFixed(2)}ms`);
    
    return duration;
  } catch (error) {
    console.warn('Fast resync failed:', error);
    return 0;
  } finally {
    fastResyncInProgress = false;
  }
}

function calculateOffsetVariance(offsets: number[]): number {
  if (offsets.length === 0) return 0;
  const mean = offsets.reduce((a, b) => a + b, 0) / offsets.length;
  const squaredDiffs = offsets.map(offset => Math.pow(offset - mean, 2));
  return squaredDiffs.reduce((a, b) => a + b, 0) / offsets.length;
}

export function shouldResyncBeforeMedia(): boolean {
  return needsResync() && !fastResyncInProgress;
}

// Round orchestration helpers
export function emitRoundStart(_roomId: string, round: {
  type: string;
  payload?: Record<string, unknown>;
  durationMs: number;
  questionId?: string;
}): Promise<{ roundId: string; matchId: string; endAtMs: number }> {
  return retryWithBackoff(
    () => new Promise<{ roundId: string; matchId: string; endAtMs: number }>((resolve, reject) => {
      if (!socket) {
        const error = new Error('Socket not initialized');
        reportError(error, {
          component: 'ws',
          operation: 'emitRoundStart',
          roomId: _roomId,
        }, ErrorSeverity.HIGH, ErrorCategory.WEBSOCKET);
        reject(error);
        return;
      }
      
      // Generate a unique round ID for the client
      const roundId = `R-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      
      // Format payload according to specification
      const payload = {
        questions: round.payload?.questions || [round.payload],
        durationMs: round.durationMs,
        ...round.payload
      };
      
      socket.emit('round:start', { 
        roundId,
        type: round.type,
        payload 
      }, (ack: any) => {
        if (ack?.ok) {
          resolve({ roundId: ack.roundId, matchId: ack.matchId, endAtMs: ack.endAtMs });
        } else {
          const error = new Error(ack?.error || 'Failed to start round');
          reportError(error, {
            component: 'ws',
            operation: 'emitRoundStart',
            roomId: _roomId,
            roundId,
          }, ErrorSeverity.MEDIUM, ErrorCategory.WEBSOCKET);
          reject(error);
        }
      });
    }),
    {
      operation: 'emitRoundStart',
      component: 'ws',
      roomId: _roomId,
      timestamp: Date.now(),
      retryCount: 0,
    },
    {
      maxAttempts: 3,
      baseDelay: 1000,
      maxDelay: 5000,
    }
  );
}

export function emitAnswerSubmit(roomId: string, roundId: string, teamId: string, submission: Record<string, unknown>): Promise<{ correct: boolean; scoreDelta: number; answerId: string }> {
  return retryWithBackoff(
    () => new Promise<{ correct: boolean; scoreDelta: number; answerId: string }>((resolve, reject) => {
      if (!socket) {
        const error = new Error('Socket not initialized');
        reportError(error, {
          component: 'ws',
          operation: 'emitAnswerSubmit',
          roomId,
          roundId,
        }, ErrorSeverity.HIGH, ErrorCategory.WEBSOCKET);
        reject(error);
        return;
      }
      
      socket.emit('answer:submit', { roomId, roundId, teamId, submission }, (ack: any) => {
        if (ack?.ok) {
          resolve({ correct: ack.correct, scoreDelta: ack.scoreDelta, answerId: ack.answerId });
        } else {
          const error = new Error(ack?.error || 'Failed to submit answer');
          reportError(error, {
            component: 'ws',
            operation: 'emitAnswerSubmit',
            roomId,
            roundId,
          }, ErrorSeverity.MEDIUM, ErrorCategory.WEBSOCKET);
          reject(error);
        }
      });
    }),
    {
      operation: 'emitAnswerSubmit',
      component: 'ws',
      roomId,
      roundId,
      timestamp: Date.now(),
      retryCount: 0,
    },
    {
      maxAttempts: 3,
      baseDelay: 1000,
      maxDelay: 5000,
    }
  );
}

export function emitRoundFinish(roundId: string): Promise<void> {
  return retryWithBackoff(
    () => new Promise<void>((resolve, reject) => {
      if (!socket) {
        const error = new Error('Socket not initialized');
        reportError(error, {
          component: 'ws',
          operation: 'emitRoundFinish',
          roundId,
        }, ErrorSeverity.HIGH, ErrorCategory.WEBSOCKET);
        reject(error);
        return;
      }
      
      socket.emit('round:finish', roundId, (ack: any) => {
        if (ack?.ok) {
          resolve();
        } else {
          const error = new Error(ack?.error || 'Failed to finish round');
          reportError(error, {
            component: 'ws',
            operation: 'emitRoundFinish',
            roundId,
          }, ErrorSeverity.MEDIUM, ErrorCategory.WEBSOCKET);
          reject(error);
        }
      });
    }),
    {
      operation: 'emitRoundFinish',
      component: 'ws',
      roundId,
      timestamp: Date.now(),
      retryCount: 0,
    },
    {
      maxAttempts: 3,
      baseDelay: 1000,
      maxDelay: 5000,
    }
  );
}

// Event listener helpers
export function onRoundTick(callback: (data: { remainingMs: number; endAtMs: number; serverTime: number }) => void) {
  if (socket) {
    socket.on('round:tick', callback);
  }
}

export function onRoundStart(callback: (data: { roundId: string; matchId: string; type: string; payload: Record<string, unknown>; endAtMs: number; totalMs: number }) => void) {
  if (socket) {
    socket.on('round:start', callback);
  }
}

export function onRoundResult(callback: (data: { roundId: string; matchId: string; teams: Array<{ id: string; name: string; score: number; color?: string }>; details?: Record<string, unknown> }) => void) {
  if (socket) {
    socket.on('round:result', callback);
  }
}

export function onMatchScore(callback: (data: { teamId: string; scoreDelta: number }) => void) {
  if (socket) {
    socket.on('match:score', callback);
  }
}
