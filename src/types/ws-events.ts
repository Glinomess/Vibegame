/**
 * WebSocket Event Contracts for Round Orchestration
 * 
 * This file defines the complete event contracts for WebSocket communication
 * between client and server for round orchestration and media synchronization.
 */

// Base event structure
export interface BaseEvent {
  timestamp: number;
  eventId: string;
  roomId: string;
}

// Round Events
export interface RoundStartEvent extends BaseEvent {
  type: 'round:start';
  data: {
    roundId: string;
    matchId: string;
    roundType: string;
    payload: Record<string, unknown>;
    endAtMs: number;
    totalMs: number;
    questionId?: string;
  };
}

export interface RoundTickEvent extends BaseEvent {
  type: 'round:tick';
  data: {
    roundId: string;
    remainingMs: number;
    endAtMs: number;
    serverTime: number;
    progress: number; // 0-1
  };
}

export interface AnswerSubmitEvent extends BaseEvent {
  type: 'answer:submit';
  data: {
    roundId: string;
    teamId: string;
    submission: Record<string, unknown>;
    clientTime: number;
  };
}

export interface AnswerSubmitResponse {
  ok: boolean;
  roundId: string;
  correct: boolean;
  scoreDelta: number;
  answerId: string;
  error?: string;
}

export interface RoundResultEvent extends BaseEvent {
  type: 'round:result';
  data: {
    roundId: string;
    matchId: string;
    teams: Array<{
      id: string;
      name: string;
      score: number;
      color?: string;
    }>;
    details: {
      finished: boolean;
      finishedAt?: number;
      lastAnswer?: {
        teamId: string;
        teamName: string;
        correct: boolean;
        scoreDelta: number;
      };
    };
  };
}

// Media Events
export interface MediaPrefetchEvent extends BaseEvent {
  type: 'media:prefetch';
  data: {
    assets: Array<{
      id: string;
      kind: 'audio' | 'video' | 'image';
      src: string;
      poster?: string;
      durationMs?: number;
      metadata?: Record<string, unknown>;
    }>;
  };
}

export interface MediaPlayEvent extends BaseEvent {
  type: 'media:play';
  data: {
    clipId: string;
    serverTime: number;
    startMs: number;
    durationMs: number;
    signedUrl: string;
  };
}

export interface MediaStopEvent extends BaseEvent {
  type: 'media:stop';
  data: {
    clipId?: string;
    reason: 'round_end' | 'manual' | 'error' | 'timeout';
  };
}

// Error Events
export interface WSErrorEvent extends BaseEvent {
  type: 'ws:error';
  data: {
    error: string;
    code: string;
    details?: Record<string, unknown>;
    recoverable: boolean;
  };
}

// Connection Events
export interface ConnectionStateEvent extends BaseEvent {
  type: 'connection:state';
  data: {
    state: 'connecting' | 'connected' | 'reconnecting' | 'disconnected' | 'failed';
    attempt?: number;
    maxAttempts?: number;
    nextRetry?: number;
  };
}

// Room State Events
export interface RoomStateEvent extends BaseEvent {
  type: 'room:state';
  data: {
    roomId: string;
    status: 'waiting' | 'playing' | 'finished';
    participants: number;
    activeRound?: {
      roundId: string;
      type: string;
      remainingMs: number;
    };
  };
}

// Union type for all events
export type WSEvent = 
  | RoundStartEvent
  | RoundTickEvent
  | AnswerSubmitEvent
  | RoundResultEvent
  | MediaPrefetchEvent
  | MediaPlayEvent
  | MediaStopEvent
  | WSErrorEvent
  | ConnectionStateEvent
  | RoomStateEvent;

// Event handler types
export type WSEventHandler<T extends WSEvent = WSEvent> = (event: T) => void | Promise<void>;

// Event listener configuration
export interface EventListenerConfig {
  event: WSEvent['type'];
  handler: WSEventHandler;
  once?: boolean;
  priority?: number; // Higher numbers execute first
}

