# WebSocket Orchestration Implementation

## Overview

This document describes the comprehensive WebSocket orchestration system implemented for resilient round management and media synchronization in the Erudit Battle application.

## Architecture

### Core Components

1. **Event Contracts** (`src/types/ws-events.ts`)
   - Defines standardized event structures
   - Provides type safety for all WebSocket communications
   - Includes validation schemas for runtime checking

2. **Orchestration Manager** (`src/utils/ws-orchestration.ts`)
   - Centralized WebSocket connection management
   - Event processing and routing system
   - Resilience mechanisms (reconnection, retry, state recovery)
   - Health monitoring and error handling

3. **Enhanced Round Store** (`src/stores/round-orchestrated.ts`)
   - Round lifecycle management with orchestration
   - Event-driven state updates
   - Comprehensive logging and monitoring
   - Analytics integration

4. **Server Integration** (`server/src/ws/rounds.ts`)
   - Server-side event handling
   - Round orchestration state management
   - Database integration for persistence

## Event Contracts

### Round Events

#### `round:start`
```typescript
{
  type: 'round:start',
  timestamp: number,
  eventId: string,
  roomId: string,
  data: {
    roundId: string,
    matchId: string,
    roundType: string,
    payload: Record<string, unknown>,
    endAtMs: number,
    totalMs: number,
    questionId?: string
  }
}
```

#### `round:tick`
```typescript
{
  type: 'round:tick',
  timestamp: number,
  eventId: string,
  roomId: string,
  data: {
    roundId: string,
    remainingMs: number,
    endAtMs: number,
    serverTime: number,
    progress: number // 0-1
  }
}
```

#### `answer:submit`
```typescript
{
  type: 'answer:submit',
  timestamp: number,
  eventId: string,
  roomId: string,
  data: {
    roundId: string,
    teamId: string,
    submission: Record<string, unknown>,
    clientTime: number
  }
}
```

#### `round:result`
```typescript
{
  type: 'round:result',
  timestamp: number,
  eventId: string,
  roomId: string,
  data: {
    roundId: string,
    matchId: string,
    teams: Array<{
      id: string,
      name: string,
      score: number,
      color?: string
    }>,
    details: {
      finished: boolean,
      finishedAt?: number,
      lastAnswer?: {
        teamId: string,
        teamName: string,
        correct: boolean,
        scoreDelta: number
      }
    }
  }
}
```

### Media Events

#### `media:prefetch`
```typescript
{
  type: 'media:prefetch',
  timestamp: number,
  eventId: string,
  roomId: string,
  data: {
    clipId: string,
    url: string,
    signedUrl?: string,
    expiresIn?: number,
    mediaType: 'audio' | 'video',
    durationMs?: number,
    priority: 'high' | 'normal' | 'low'
  }
}
```

#### `media:play`
```typescript
{
  type: 'media:play',
  timestamp: number,
  eventId: string,
  roomId: string,
  data: {
    clipId: string,
    url: string,
    signedUrl?: string,
    expiresIn?: number,
    serverTimeMs: number,
    startMs?: number,
    durationMs?: number,
    syncRequired: boolean
  }
}
```

#### `media:stop`
```typescript
{
  type: 'media:stop',
  timestamp: number,
  eventId: string,
  roomId: string,
  data: {
    clipId?: string,
    reason: 'round_end' | 'manual' | 'error' | 'timeout',
    url?: string,
    signedUrl?: boolean,
    expiresIn?: number
  }
}
```

## Resilience Mechanisms

### Connection Management

1. **Automatic Reconnection**
   - Exponential backoff strategy
   - Maximum retry attempts (5)
   - Connection health monitoring

2. **State Recovery**
   - Room state persistence in localStorage
   - Automatic state recovery on reconnection
   - Event replay for missed events

3. **Error Handling**
   - Graceful degradation on errors
   - Comprehensive error logging
   - User-friendly error messages

### Event Processing

1. **Priority System**
   - Critical: Connection state, errors
   - High: Round events, media sync
   - Normal: Regular events
   - Low: Background events

2. **Event Queuing**
   - Offline event queuing
   - Event deduplication
   - Retry mechanisms for failed events

3. **Health Monitoring**
   - Connection status tracking
   - Event processing metrics
   - Performance monitoring

## Usage Examples

### Basic Round Management

```typescript
import { useRoundOrchestratedStore } from '@/stores/round-orchestrated';

const roundStore = useRoundOrchestratedStore();

// Initialize the store
await roundStore.initialize();

// Start a round
const result = await roundStore.startRound({
  type: 'TEXT',
  payload: { question: 'What is 2+2?' },
  durationMs: 30000,
  questionId: 'q-1'
});

// Submit an answer
const answerResult = await roundStore.submitAnswer({
  answer: '4'
});

// Finish the round
await roundStore.finishRound();
```

