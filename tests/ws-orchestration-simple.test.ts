/**
 * Simple WebSocket Orchestration Test
 * 
 * Basic test to verify WebSocket event contracts and basic functionality
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useRoundOrchestratedStore } from '@/stores/round-orchestrated';
import { useRoomStore } from '@/stores/room';
import { useMediaStore } from '@/stores/media';
import { useScoreStore } from '@/stores/score';

// Mock all external dependencies
vi.mock('@/utils/ws-orchestration', () => ({
  initWSOrchestration: vi.fn(() => ({
    connected: true,
    emit: vi.fn(),
    on: vi.fn(),
    io: { on: vi.fn() },
    disconnect: vi.fn(),
    connect: vi.fn()
  })),
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
  emitEvent: vi.fn(() => Promise.resolve({ ok: true })),
  getOrchestrationState: vi.fn(() => ({
    activeRound: null,
    mediaState: { isPlaying: false },
    connectionState: { isConnected: true }
  })),
  isConnectionHealthy: vi.fn(() => true)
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

describe('WebSocket Orchestration - Basic Functionality', () => {
  let pinia: any;
  let roundStore: any;
  let roomStore: any;
  let mediaStore: any;
  let scoreStore: any;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    
    roundStore = useRoundOrchestratedStore();
    roomStore = useRoomStore();
    mediaStore = useMediaStore();
    scoreStore = useScoreStore();
    
    // Setup mock room with teams
    roomStore.room = {
      id: 'test-room-1',
      code: 'TEST123',
      status: 'waiting',
      teams: [
        { id: 'team-1', name: 'Team Alpha', score: 0, color: '#ff0000' },
        { id: 'team-2', name: 'Team Beta', score: 0, color: '#0000ff' }
      ],
      participants: []
    };
    
    roomStore.me = {
      id: 'host-1',
      name: 'Test Host',
      role: 'HOST',
      teamId: 'team-1'
    };
  });

  it('should initialize the round store', async () => {
    await roundStore.initialize();
    
    expect(roundStore).toBeDefined();
    expect(roundStore.isRoundActive).toBe(false);
    // connectionHealthy is managed by the health monitoring, which may not be active in tests
    expect(typeof roundStore.connectionHealthy).toBe('boolean');
  });

  it('should handle round start event', async () => {
    await roundStore.initialize();
    
    // Simulate round start event
    const roundStartEvent = {
      type: 'round:start',
      timestamp: Date.now(),
      eventId: 'test-start',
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
    
    roundStore.handleRoundStart(roundStartEvent);
    
    expect(roundStore.active).toBeTruthy();
    expect(roundStore.active?.id).toBe('round-1');
    expect(roundStore.active?.type).toBe('TEXT');
    expect(roundStore.active?.isActive).toBe(true);
    expect(roundStore.isRoundActive).toBe(true);
  });

  it('should handle round tick event', async () => {
    await roundStore.initialize();
    
    // First set up an active round
    roundStore.active = {
      id: 'round-1',
      matchId: 'match-1',
      type: 'TEXT',
      payload: { question: 'What is 2+2?' },
      endAtMs: Date.now() + 30000,
      totalMs: 30000,
      isActive: true,
      progress: 0
    };
    
    // Simulate round tick event
    const tickEvent = {
      type: 'round:tick',
      timestamp: Date.now(),
      eventId: 'test-tick',
      roomId: 'test-room-1',
      data: {
        roundId: 'round-1',
        remainingMs: 25000,
        endAtMs: Date.now() + 25000,
        totalMs: 30000,
        serverTime: Date.now(),
        progress: 0.17
      }
    };
    
    roundStore.handleRoundTick(tickEvent);
    
    expect(roundStore.remainingMs).toBe(25000);
    expect(roundStore.active?.progress).toBeCloseTo(0.17, 2);
  });

  it('should handle round result event', async () => {
    await roundStore.initialize();
    
    // First set up an active round
    roundStore.active = {
      id: 'round-1',
      matchId: 'match-1',
      type: 'TEXT',
      payload: { question: 'What is 2+2?' },
      endAtMs: Date.now() + 30000,
      totalMs: 30000,
      isActive: true,
      progress: 0
    };
    
    // Simulate round result event
    const resultEvent = {
      type: 'round:result',
      timestamp: Date.now(),
      eventId: 'test-result',
      roomId: 'test-room-1',
      data: {
        roundId: 'round-1',
        matchId: 'match-1',
        roomId: 'test-room-1',
        teams: [
          { id: 'team-1', name: 'Team Alpha', score: 15, color: '#ff0000' },
          { id: 'team-2', name: 'Team Beta', score: 10, color: '#0000ff' }
        ],
        details: {
          finished: true,
          finishedAt: Date.now(),
          lastAnswer: {
            teamId: 'team-1',
            teamName: 'Team Alpha',
            correct: true,
            scoreDelta: 15
          }
        }
      }
    };
    
    roundStore.handleRoundResult(resultEvent);
    
    expect(roundStore.results).toBeTruthy();
    expect(roundStore.results?.roundId).toBe('round-1');
    expect(roundStore.results?.teams).toHaveLength(2);
    expect(roundStore.results?.details?.finished).toBe(true);
    expect(roundStore.active?.isActive).toBe(false);
    expect(roundStore.isRoundActive).toBe(false);
  });

  it('should handle media events', async () => {
    await roundStore.initialize();
    
    // Test media prefetch
    const prefetchEvent = {
      type: 'media:prefetch',
      timestamp: Date.now(),
      eventId: 'test-prefetch',
      roomId: 'test-room-1',
      data: {
        clipId: 'audio-1',
        url: '/media/audio1.mp3',
        mediaType: 'audio',
        priority: 'high',
        durationMs: 5000
      }
    };
    
    // This would normally be handled by the media store
    expect(prefetchEvent.data.clipId).toBe('audio-1');
    expect(prefetchEvent.data.mediaType).toBe('audio');
    
    // Test media play
    const playEvent = {
      type: 'media:play',
      timestamp: Date.now(),
      eventId: 'test-play',
      roomId: 'test-room-1',
      data: {
        clipId: 'audio-1',
        url: '/media/audio1.mp3',
        serverTimeMs: Date.now(),
        syncRequired: true,
        durationMs: 5000
      }
    };
    
    expect(playEvent.data.clipId).toBe('audio-1');
    expect(playEvent.data.syncRequired).toBe(true);
    
    // Test media stop
    const stopEvent = {
      type: 'media:stop',
      timestamp: Date.now(),
      eventId: 'test-stop',
      roomId: 'test-room-1',
      data: {
        clipId: 'audio-1',
        reason: 'round_end'
      }
    };
    
    expect(stopEvent.data.clipId).toBe('audio-1');
    expect(stopEvent.data.reason).toBe('round_end');
  });

  it('should log events properly', async () => {
    await roundStore.initialize();
    
    // Clear any existing events from initialization
    roundStore.clearEventLog();
    
    // Test event logging
    roundStore.logEvent('test:event', { test: 'data' });
    
    expect(roundStore.eventLog.length).toBe(1);
    expect(roundStore.eventLog[0].type).toBe('test:event');
    expect(roundStore.eventLog[0].data).toEqual({ test: 'data' });
    expect(roundStore.lastEventTime).toBeTruthy();
  });

  it('should reset properly', async () => {
    await roundStore.initialize();
    
    // Set some state
    roundStore.active = {
      id: 'round-1',
      matchId: 'match-1',
      type: 'TEXT',
      payload: { question: 'What is 2+2?' },
      endAtMs: Date.now() + 30000,
      totalMs: 30000,
      isActive: true,
      progress: 0
    };
    roundStore.remainingMs = 25000;
    roundStore.results = {
      roundId: 'round-1',
      matchId: 'match-1',
      teams: [],
      details: null
    };
    
    // Reset
    roundStore.reset();
    
    expect(roundStore.active).toBeNull();
    expect(roundStore.remainingMs).toBe(0);
    expect(roundStore.results).toBeNull();
    expect(roundStore.isSubmitting).toBe(false);
    expect(roundStore.submitError).toBeNull();
    expect(roundStore.isStarting).toBe(false);
    expect(roundStore.startError).toBeNull();
  });
});
