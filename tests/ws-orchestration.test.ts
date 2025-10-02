/**
 * WebSocket Orchestration Tests
 * 
 * Comprehensive tests for WebSocket event orchestration, resilience,
 * and complete round lifecycle management.
 */

import { describe, it, expect, beforeEach, afterEach, vi, Mock } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useRoundOrchestratedStore } from '@/stores/round-orchestrated';
import { useRoomStore } from '@/stores/room';
import { useMediaStore } from '@/stores/media';
import { useScoreStore } from '@/stores/score';
import { 
  initWSOrchestration, 
  addEventListener, 
  emitEvent,
  getOrchestrationState,
  isConnectionHealthy
} from '@/utils/ws-orchestration';
import { WSEvent } from '@/types/ws-events';

// Mock WebSocket
const mockSocket = {
  connected: true,
  emit: vi.fn(),
  on: vi.fn(),
  io: {
    on: vi.fn()
  },
  disconnect: vi.fn(),
  connect: vi.fn()
};

// Mock socket.io-client
vi.mock('socket.io-client', () => ({
  io: vi.fn(() => mockSocket)
}));

// Mock analytics
vi.mock('@/utils/analytics', () => ({
  trackRoundStarted: vi.fn(),
  trackAnswerSubmitted: vi.fn()
}));

vi.mock('@/utils/funnel', () => ({
  trackFunnelGame: vi.fn(),
  trackFunnelResults: vi.fn()
}));

// Mock time utilities
vi.mock('@/utils/time', () => ({
  setServerTimeOffset: vi.fn(),
  addSyncSample: vi.fn(),
  needsResync: vi.fn(() => false),
  getServerTime: vi.fn(() => Date.now())
}));

