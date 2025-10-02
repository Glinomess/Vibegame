/**
 * Enhanced Round Store with WebSocket Orchestration
 * 
 * Provides resilient round management with proper event handling,
 * state recovery, and comprehensive logging.
 */

import { defineStore } from 'pinia';
import { ref } from 'vue';
import { 
  initWSOrchestration, 
  addEventListener, 
  roundOrchestration,
  isConnectionHealthy
} from '@/utils/ws-orchestration';
import type { 
  RoundStartEvent, 
  RoundTickEvent, 
  RoundResultEvent, 
  ConnectionStateEvent, 
  WSErrorEvent 
} from '@/types/ws-events';
import { useRoomStore } from './room';
import { useMediaStore } from './media';
import { useScoreStore } from './score';
import { trackRoundStarted, trackAnswerSubmitted } from '@/utils/analytics';
import { trackFunnelResults, trackFunnelGame } from '@/utils/funnel';
import type { WSEvent } from '@/types/ws-events';
import { EventPriority } from '@/types/ws-events';
import { updateRoundContext } from '@/utils/sentry';

interface ActiveRound {
  id: string;
  matchId: string;
  type: string;
  payload: Record<string, unknown> | null;
  endAtMs: number | null;
  totalMs: number | null;
  isActive: boolean;
  progress: number; // 0-1
}

interface RoundResultTeam {
  id: string;
  name: string;
  score: number;
  color?: string | null;
}

interface RoundResultState {
  roundId: string;
  matchId: string;
  teams: RoundResultTeam[];
  details?: Record<string, unknown> | null;
}

interface RoundState {
  active: ActiveRound | null;
  remainingMs: number;
  results: RoundResultState | null;
  isSubmitting: boolean;
  submitError: string | null;
  isStarting: boolean;
  startError: string | null;
  connectionHealthy: boolean;
  lastEventTime: number | null;
  eventLog: Array<{
    timestamp: number;
    type: string;
    data: any;
  }>;
}

// Event logging
// const eventLog = ref<Array<{ timestamp: number; type: string; data: any }>>([]);
const maxEventLogSize = 100;

// Round state
const state = ref<RoundState>({
  active: null,
  remainingMs: 0,
  results: null,
  isSubmitting: false,
  submitError: null,
  isStarting: false,
  startError: null,
  connectionHealthy: false,
  lastEventTime: null,
  eventLog: []
});

let wsHandlersBound = false;
let ticker: ReturnType<typeof setInterval> | null = null;

