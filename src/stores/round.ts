import { defineStore } from 'pinia';
import { emitRoundStart, emitAnswerSubmit, emitRoundFinish, onRoundTick, onRoundStart, onRoundResult } from '@/utils/ws';
import { useRoomStore } from './room';
import { useMediaStore } from './media';
import { useScoreStore } from './score';
import { trackRoundStarted, trackAnswerSubmitted } from '@/utils/analytics';
import { trackFunnelResults, trackFunnelGame } from '@/utils/funnel';
import { retryWithBackoff } from '@/utils/error-handling';

interface ActiveRound {
  id: string;
  matchId: string;
  type: string;
  payload: Record<string, unknown> | null;
  endAtMs: number | null;
  totalMs: number | null;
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
}

let ticker: ReturnType<typeof setInterval> | null = null;
let wsHandlersBound = false;

export const useRoundStore = defineStore('round', {
  state: (): RoundState => ({
    active: null,
    remainingMs: 0,
    results: null,
    isSubmitting: false,
    submitError: null,
    isStarting: false,
    startError: null,
  }),
  actions: {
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
    bindWebSocketHandlers() {
      if (wsHandlersBound) return;
      
      // Handle server-sent round ticks (authoritative)
      onRoundTick((data) => {
        this.remainingMs = data.remainingMs;
        if (data.remainingMs <= 0 && ticker) {
          clearInterval(ticker);
          ticker = null;
        }
      });
      
      // Handle round start events
      onRoundStart((payload) => {
        this.handleRoundStart(payload);
      });
      
      // Handle round result events
      onRoundResult((payload) => {
        this.handleRoundResult(payload);
      });
      
      wsHandlersBound = true;
    },
    handleRoundStart(payload: { roundId: string; matchId: string; type: string; payload: Record<string, unknown>; endAtMs?: number; totalMs?: number }) {
      const mediaStore = useMediaStore();
      const roomStore = useRoomStore();
      
      if (payload.type !== 'MELODY') {
        mediaStore.handleStop();
      }
      this.results = null;
      this.active = {
        id: payload.roundId,
        matchId: payload.matchId,
        type: payload.type,
        payload: payload.payload ?? null,
        endAtMs: payload.endAtMs ?? null,
        totalMs: payload.totalMs ?? null,
      };
      this.submitError = null;
      
      // Track round started event
      if (roomStore.room) {
        trackRoundStarted({
          room_id: roomStore.room.id,
          room_code: roomStore.room.code,
          round_id: payload.roundId,
          match_id: payload.matchId,
          round_type: payload.type,
          duration_ms: payload.totalMs || 0,
          question_id: (payload.payload as any)?.questionId,
        });
        
        // Track funnel game step
        trackFunnelGame({
          room_id: roomStore.room.id,
          room_code: roomStore.room.code,
          round_id: payload.roundId,
          match_id: payload.matchId,
          round_type: payload.type,
          duration_ms: payload.totalMs || 0,
        });
      }
      
      if (ticker) {
        clearInterval(ticker);
      }
      if (payload.endAtMs) {
        this.updateRemaining(payload.endAtMs);
        ticker = setInterval(() => {
          this.updateRemaining(payload.endAtMs!);
        }, 250);
      } else {
        this.remainingMs = 0;
      }
    },
    handleRoundResult(payload: { roundId: string; matchId: string; teams: RoundResultTeam[]; details?: Record<string, unknown> | null }) {
      const mediaStore = useMediaStore();
      const roomStore = useRoomStore();
      
      mediaStore.handleStop();
      this.results = {
        roundId: payload.roundId,
        matchId: payload.matchId,
        teams: payload.teams,
        details: payload.details ?? null,
      };
      
      // Track funnel results step
      if (roomStore.room) {
        trackFunnelResults({
          room_id: roomStore.room.id,
          room_code: roomStore.room.code,
          round_id: payload.roundId,
          match_id: payload.matchId,
          round_type: this.active?.type,
          teams_count: payload.teams.length,
          finished: payload.details?.finished || false,
        });
      }
      
      if (ticker) {
        clearInterval(ticker);
        ticker = null;
      }
      if (this.active && this.active.id === payload.roundId) {
        this.active = { ...this.active, endAtMs: null };
      }
      this.remainingMs = 0;
    },
    updateRemaining(endAtMs: number) {
      const diff = Math.max(0, endAtMs - Date.now());
      this.remainingMs = diff;
      if (diff === 0 && ticker) {
        clearInterval(ticker);
        ticker = null;
      }
    },
    async startRound(input: { type: string; payload?: Record<string, unknown>; durationMs: number; questionId?: string }) {
      const roomStore = useRoomStore();
      if (!roomStore.room || !roomStore.me) {
        throw new Error('Нет активной комнаты');
      }
      
      // Ensure WebSocket handlers are bound
      this.bindWebSocketHandlers();
      
      this.isStarting = true;
      this.startError = null;
      
      try {
        return await retryWithBackoff(
          () => emitRoundStart(roomStore.room!.id, {
            type: input.type,
            payload: input.payload,
            durationMs: input.durationMs,
            questionId: input.questionId,
          }),
          {
            operation: 'start-round',
            component: 'round-store',
            roomId: roomStore.room.id,
            userId: roomStore.me.id,
            timestamp: Date.now(),
            retryCount: 0,
          },
          {
            maxAttempts: 3,
            baseDelay: 1000,
            maxDelay: 5000,
          }
        );
      } catch (error: any) {
        this.startError = error?.message ?? 'Не удалось запустить раунд';
        throw error;
      } finally {
        this.isStarting = false;
      }
    },
    async finishRound(roundId?: string) {
      const roomStore = useRoomStore();
      const activeId = roundId ?? this.active?.id;
      if (!roomStore.room || !activeId) return;
      
      try {
        await retryWithBackoff(
          () => emitRoundFinish(activeId),
          {
            operation: 'finish-round',
            component: 'round-store',
            roomId: roomStore.room.id,
            roundId: activeId,
            timestamp: Date.now(),
            retryCount: 0,
          },
          {
            maxAttempts: 3,
            baseDelay: 1000,
            maxDelay: 5000,
          }
        );
        
        const mediaStore = useMediaStore();
        mediaStore.handleStop();
      } catch (error: any) {
        throw new Error(error?.message ?? 'Не удалось завершить раунд');
      }
    },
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
        const result = await retryWithBackoff(
          () => emitAnswerSubmit(
            roomStore.room!.id,
            this.active!.id,
            roomStore.me!.teamId!,
            submission
          ),
          {
            operation: 'submit-answer',
            component: 'round-store',
            roomId: roomStore.room.id,
            roundId: this.active.id,
            userId: roomStore.me.id,
            timestamp: Date.now(),
            retryCount: 0,
          },
          {
            maxAttempts: 3,
            baseDelay: 1000,
            maxDelay: 5000,
          }
        );
        
        // Update score store with the result
        const scoreStore = useScoreStore();
        scoreStore.apply(roomStore.me.teamId, result.scoreDelta);
        
        // Track answer submitted event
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
          elapsed_ms: 0, // TODO: Calculate actual elapsed time
        });
        
        return result;
      } catch (error: any) {
        this.submitError = error?.message ?? 'Не удалось отправить ответ';
        throw error;
      } finally {
        this.isSubmitting = false;
      }
    },
  },
});