describe('WebSocket Orchestration', () => {
  let pinia: any;
  let roundStore: any;
  let roomStore: any;
  let mediaStore: any;
  let scoreStore: any;

  beforeEach(async () => {
    pinia = createPinia();
    setActivePinia(pinia);
    
    roundStore = useRoundOrchestratedStore();
    roomStore = useRoomStore();
    mediaStore = useMediaStore();
    scoreStore = useScoreStore();
    
    // Reset mocks
    vi.clearAllMocks();
    
    // Setup mock room state
    roomStore.setRoom({
      id: 'test-room-1',
      code: 'TEST123',
      status: 'waiting',
      teams: [
        { id: 'team-1', name: 'Team Alpha', score: 0, color: '#ff0000' },
        { id: 'team-2', name: 'Team Beta', score: 0, color: '#0000ff' }
      ],
      participants: []
    });
    
    roomStore.setMe({
      id: 'participant-1',
      name: 'Test User',
      role: 'HOST',
      teamId: 'team-1'
    });

    // Initialize WebSocket orchestration
    await initWSOrchestration();
    
    // Initialize round store
    await roundStore.initialize();

    // Setup media store spies
    vi.spyOn(mediaStore, 'handlePrefetch');
    vi.spyOn(mediaStore, 'handlePlay');
    vi.spyOn(mediaStore, 'handleStop');
  });

  afterEach(() => {
    roundStore.reset();
    vi.clearAllTimers();
  });

  describe('Event Contracts', () => {
    it('should handle round:start event correctly', async () => {
      
      const roundStartEvent: WSEvent = {
        type: 'round:start',
        timestamp: Date.now(),
        eventId: 'event-1',
        roomId: 'test-room-1',
        data: {
          roundId: 'round-1',
          matchId: 'match-1',
          roundType: 'TEXT',
          payload: { question: 'What is 2+2?' },
          endAtMs: Date.now() + 30000,
          totalMs: 30000,
          questionId: 'q-1'
        }
      };

      // Simulate event
      const eventHandler = mockSocket.on.mock.calls.find(call => call[0] === 'round:start')?.[1];
      if (eventHandler) {
        eventHandler(roundStartEvent.data);
      }

      expect(roundStore.active).toBeTruthy();
      expect(roundStore.active?.id).toBe('round-1');
      expect(roundStore.active?.type).toBe('TEXT');
      expect(roundStore.active?.isActive).toBe(true);
      expect(roundStore.isRoundActive).toBe(true);
    });

    it('should handle round:tick event correctly', async () => {
      
      // Start a round first
      const roundStartEvent: WSEvent = {
        type: 'round:start',
        timestamp: Date.now(),
        eventId: 'event-1',
        roomId: 'test-room-1',
        data: {
          roundId: 'round-1',
          matchId: 'match-1',
          roundType: 'TEXT',
          payload: { question: 'What is 2+2?' },
          endAtMs: Date.now() + 30000,
          totalMs: 30000
        }
      };

      const startHandler = mockSocket.on.mock.calls.find(call => call[0] === 'round:start')?.[1];
      if (startHandler) {
        startHandler(roundStartEvent.data);
      }

      // Simulate tick event
      const tickEvent: WSEvent = {
        type: 'round:tick',
        timestamp: Date.now(),
        eventId: 'event-2',
        roomId: 'test-room-1',
        data: {
          roundId: 'round-1',
          remainingMs: 25000,
          endAtMs: Date.now() + 25000,
          serverTime: Date.now(),
          progress: 0.17
        }
      };

      const tickHandler = mockSocket.on.mock.calls.find(call => call[0] === 'round:tick')?.[1];
      if (tickHandler) {
        tickHandler(tickEvent.data);
      }

      expect(roundStore.remainingMs).toBe(25000);
      expect(roundStore.active?.progress).toBe(0.17);
    });

    it('should handle answer:submit event correctly', async () => {
      await roundStore.initialize();
      
      // Mock successful answer submission
      mockSocket.emit.mockImplementation((event, data, callback) => {
        if (event === 'answer:submit' && callback) {
          callback({
            ok: true,
            roundId: 'round-1',
            correct: true,
            scoreDelta: 10,
            answerId: 'answer-1'
          });
        }
      });

      // Start a round
      const roundStartEvent: WSEvent = {
        type: 'round:start',
        timestamp: Date.now(),
        eventId: 'event-1',
        roomId: 'test-room-1',
        data: {
          roundId: 'round-1',
          matchId: 'match-1',
          roundType: 'TEXT',
          payload: { question: 'What is 2+2?' },
          endAtMs: Date.now() + 30000,
          totalMs: 30000
        }
      };

      const startHandler = mockSocket.on.mock.calls.find(call => call[0] === 'round:start')?.[1];
      if (startHandler) {
        startHandler(roundStartEvent.data);
      }

      // Submit answer
      const result = await roundStore.submitAnswer({ answer: '4' });
      
      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBe(10);
      expect(mockSocket.emit).toHaveBeenCalledWith('answer:submit', expect.objectContaining({
        roomId: 'test-room-1',
        roundId: 'round-1',
        teamId: 'team-1',
        submission: { answer: '4' },
        clientTime: expect.any(Number)
      }), expect.any(Function));
    });

    it('should handle round:result event correctly', async () => {
      await roundStore.initialize();
      
      const roundResultEvent: WSEvent = {
        type: 'round:result',
        timestamp: Date.now(),
        eventId: 'event-3',
        roomId: 'test-room-1',
        data: {
          roundId: 'round-1',
          matchId: 'match-1',
          teams: [
            { id: 'team-1', name: 'Team Alpha', score: 10, color: '#ff0000' },
            { id: 'team-2', name: 'Team Beta', score: 5, color: '#0000ff' }
          ],
          details: {
            finished: true,
            finishedAt: Date.now(),
            lastAnswer: {
              teamId: 'team-1',
              teamName: 'Team Alpha',
              correct: true,
              scoreDelta: 10
            }
          }
        }
      };

      const resultHandler = mockSocket.on.mock.calls.find(call => call[0] === 'round:result')?.[1];
      if (resultHandler) {
        resultHandler(roundResultEvent.data);
      }

      expect(roundStore.results).toBeTruthy();
      expect(roundStore.results?.roundId).toBe('round-1');
      expect(roundStore.results?.teams).toHaveLength(2);
      expect(roundStore.results?.details?.finished).toBe(true);
      expect(roundStore.active?.isActive).toBe(false);
    });

    it('should handle media events correctly', async () => {
      await roundStore.initialize();
      
      // Test media:prefetch event
      const prefetchEvent: WSEvent = {
        type: 'media:prefetch',
        timestamp: Date.now(),
        eventId: 'event-4',
        roomId: 'test-room-1',
        data: {
          clipId: 'clip-1',
          url: '/media/audio1.mp3',
          mediaType: 'audio',
          priority: 'high',
          durationMs: 5000
        }
      };

      const prefetchHandler = mockSocket.on.mock.calls.find(call => call[0] === 'media:prefetch')?.[1];
      if (prefetchHandler) {
        prefetchHandler(prefetchEvent.data);
      }

      // Test media:play event
      const playEvent: WSEvent = {
        type: 'media:play',
        timestamp: Date.now(),
        eventId: 'event-5',
        roomId: 'test-room-1',
        data: {
          clipId: 'clip-1',
          url: '/media/audio1.mp3',
          serverTimeMs: Date.now(),
          syncRequired: true,
          durationMs: 5000
        }
      };

      const playHandler = mockSocket.on.mock.calls.find(call => call[0] === 'media:play')?.[1];
      if (playHandler) {
        playHandler(playEvent.data);
      }

      // Test media:stop event
      const stopEvent: WSEvent = {
        type: 'media:stop',
        timestamp: Date.now(),
        eventId: 'event-6',
        roomId: 'test-room-1',
        data: {
          clipId: 'clip-1',
          reason: 'round_end'
        }
      };

      const stopHandler = mockSocket.on.mock.calls.find(call => call[0] === 'media:stop')?.[1];
      if (stopHandler) {
        stopHandler(stopEvent.data);
      }

      // Verify media store was called
      expect(mediaStore.handlePrefetch).toHaveBeenCalled();
      expect(mediaStore.handlePlay).toHaveBeenCalled();
      expect(mediaStore.handleStop).toHaveBeenCalled();
    });
  });

  describe('Resilience Mechanisms', () => {
    it('should handle connection failures gracefully', async () => {
      await roundStore.initialize();
      
      // Simulate connection failure
      mockSocket.connected = false;
      
      const connectionStateEvent: WSEvent = {
        type: 'connection:state',
        timestamp: Date.now(),
        eventId: 'event-1',
        roomId: 'system',
        data: {
          state: 'disconnected'
        }
      };

      const stateHandler = mockSocket.on.mock.calls.find(call => call[0] === 'connection:state')?.[1];
      if (stateHandler) {
        stateHandler(connectionStateEvent.data);
      }

      expect(roundStore.connectionHealthy).toBe(false);
      expect(roundStore.canSubmitAnswer).toBe(false);
    });

    it('should handle reconnection attempts', async () => {
      await roundStore.initialize();
      
      const reconnectingEvent: WSEvent = {
        type: 'connection:state',
        timestamp: Date.now(),
        eventId: 'event-1',
        roomId: 'system',
        data: {
          state: 'reconnecting',
          attempt: 2,
          maxAttempts: 5
        }
      };

      const stateHandler = mockSocket.on.mock.calls.find(call => call[0] === 'connection:state')?.[1];
      if (stateHandler) {
        stateHandler(reconnectingEvent.data);
      }

      expect(roundStore.connectionHealthy).toBe(false);
    });

    it('should handle WebSocket errors', async () => {
      await roundStore.initialize();
      
      const errorEvent: WSEvent = {
        type: 'ws:error',
        timestamp: Date.now(),
        eventId: 'event-1',
        roomId: 'system',
        data: {
          error: 'Connection timeout',
          code: 'TIMEOUT',
          recoverable: true
        }
      };

      const errorHandler = mockSocket.on.mock.calls.find(call => call[0] === 'error')?.[1];
      if (errorHandler) {
        errorHandler(errorEvent.data);
      }

      // Should log the error but not crash
      expect(roundStore.eventLog.length).toBeGreaterThan(0);
    });
  });

  describe('Complete Round Lifecycle', () => {
    it('should handle a complete round from start to finish', async () => {
      await roundStore.initialize();
      
      // Mock successful round start
      mockSocket.emit.mockImplementation((event, data, callback) => {
        if (event === 'round:start' && callback) {
          callback({
            ok: true,
            roundId: 'round-1',
            matchId: 'match-1',
            endAtMs: Date.now() + 30000
          });
        }
      });

      // Start round
      const startResult = await roundStore.startRound({
        type: 'TEXT',
        payload: { question: 'What is 2+2?' },
        durationMs: 30000,
        questionId: 'q-1'
      });

      expect(startResult.roundId).toBe('round-1');
      expect(roundStore.isStarting).toBe(false);
      expect(roundStore.startError).toBeNull();

      // Simulate round start event from server
      const roundStartEvent: WSEvent = {
        type: 'round:start',
        timestamp: Date.now(),
        eventId: 'event-1',
        roomId: 'test-room-1',
        data: {
          roundId: 'round-1',
          matchId: 'match-1',
          roundType: 'TEXT',
          payload: { question: 'What is 2+2?' },
          endAtMs: Date.now() + 30000,
          totalMs: 30000,
          questionId: 'q-1'
        }
      };

      const startHandler = mockSocket.on.mock.calls.find(call => call[0] === 'round:start')?.[1];
      if (startHandler) {
        startHandler(roundStartEvent.data);
      }

      expect(roundStore.active).toBeTruthy();
      expect(roundStore.isRoundActive).toBe(true);

      // Simulate tick events
      for (let i = 0; i < 3; i++) {
        const tickEvent: WSEvent = {
          type: 'round:tick',
          timestamp: Date.now(),
          eventId: `tick-${i}`,
          roomId: 'test-room-1',
          data: {
            roundId: 'round-1',
            remainingMs: 30000 - (i * 10000),
            endAtMs: Date.now() + 30000 - (i * 10000),
            serverTime: Date.now(),
            progress: (i * 10000) / 30000
          }
        };

        const tickHandler = mockSocket.on.mock.calls.find(call => call[0] === 'round:tick')?.[1];
        if (tickHandler) {
          tickHandler(tickEvent.data);
        }
      }

      expect(roundStore.remainingMs).toBe(10000);
      expect(roundStore.roundProgress).toBeCloseTo(0.67, 1);

      // Mock successful answer submission
      mockSocket.emit.mockImplementation((event, data, callback) => {
        if (event === 'answer:submit' && callback) {
          callback({
            ok: true,
            roundId: 'round-1',
            correct: true,
            scoreDelta: 10,
            answerId: 'answer-1'
          });
        }
      });

      // Submit answer
      const answerResult = await roundStore.submitAnswer({ answer: '4' });
      expect(answerResult.correct).toBe(true);
      expect(answerResult.scoreDelta).toBe(10);

      // Simulate round result event
      const roundResultEvent: WSEvent = {
        type: 'round:result',
        timestamp: Date.now(),
        eventId: 'event-2',
        roomId: 'test-room-1',
        data: {
          roundId: 'round-1',
          matchId: 'match-1',
          teams: [
            { id: 'team-1', name: 'Team Alpha', score: 10, color: '#ff0000' },
            { id: 'team-2', name: 'Team Beta', score: 0, color: '#0000ff' }
          ],
          details: {
            finished: true,
            finishedAt: Date.now(),
            lastAnswer: {
              teamId: 'team-1',
              teamName: 'Team Alpha',
              correct: true,
              scoreDelta: 10
            }
          }
        }
      };

      const resultHandler = mockSocket.on.mock.calls.find(call => call[0] === 'round:result')?.[1];
      if (resultHandler) {
        resultHandler(roundResultEvent.data);
      }

      expect(roundStore.results).toBeTruthy();
      expect(roundStore.results?.details?.finished).toBe(true);
      expect(roundStore.active?.isActive).toBe(false);
      expect(roundStore.isRoundActive).toBe(false);

      // Verify event logging
      expect(roundStore.eventLog.length).toBeGreaterThan(0);
      const eventTypes = roundStore.eventLog.map(e => e.type);
      expect(eventTypes).toContain('round:start');
      expect(eventTypes).toContain('round:tick');
      expect(eventTypes).toContain('answer:submit:success');
      expect(eventTypes).toContain('round:result');
    });

    it('should handle round start failure', async () => {
      await roundStore.initialize();
      
      // Mock failed round start
      mockSocket.emit.mockImplementation((event, data, callback) => {
        if (event === 'round:start' && callback) {
          callback({
            ok: false,
            error: 'Room not found'
          });
        }
      });

      try {
        await roundStore.startRound({
          type: 'TEXT',
          payload: { question: 'What is 2+2?' },
          durationMs: 30000
        });
        expect.fail('Should have thrown an error');
      } catch (error: any) {
        expect(error.message).toBe('Room not found');
        expect(roundStore.startError).toBe('Room not found');
        expect(roundStore.isStarting).toBe(false);
      }
    });

    it('should handle answer submission failure', async () => {
      await roundStore.initialize();
      
      // Start a round first
      const roundStartEvent: WSEvent = {
        type: 'round:start',
        timestamp: Date.now(),
        eventId: 'event-1',
        roomId: 'test-room-1',
        data: {
          roundId: 'round-1',
          matchId: 'match-1',
          roundType: 'TEXT',
          payload: { question: 'What is 2+2?' },
          endAtMs: Date.now() + 30000,
          totalMs: 30000
        }
      };

      const startHandler = mockSocket.on.mock.calls.find(call => call[0] === 'round:start')?.[1];
      if (startHandler) {
        startHandler(roundStartEvent.data);
      }

      // Mock failed answer submission
      mockSocket.emit.mockImplementation((event, data, callback) => {
        if (event === 'answer:submit' && callback) {
          callback({
            ok: false,
            error: 'Round has ended'
          });
        }
      });

      try {
        await roundStore.submitAnswer({ answer: '4' });
        expect.fail('Should have thrown an error');
      } catch (error: any) {
        expect(error.message).toBe('Round has ended');
        expect(roundStore.submitError).toBe('Round has ended');
        expect(roundStore.isSubmitting).toBe(false);
      }
    });
  });

  describe('Event Logging and Monitoring', () => {
    it('should log all events correctly', async () => {
      await roundStore.initialize();
      
      // Simulate various events
      const events = [
        { type: 'round:start', data: { roundId: 'round-1' } },
        { type: 'round:tick', data: { roundId: 'round-1', remainingMs: 25000 } },
        { type: 'round:result', data: { roundId: 'round-1', teams: [] } }
      ];

      for (const event of events) {
        const wsEvent: WSEvent = {
          type: event.type as any,
          timestamp: Date.now(),
          eventId: `event-${Math.random()}`,
          roomId: 'test-room-1',
          data: event.data
        };

        const handler = mockSocket.on.mock.calls.find(call => call[0] === event.type)?.[1];
        if (handler) {
          handler(event.data);
        }
      }

      expect(roundStore.eventLog.length).toBeGreaterThanOrEqual(3);
      expect(roundStore.lastEventTime).toBeTruthy();
    });

    it('should limit event log size', async () => {
      await roundStore.initialize();
      
      // Generate many events
      for (let i = 0; i < 150; i++) {
        roundStore.logEvent('test', { index: i });
      }

      expect(roundStore.eventLog.length).toBeLessThanOrEqual(100);
    });

    it('should provide connection status information', async () => {
      await roundStore.initialize();
      
      const status = roundStore.connectionStatus;
      expect(status).toHaveProperty('healthy');
      expect(status).toHaveProperty('lastEvent');
      expect(status).toHaveProperty('eventCount');
    });
  });
});