### Event Handling

```typescript
import { addEventListener, EventPriority } from '@/utils/ws-orchestration';

// Add high-priority event listener
addEventListener('round:start', (event) => {
  console.log('Round started:', event.data);
}, { priority: EventPriority.HIGH });

// Add one-time listener
addEventListener('round:result', (event) => {
  console.log('Round finished:', event.data);
}, { once: true });
```

### Media Synchronization

```typescript
import { mediaOrchestration } from '@/utils/ws-orchestration';

// Prefetch media
await mediaOrchestration.prefetchMedia({
  roomId: 'room-1',
  clipId: 'audio-1',
  url: '/media/audio1.mp3',
  mediaType: 'audio',
  priority: 'high'
});

// Play synchronized media
await mediaOrchestration.playMedia({
  roomId: 'room-1',
  clipId: 'audio-1',
  url: '/media/audio1.mp3',
  serverTimeMs: Date.now(),
  syncRequired: true
});
```

## Testing

### Unit Tests

The system includes comprehensive unit tests covering:

- Event contract validation
- Round lifecycle management
- Error handling and resilience
- Media synchronization
- Connection state management

### Integration Tests

Complete integration tests demonstrate:

- Full round lifecycle from start to finish
- Multiple team participation
- Media event handling
- Connection interruption recovery
- Event logging and monitoring

### Test Files

- `tests/ws-orchestration.test.ts` - Unit tests
- `tests/round-lifecycle-integration.test.ts` - Integration tests

## Monitoring and Logging

### Event Logging

All events are logged with:
- Timestamp
- Event type
- Event data
- Room context
- Unique event ID

### Health Metrics

The system tracks:
- Connection status
- Event processing rate
- Error frequency
- Round completion rates
- Media synchronization accuracy

### Debugging

Use the event log for debugging:
```typescript
const eventLog = roundStore.getEventLog();
console.log('Recent events:', eventLog);
```

## Configuration

### Environment Variables

```env
# WebSocket configuration
WS_HEARTBEAT_INTERVAL=5000
WS_RECONNECT_ATTEMPTS=5
WS_RECONNECT_DELAY=1000
WS_MAX_RECONNECT_DELAY=30000

# Event processing
WS_EVENT_QUEUE_SIZE=100
WS_EVENT_RETRY_ATTEMPTS=3
WS_EVENT_RETRY_DELAY=1000
```

### Customization

The system can be customized through:
- Event priority configuration
- Retry strategies
- Health check intervals
- Log retention policies

## Performance Considerations

### Optimization Strategies

1. **Event Batching**
   - Group related events
   - Reduce WebSocket message overhead
   - Improve processing efficiency

2. **Memory Management**
   - Limited event log size
   - Automatic cleanup of old events
   - Efficient state updates

3. **Network Efficiency**
   - Compressed event data
   - Selective event subscription
   - Connection pooling

### Scalability

The system is designed to handle:
- Multiple concurrent rooms
- High-frequency events
- Large numbers of participants
- Real-time media synchronization

## Security Considerations

### Event Validation

- Runtime schema validation
- Input sanitization
- Type safety enforcement

### Access Control

- Room-based event filtering
- Participant permission checks
- Host-only operations

### Data Protection

- Sensitive data encryption
- Secure WebSocket connections
- Audit logging

## Troubleshooting

### Common Issues

1. **Connection Drops**
   - Check network stability
   - Verify server availability
   - Review reconnection settings

2. **Event Loss**
   - Enable event queuing
   - Check event processing logs
   - Verify event handlers

3. **Media Sync Issues**
   - Check time synchronization
   - Verify media URLs
   - Review sync requirements

### Debug Tools

- Event log viewer
- Connection status monitor
- Performance metrics dashboard
- Error tracking system

## Future Enhancements

### Planned Features

1. **Advanced Analytics**
   - Real-time performance metrics
   - User behavior tracking
   - Predictive error detection

2. **Enhanced Resilience**
   - Multi-server failover
   - Event persistence
   - Advanced retry strategies

3. **Performance Optimization**
   - Event compression
   - Selective synchronization
   - Caching strategies

### Extension Points

The system is designed for easy extension:
- Custom event types
- Additional resilience mechanisms
- New media synchronization strategies
- Enhanced monitoring capabilities

## Conclusion

The WebSocket orchestration system provides a robust, scalable, and maintainable solution for real-time round management and media synchronization. It ensures reliable communication between clients and servers while providing comprehensive monitoring and debugging capabilities.

The system is production-ready and includes comprehensive testing, documentation, and monitoring tools to ensure reliable operation in a live environment.