export const useRoundOrchestratedStore = defineStore('roundOrchestrated', {
  state: () => state.value,
  
  getters: {
    isRoundActive: (state) => !!state.active?.isActive,
    roundProgress: (state) => state.active?.progress || 0,
    timeRemaining: (state) => Math.max(0, state.remainingMs),
    canSubmitAnswer: (state) => !!state.active?.isActive && !state.isSubmitting && state.connectionHealthy,
    connectionStatus: (state) => ({
      healthy: state.connectionHealthy,
      lastEvent: state.lastEventTime,
      eventCount: state.eventLog.length
    })
  },

  actions: {
    /**
     * Initialize the store and bind WebSocket handlers
     */
    async initialize() {
      if (wsHandlersBound) return;

      // Initialize WebSocket orchestration
      initWSOrchestration();
      
      // Bind high-priority event handlers
      this.bindEventHandlers();
      
      // Start monitoring connection health
      this.startHealthMonitoring();
      
      wsHandlersBound = true;
    },

    /**
     * Bind WebSocket event handlers with proper priority
     */
    bindEventHandlers() {
      // Round start event - highest priority
      addEventListener('round:start', (event: RoundStartEvent) => {
        this.handleRoundStart(event);
      }, { priority: EventPriority.HIGH });

      // Round tick event - high priority for real-time updates
      addEventListener('round:tick', (event: RoundTickEvent) => {
        this.handleRoundTick(event);
      }, { priority: EventPriority.HIGH });

      // Round result event - high priority
      addEventListener('round:result', (event: RoundResultEvent) => {
        this.handleRoundResult(event);
      }, { priority: EventPriority.HIGH });

      // Connection state events - critical priority
      addEventListener('connection:state', (event: ConnectionStateEvent) => {
        this.handleConnectionState(event);
      }, { priority: EventPriority.CRITICAL });

      // Error events - critical priority
      addEventListener('ws:error', (event: WSErrorEvent) => {
        this.handleError(event);
      }, { priority: EventPriority.CRITICAL });
    },

    /**
     * Start health monitoring
     */
    startHealthMonitoring() {
      setInterval(() => {
        this.connectionHealthy = isConnectionHealthy();
        this.updateLastEventTime();
      }, 1000);
    },

    /**
     * Handle round start event
     */
    handleRoundStart(event: WSEvent & { type: 'round:start' }) {
      this.logWSEvent('round:start', event.data, {
        eventId: event.eventId,
        roomId: event.roomId,
        timestamp: event.timestamp
      });
      
      const mediaStore = useMediaStore();
      const roomStore = useRoomStore();
      
      // Stop any existing media
      if (event.data.roundType !== 'MELODY') {
        mediaStore.handleStop();
      }
      
      // Reset state
      this.results = null;
      this.submitError = null;
      
      // Set active round
      this.active = {
        id: event.data.roundId,
        matchId: event.data.matchId,
        type: event.data.roundType,
        payload: event.data.payload ?? null,
        endAtMs: event.data.endAtMs ?? null,
        totalMs: event.data.totalMs ?? null,
        isActive: true,
        progress: 0
      };
      
      // Start local timer
      this.startLocalTimer(event.data.endAtMs, event.data.totalMs);
      
      // Track analytics
      if (roomStore.room) {
        trackRoundStarted({
          room_id: roomStore.room.id,
          room_code: roomStore.room.code,
          round_id: event.data.roundId,
          match_id: event.data.matchId,
          round_type: event.data.roundType,
          duration_ms: event.data.totalMs || 0,
          question_id: event.data.questionId,
        });
        
        trackFunnelGame({
          room_id: roomStore.room.id,
          room_code: roomStore.room.code,
          round_id: event.data.roundId,
          match_id: event.data.matchId,
          round_type: event.data.roundType,
          duration_ms: event.data.totalMs || 0,
        });
      }
      
      // Update Sentry context with round information
      updateRoundContext(event.data.roundType);
    },

    /**
     * Handle round tick event
     */
    handleRoundTick(event: WSEvent & { type: 'round:tick' }) {
      this.logWSEvent('round:tick', event.data, {
        eventId: event.eventId,
        roomId: event.roomId,
        timestamp: event.timestamp
      });
      
      if (this.active?.id === event.data.roundId) {
        this.remainingMs = event.data.remainingMs;
        this.active.progress = event.data.progress;
        
        // Update local timer
        if (ticker) {
          clearInterval(ticker);
        }
        
        if (event.data.remainingMs > 0) {
          ticker = setInterval(() => {
            this.updateRemaining(event.data.endAtMs);
          }, 250);
        } else {
          this.active.isActive = false;
        }
      }
    },

    /**
     * Handle round result event
     */
    handleRoundResult(event: WSEvent & { type: 'round:result' }) {
      this.logWSEvent('round:result', event.data, {
        eventId: event.eventId,
        roomId: event.roomId,
        timestamp: event.timestamp
      });
      
      const mediaStore = useMediaStore();
      const roomStore = useRoomStore();
      
      // Stop media
      mediaStore.handleStop();
      
      // Set results
      this.results = {
        roundId: event.data.roundId,
        matchId: event.data.matchId,
        teams: event.data.teams,
        details: event.data.details ?? null,
      };
      
      // Update active round
      if (this.active?.id === event.data.roundId) {
        this.active.isActive = false;
        this.active.endAtMs = null;
      }
      
      // Clear timer
      if (ticker) {
        clearInterval(ticker);
        ticker = null;
      }
      
      this.remainingMs = 0;
      
      // Track analytics
      if (roomStore.room) {
        trackFunnelResults({
          room_id: roomStore.room.id,
          room_code: roomStore.room.code,
          round_id: event.data.roundId,
          match_id: event.data.matchId,
          round_type: this.active?.type,
          teams_count: event.data.teams.length,
          finished: event.data.details?.finished || false,
        });
      }
    },

    /**
     * Handle connection state changes
     */
    handleConnectionState(event: WSEvent & { type: 'connection:state' }) {
      this.logEvent('connection:state', event.data);
      this.connectionHealthy = event.data.state === 'connected';
    },

    /**
     * Handle WebSocket errors
     */
    handleError(event: WSEvent & { type: 'ws:error' }) {
      this.logEvent('ws:error', event.data);
      console.error('WebSocket error:', event.data);
    },

    /**
     * Start local timer for round countdown
     */
    startLocalTimer(endAtMs: number, totalMs: number) {
      if (ticker) {
        clearInterval(ticker);
      }
      
      this.updateRemaining(endAtMs);
      
      if (totalMs > 0) {
        ticker = setInterval(() => {
          this.updateRemaining(endAtMs);
        }, 1000); // Уменьшаем частоту с 250ms до 1000ms
      }
    },

    /**
     * Update remaining time
     */
    updateRemaining(endAtMs: number) {
      const diff = Math.max(0, endAtMs - Date.now());
      this.remainingMs = diff;
      
      if (this.active) {
        // this.active.remainingMs = diff;
        this.active.progress = this.active.totalMs ? (this.active.totalMs - diff) / this.active.totalMs : 0;
      }
      
      if (diff === 0 && ticker) {
        clearInterval(ticker);
        ticker = null;
        if (this.active) {
          this.active.isActive = false;
        }
      }
    },

    /**
     * Start a new round
     */
    async startRound(input: {
      type: string;
      payload?: Record<string, unknown>;
      durationMs: number;
      questionId?: string;
    }) {
      const roomStore = useRoomStore();
      if (!roomStore.room || !roomStore.me) {
        throw new Error('Нет активной комнаты');
      }
      
      // Ensure initialization
      await this.initialize();
      
      this.isStarting = true;
      this.startError = null;
      
      try {
        const result = await roundOrchestration.startRound({
          roomId: roomStore.room.id,
          round: {
            type: input.type,
            payload: input.payload,
            durationMs: input.durationMs,
            questionId: input.questionId,
          }
        });
        
        this.logEvent('round:start:request', { input, result });
        return result;
      } catch (error: any) {
        this.startError = error?.message ?? 'Не удалось запустить раунд';
        this.logEvent('round:start:error', { error: error.message });
        throw error;
      } finally {
        this.isStarting = false;
      }
    },

    /**
     * Submit an answer
     */
    async submitAnswer(submission: Record<string, unknown>) {
      const roomStore = useRoomStore();
      if (!roomStore.room || !roomStore.me || !this.active) {
        throw new Error('Нет активного раунда');
      }
      if (!roomStore.me.teamId) {
        throw new Error('Ответы доступны только командам');
      }
      
      this.isSubmitting = true;
      this.submitError = null;
      
      try {
        const result = await roundOrchestration.submitAnswer({
          roomId: roomStore.room.id,
          roundId: this.active.id,
          teamId: roomStore.me.teamId,
          submission
        });
        
        this.logEvent('answer:submit:success', { submission, result });
        
        // Update score store
        const scoreStore = useScoreStore();
        scoreStore.apply(roomStore.me.teamId, result.scoreDelta);
        
        // Track analytics
        const team = roomStore.room.teams.find(t => t.id === roomStore.me?.teamId);
        trackAnswerSubmitted({
          room_id: roomStore.room.id,
          room_code: roomStore.room.code,
          round_id: this.active.id,
          match_id: this.active.matchId,
          team_id: roomStore.me?.teamId || '',
          team_name: team?.name || 'Unknown',
          round_type: this.active.type,
          correct: result.correct,
          score_delta: result.scoreDelta,
          elapsed_ms: this.active.totalMs ? this.active.totalMs - this.remainingMs : 0,
        });
        
        return result;
      } catch (error: any) {
        this.submitError = error?.message ?? 'Не удалось отправить ответ';
        this.logEvent('answer:submit:error', { submission, error: error.message });
        throw error;
      } finally {
        this.isSubmitting = false;
      }
    },

    /**
     * Finish current round
     */
    async finishRound(roundId?: string) {
      const roomStore = useRoomStore();
      const activeId = roundId ?? this.active?.id;
      if (!roomStore.room || !activeId) return;
      
      try {
        await roundOrchestration.finishRound(activeId);
        this.logEvent('round:finish:request', { roundId: activeId });
        
        const mediaStore = useMediaStore();
        mediaStore.handleStop();
      } catch (error: any) {
        this.logEvent('round:finish:error', { roundId: activeId, error: error.message });
        throw new Error(error?.message ?? 'Не удалось завершить раунд');
      }
    },

    /**
     * Reset round state
     */
    reset() {
      this.active = null;
      this.remainingMs = 0;
      this.results = null;
      this.isSubmitting = false;
      this.submitError = null;
      this.isStarting = false;
      this.startError = null;
      
      const mediaStore = useMediaStore();
      mediaStore.handleStop();
      
      if (ticker) {
        clearInterval(ticker);
        ticker = null;
      }
    },

    /**
     * Log event for debugging and monitoring
     */
    logEvent(type: string, data: any) {
      const event = {
        timestamp: Date.now(),
        type,
        data,
        sessionId: 'unknown',
        roundId: this.active?.id || null,
        matchId: this.active?.matchId || null
      };
      
      this.eventLog.push(event);
      this.lastEventTime = event.timestamp;
      
      // Log to console for debugging
      console.log('📊 Match Event Log:', {
        type,
        timestamp: new Date(event.timestamp).toISOString(),
        sessionId: 'unknown',
        roundId: this.active?.id,
        matchId: this.active?.matchId,
        data
      });
      
      // Limit log size
      if (this.eventLog.length > maxEventLogSize) {
        this.eventLog.shift();
      }
    },

    /**
     * Log WebSocket event with enhanced context
     */
    logWSEvent(eventType: string, eventData: any, context?: any) {
      const roomStore = useRoomStore();
      const event = {
        timestamp: Date.now(),
        type: `ws:${eventType}`,
        data: eventData,
        context: {
          sessionId: 'unknown',
          roundId: this.active?.id || null,
          matchId: this.active?.matchId || null,
          roomId: roomStore.room?.id || null,
          roomCode: roomStore.room?.code || null,
          participantId: roomStore.me?.id || null,
          participantRole: roomStore.me?.role || null,
          teamId: roomStore.me?.teamId || null,
          ...context
        }
      };
      
      this.eventLog.push(event);
      this.lastEventTime = event.timestamp;
      
      // Log to console for debugging
      console.log('🔌 WebSocket Event Log:', {
        eventType,
        timestamp: new Date(event.timestamp).toISOString(),
        sessionId: 'unknown',
        roomCode: roomStore.room?.code,
        participantRole: roomStore.me?.role,
        teamId: roomStore.me?.teamId,
        roundId: this.active?.id,
        data: eventData
      });
      
      // Limit log size
      if (this.eventLog.length > maxEventLogSize) {
        this.eventLog.shift();
      }
    },

    /**
     * Update last event time
     */
    updateLastEventTime() {
      if (this.eventLog.length > 0) {
        this.lastEventTime = this.eventLog[this.eventLog.length - 1].timestamp;
      }
    },

    /**
     * Get event log for debugging
     */
    getEventLog() {
      return this.eventLog.slice();
    },

    /**
     * Clear event log
     */
    clearEventLog() {
      this.eventLog = [];
      this.lastEventTime = null;
    }
  }
});
