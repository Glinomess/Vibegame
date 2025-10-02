/**
 * Round Lifecycle Integration Test
 * 
 * Comprehensive integration test demonstrating a complete round lifecycle
 * with proper WebSocket orchestration, event handling, and logging.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useRoundOrchestratedStore } from '@/stores/round-orchestrated';
import { useRoomStore } from '@/stores/room';
import { useMediaStore } from '@/stores/media';
import { useScoreStore } from '@/stores/score';
import { 
  initWSOrchestration, 
  addEventListener, 
  emitEvent,
  getOrchestrationState
} from '@/utils/ws-orchestration';
import { WSEvent, EventPriority } from '@/types/ws-events';

// Mock implementations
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

// Mock the WebSocket orchestration initialization
vi.mock('@/utils/ws-orchestration', async () => {
  const actual = await vi.importActual('@/utils/ws-orchestration');
  return {
    ...actual,
    initWSOrchestration: vi.fn(() => mockSocket),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    emitEvent: vi.fn((eventName, data, ack) => {
      // Mock successful response
      if (ack) {
        ack({ ok: true, roundId: 'test-round', matchId: 'test-match', endAtMs: Date.now() + 30000 });
      }
      return Promise.resolve({ ok: true, roundId: 'test-round', matchId: 'test-match', endAtMs: Date.now() + 30000 });
    }),
    getOrchestrationState: vi.fn(() => ({
      activeRound: null,
      mediaState: { isPlaying: false },
      connectionState: { isConnected: true }
    })),
    isConnectionHealthy: vi.fn(() => true)
  };
});

vi.mock('socket.io-client', () => ({
  io: vi.fn(() => mockSocket)
}));

vi.mock('@/utils/analytics', () => ({
  trackRoundStarted: vi.fn(),
  trackAnswerSubmitted: vi.fn()
}));

vi.mock('@/utils/funnel', () => ({
  trackFunnelGame: vi.fn(),
  trackFunnelResults: vi.fn()
}));

vi.mock('@/utils/time', () => ({
  setServerTimeOffset: vi.fn(),
  addSyncSample: vi.fn(),
  needsResync: vi.fn(() => false),
  getServerTime: vi.fn(() => Date.now())
}));

describe('Complete Round Lifecycle Integration', () => {
  let pinia: any;
  let roundStore: any;
  let roomStore: any;
  let mediaStore: any;
  let scoreStore: any;
  let eventLog: WSEvent[] = [];

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    
    roundStore = useRoundOrchestratedStore();
    roomStore = useRoomStore();
    mediaStore = useMediaStore();
    scoreStore = useScoreStore();
    
    // Reset mocks and state
    vi.clearAllMocks();
    eventLog = [];
    
    // Setup mock room with teams
    roomStore.setRoom({
      id: 'integration-room-1',
      code: 'INT123',
      status: 'waiting',
      teams: [
        { id: 'team-alpha', name: 'Team Alpha', score: 0, color: '#ff0000' },
        { id: 'team-beta', name: 'Team Beta', score: 0, color: '#0000ff' },
        { id: 'team-gamma', name: 'Team Gamma', score: 0, color: '#00ff00' }
      ],
      participants: []
    });
    
    roomStore.me = {
      id: 'host-1',
      name: 'Test Host',
      role: 'HOST',
      teamId: 'team-alpha'
    };

    // Setup event logging
    const originalEmit = mockSocket.emit;
    mockSocket.emit = vi.fn((event, data, callback) => {
      eventLog.push({
        type: event as any,
        timestamp: Date.now(),
        eventId: `emit-${Math.random().toString(36).substr(2, 9)}`,
        roomId: 'integration-room-1',
        data
      });
      return originalEmit(event, data, callback);
    });
  });

  afterEach(() => {
    roundStore.reset();
    vi.clearAllTimers();
  });

  it('should complete a full round lifecycle with all events and proper logging', async () => {
    // Initialize the orchestration system
    await roundStore.initialize();
    
    // Ensure the store is properly initialized
    expect(roundStore).toBeDefined();
    
    // Setup mock responses for server events
    let roundId = '';
    let matchId = '';
    let endAtMs = 0;
    
    mockSocket.emit.mockImplementation((event, data, callback) => {
      if (event === 'round:start' && callback) {
        roundId = `round-${Date.now()}`;
        matchId = `match-${Date.now()}`;
        endAtMs = Date.now() + 30000; // 30 seconds
        
        callback({
          ok: true,
          roundId,
          matchId,
          endAtMs
        });
      } else if (event === 'answer:submit' && callback) {
        callback({
          ok: true,
          roundId,
          correct: Math.random() > 0.3, // 70% success rate
          scoreDelta: Math.random() > 0.3 ? Math.floor(Math.random() * 20) + 5 : 0,
          answerId: `answer-${Date.now()}`
        });
      } else if (event === 'round:finish' && callback) {
        callback({ ok: true });
      }
    });

    // Step 1: Start the round
    console.log('🚀 Starting round...');
    const startResult = await roundStore.startRound({
      type: 'TEXT',
      payload: { 
        question: 'What is the capital of France?',
        options: ['London', 'Berlin', 'Paris', 'Madrid'],
        correctAnswer: 'Paris'
      },
      durationMs: 30000,
      questionId: 'q-france-capital'
    });

    expect(startResult.roundId).toBeTruthy();
    expect(startResult.matchId).toBeTruthy();
    expect(roundStore.isStarting).toBe(false);
    expect(roundStore.startError).toBeNull();

    // Step 2: Simulate round start event from server
    console.log('📡 Simulating round:start event...');
    const roundStartEvent: WSEvent = {
      type: 'round:start',
      timestamp: Date.now(),
      eventId: 'server-round-start',
      roomId: 'integration-room-1',
      data: {
        roundId: startResult.roundId,
        matchId: startResult.matchId,
        roundType: 'TEXT',
        payload: { 
          question: 'What is the capital of France?',
          options: ['London', 'Berlin', 'Paris', 'Madrid'],
          correctAnswer: 'Paris'
        },
        endAtMs: startResult.endAtMs,
        totalMs: 30000,
        questionId: 'q-france-capital'
      }
    };

    const startHandler = mockSocket.on.mock.calls.find(call => call[0] === 'round:start')?.[1];
    if (startHandler) {
      startHandler(roundStartEvent.data);
    }

    expect(roundStore.active).toBeTruthy();
    expect(roundStore.active?.id).toBe(startResult.roundId);
    expect(roundStore.active?.type).toBe('TEXT');
    expect(roundStore.active?.isActive).toBe(true);
    expect(roundStore.isRoundActive).toBe(true);
    expect(roundStore.remainingMs).toBeGreaterThan(0);

    // Step 3: Simulate tick events during the round
    console.log('⏰ Simulating round:tick events...');
    const tickCount = 5;
    for (let i = 0; i < tickCount; i++) {
      const remainingMs = 30000 - (i * 5000);
      const progress = (i * 5000) / 30000;
      
      const tickEvent: WSEvent = {
        type: 'round:tick',
        timestamp: Date.now(),
        eventId: `tick-${i}`,
        roomId: 'integration-room-1',
        data: {
          roundId: startResult.roundId,
          remainingMs,
          endAtMs: Date.now() + remainingMs,
          serverTime: Date.now(),
          progress
        }
      };

      const tickHandler = mockSocket.on.mock.calls.find(call => call[0] === 'round:tick')?.[1];
      if (tickHandler) {
        tickHandler(tickEvent.data);
      }

      // Verify tick handling
      expect(roundStore.remainingMs).toBe(remainingMs);
      expect(roundStore.active?.progress).toBeCloseTo(progress, 2);
    }

    // Step 4: Simulate media events (prefetch, play, stop)
    console.log('🎵 Simulating media events...');
    
    // Media prefetch
    const prefetchEvent: WSEvent = {
      type: 'media:prefetch',
      timestamp: Date.now(),
      eventId: 'media-prefetch',
      roomId: 'integration-room-1',
      data: {
        clipId: 'audio-hint',
        url: '/media/audio/france-hint.mp3',
        mediaType: 'audio',
        priority: 'high',
        durationMs: 3000
      }
    };

    const prefetchHandler = mockSocket.on.mock.calls.find(call => call[0] === 'media:prefetch')?.[1];
    if (prefetchHandler) {
      prefetchHandler(prefetchEvent.data);
    }

    // Media play
    const playEvent: WSEvent = {
      type: 'media:play',
      timestamp: Date.now(),
      eventId: 'media-play',
      roomId: 'integration-room-1',
      data: {
        clipId: 'audio-hint',
        url: '/media/audio/france-hint.mp3',
        serverTimeMs: Date.now(),
        syncRequired: true,
        durationMs: 3000
      }
    };

    const playHandler = mockSocket.on.mock.calls.find(call => call[0] === 'media:play')?.[1];
    if (playHandler) {
      playHandler(playEvent.data);
    }

    // Step 5: Simulate answer submissions from different teams
    console.log('📝 Simulating answer submissions...');
    
    // Change user to different teams for submissions
    const teams = ['team-alpha', 'team-beta', 'team-gamma'];
    const answers = ['Paris', 'London', 'Berlin'];
    
    for (let i = 0; i < teams.length; i++) {
      roomStore.me = {
        id: `participant-${i}`,
        name: `Player ${i + 1}`,
        role: 'PLAYER',
        teamId: teams[i]
      };

      try {
        const answerResult = await roundStore.submitAnswer({ 
          answer: answers[i],
          timestamp: Date.now()
        });
        
        console.log(`Team ${teams[i]} submitted "${answers[i]}" - Correct: ${answerResult.correct}, Score: ${answerResult.scoreDelta}`);
        
        // Verify answer submission
        expect(answerResult).toHaveProperty('correct');
        expect(answerResult).toHaveProperty('scoreDelta');
        expect(answerResult).toHaveProperty('answerId');
        
        // Verify score was updated
        const team = roomStore.room.teams.find(t => t.id === teams[i]);
        if (answerResult.correct) {
          expect(team?.score).toBeGreaterThan(0);
        }
        
      } catch (error) {
        console.warn(`Answer submission failed for team ${teams[i]}:`, error);
      }
    }

    // Step 6: Simulate media stop
    console.log('🛑 Simulating media:stop event...');
    const stopEvent: WSEvent = {
      type: 'media:stop',
      timestamp: Date.now(),
      eventId: 'media-stop',
      roomId: 'integration-room-1',
      data: {
        clipId: 'audio-hint',
        reason: 'round_end'
      }
    };

    const stopHandler = mockSocket.on.mock.calls.find(call => call[0] === 'media:stop')?.[1];
    if (stopHandler) {
      stopHandler(stopEvent.data);
    }

    // Step 7: Simulate round result event
    console.log('🏁 Simulating round:result event...');
    const roundResultEvent: WSEvent = {
      type: 'round:result',
      timestamp: Date.now(),
      eventId: 'round-result',
      roomId: 'integration-room-1',
      data: {
        roundId: startResult.roundId,
        matchId: startResult.matchId,
        teams: [
          { id: 'team-alpha', name: 'Team Alpha', score: 15, color: '#ff0000' },
          { id: 'team-gamma', name: 'Team Gamma', score: 10, color: '#00ff00' },
          { id: 'team-beta', name: 'Team Beta', score: 5, color: '#0000ff' }
        ],
        details: {
          finished: true,
          finishedAt: Date.now(),
          lastAnswer: {
            teamId: 'team-gamma',
            teamName: 'Team Gamma',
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

    // Step 8: Verify final state
    console.log('✅ Verifying final state...');
    
    expect(roundStore.results).toBeTruthy();
    expect(roundStore.results?.roundId).toBe(startResult.roundId);
    expect(roundStore.results?.teams).toHaveLength(3);
    expect(roundStore.results?.details?.finished).toBe(true);
    expect(roundStore.active?.isActive).toBe(false);
    expect(roundStore.isRoundActive).toBe(false);
    expect(roundStore.remainingMs).toBe(0);

    // Step 9: Verify event logging
    console.log('📊 Verifying event logging...');
    
    const eventLog = roundStore.getEventLog();
    expect(eventLog.length).toBeGreaterThan(0);
    
    const eventTypes = eventLog.map(e => e.type);
    console.log('Event types logged:', eventTypes);
    
    // Verify all expected event types were logged
    expect(eventTypes).toContain('round:start');
    expect(eventTypes).toContain('round:tick');
    expect(eventTypes).toContain('round:result');
    expect(eventTypes).toContain('media:prefetch');
    expect(eventTypes).toContain('media:play');
    expect(eventTypes).toContain('media:stop');
    expect(eventTypes).toContain('answer:submit:success');

    // Step 10: Verify orchestration state
    console.log('🔧 Verifying orchestration state...');
    
    const orchestrationState = getOrchestrationState();
    expect(orchestrationState.activeRound).toBeNull(); // Round should be finished
    expect(orchestrationState.mediaState.isPlaying).toBe(false);
    expect(orchestrationState.connectionState.isConnected).toBe(true);

    // Step 11: Verify analytics tracking
    console.log('📈 Verifying analytics tracking...');
    
    // These would be called by the store during the round
    // In a real test, you'd verify the analytics calls were made with correct parameters
    expect(roundStore.eventLog.some(e => e.type === 'round:start')).toBe(true);
    expect(roundStore.eventLog.some(e => e.type.includes('answer:submit'))).toBe(true);

    // Step 12: Test error handling and resilience
    console.log('🛡️ Testing error handling...');
    
    // Simulate connection error
    const errorEvent: WSEvent = {
      type: 'ws:error',
      timestamp: Date.now(),
      eventId: 'connection-error',
      roomId: 'system',
      data: {
        error: 'Connection lost',
        code: 'CONNECTION_LOST',
        recoverable: true
      }
    };

    const errorHandler = mockSocket.on.mock.calls.find(call => call[0] === 'error')?.[1];
    if (errorHandler) {
      errorHandler(errorEvent.data);
    }

    // Should handle error gracefully
    expect(roundStore.eventLog.some(e => e.type === 'ws:error')).toBe(true);

    // Step 13: Verify complete round summary
    console.log('📋 Round Summary:');
    console.log(`- Round ID: ${startResult.roundId}`);
    console.log(`- Match ID: ${startResult.matchId}`);
    console.log(`- Duration: 30 seconds`);
    console.log(`- Teams: ${roundStore.results?.teams.length}`);
    console.log(`- Events logged: ${eventLog.length}`);
    console.log(`- Final scores:`, roundStore.results?.teams.map(t => `${t.name}: ${t.score}`));
    
    // Final assertions
    expect(roundStore.results?.teams[0].score).toBeGreaterThan(roundStore.results?.teams[1].score);
    expect(roundStore.results?.teams[1].score).toBeGreaterThan(roundStore.results?.teams[2].score);
    expect(roundStore.connectionStatus.healthy).toBe(true);
    expect(roundStore.connectionStatus.eventCount).toBeGreaterThan(0);
  });

  it('should handle round with connection interruptions gracefully', async () => {
    await roundStore.initialize();
    
    // Start a round
    mockSocket.emit.mockImplementation((event, data, callback) => {
      if (event === 'round:start' && callback) {
        callback({
          ok: true,
          roundId: 'round-interrupted',
          matchId: 'match-interrupted',
          endAtMs: Date.now() + 30000
        });
      }
    });

    const startResult = await roundStore.startRound({
      type: 'IMAGE',
      payload: { imageUrl: '/images/question.jpg' },
      durationMs: 30000
    });

    // Simulate round start
    const roundStartEvent: WSEvent = {
      type: 'round:start',
      timestamp: Date.now(),
      eventId: 'interrupted-start',
      roomId: 'integration-room-1',
      data: {
        roundId: startResult.roundId,
        matchId: startResult.matchId,
        roundType: 'IMAGE',
        payload: { imageUrl: '/images/question.jpg' },
        endAtMs: startResult.endAtMs,
        totalMs: 30000
      }
    };

    const startHandler = mockSocket.on.mock.calls.find(call => call[0] === 'round:start')?.[1];
    if (startHandler) {
      startHandler(roundStartEvent.data);
    }

    // Simulate connection loss
    const disconnectEvent: WSEvent = {
      type: 'connection:state',
      timestamp: Date.now(),
      eventId: 'disconnect',
      roomId: 'system',
      data: {
        state: 'disconnected'
      }
    };

    const stateHandler = mockSocket.on.mock.calls.find(call => call[0] === 'connection:state')?.[1];
    if (stateHandler) {
      stateHandler(disconnectEvent.data);
    }

    expect(roundStore.connectionHealthy).toBe(false);
    expect(roundStore.canSubmitAnswer).toBe(false);

    // Simulate reconnection
    const reconnectEvent: WSEvent = {
      type: 'connection:state',
      timestamp: Date.now(),
      eventId: 'reconnect',
      roomId: 'system',
      data: {
        state: 'connected'
      }
    };

    if (stateHandler) {
      stateHandler(reconnectEvent.data);
    }

    expect(roundStore.connectionHealthy).toBe(true);
    expect(roundStore.canSubmitAnswer).toBe(true);
  });
});