// Round orchestration state
export interface RoundOrchestrationState {
  activeRound: {
    roundId: string;
    matchId: string;
    type: string;
    endAtMs: number;
    remainingMs: number;
    isActive: boolean;
  } | null;
  mediaState: {
    currentClip: string | null;
    isPlaying: boolean;
    syncRequired: boolean;
  };
  connectionState: {
    isConnected: boolean;
    isReconnecting: boolean;
    lastError: string | null;
    reconnectAttempts: number;
  };
  eventLog?: Array<{
    timestamp: number;
    type: string;
    data: any;
  }>;
}

// Event validation schemas (for runtime validation)
export const EventValidationSchemas = {
  'round:start': {
    type: 'object',
    required: ['roundId', 'matchId', 'roundType', 'payload', 'endAtMs', 'totalMs'],
    properties: {
      roundId: { type: 'string', minLength: 1 },
      matchId: { type: 'string', minLength: 1 },
      roundType: { type: 'string', enum: ['TEXT', 'IMAGE', 'MELODY', 'GEO', 'ODD_ONE_OUT'] },
      payload: { type: 'object' },
      endAtMs: { type: 'number', minimum: 0 },
      totalMs: { type: 'number', minimum: 1 },
      questionId: { type: 'string' }
    }
  },
  'round:tick': {
    type: 'object',
    required: ['roundId', 'remainingMs', 'endAtMs', 'serverTime', 'progress'],
    properties: {
      roundId: { type: 'string', minLength: 1 },
      remainingMs: { type: 'number', minimum: 0 },
      endAtMs: { type: 'number', minimum: 0 },
      serverTime: { type: 'number', minimum: 0 },
      progress: { type: 'number', minimum: 0, maximum: 1 }
    }
  },
  'answer:submit': {
    type: 'object',
    required: ['roundId', 'teamId', 'submission', 'clientTime'],
    properties: {
      roundId: { type: 'string', minLength: 1 },
      teamId: { type: 'string', minLength: 1 },
      submission: { type: 'object' },
      clientTime: { type: 'number', minimum: 0 }
    }
  },
  'round:result': {
    type: 'object',
    required: ['roundId', 'matchId', 'teams', 'details'],
    properties: {
      roundId: { type: 'string', minLength: 1 },
      matchId: { type: 'string', minLength: 1 },
      teams: {
        type: 'array',
        items: {
          type: 'object',
          required: ['id', 'name', 'score'],
          properties: {
            id: { type: 'string', minLength: 1 },
            name: { type: 'string', minLength: 1 },
            score: { type: 'number' },
            color: { type: 'string' }
          }
        }
      },
      details: {
        type: 'object',
        required: ['finished'],
        properties: {
          finished: { type: 'boolean' },
          finishedAt: { type: 'number' },
          lastAnswer: {
            type: 'object',
            properties: {
              teamId: { type: 'string' },
              teamName: { type: 'string' },
              correct: { type: 'boolean' },
              scoreDelta: { type: 'number' }
            }
          }
        }
      }
    }
  },
  'media:prefetch': {
    type: 'object',
    required: ['assets'],
    properties: {
      assets: {
        type: 'array',
        items: {
          type: 'object',
          required: ['id', 'kind', 'src'],
          properties: {
            id: { type: 'string', minLength: 1 },
            kind: { type: 'string', enum: ['audio', 'video', 'image'] },
            src: { type: 'string', minLength: 1 },
            poster: { type: 'string' },
            durationMs: { type: 'number', minimum: 0 },
            metadata: { type: 'object' }
          }
        }
      }
    }
  },
  'media:play': {
    type: 'object',
    required: ['clipId', 'serverTime', 'startMs', 'durationMs', 'signedUrl'],
    properties: {
      clipId: { type: 'string', minLength: 1 },
      serverTime: { type: 'number', minimum: 0 },
      startMs: { type: 'number', minimum: 0 },
      durationMs: { type: 'number', minimum: 0 },
      signedUrl: { type: 'string', minLength: 1 }
    }
  },
  'media:stop': {
    type: 'object',
    required: ['reason'],
    properties: {
      clipId: { type: 'string' },
      reason: { type: 'string', enum: ['round_end', 'manual', 'error', 'timeout'] }
    }
  }
} as const;

// Event priority levels
export const EventPriority = {
  CRITICAL: 100,    // Connection state, errors
  HIGH: 80,         // Round events, media sync
  NORMAL: 50,       // Regular events
  LOW: 20,          // Background events
  DEBUG: 10         // Debug/logging events
} as const;
