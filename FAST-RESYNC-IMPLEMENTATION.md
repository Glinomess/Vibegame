# Fast Time Resync Implementation

## Overview

This document describes the implementation of fast time synchronization before media playback to ensure precise synchronization between multiple clients (≤100ms accuracy).

## Key Features

### 1. Fast Resync Mechanism
- **3 Quick Pings**: Performs 3 simultaneous time pings with minimal delay (10ms between pings)
- **Median Offset Calculation**: Uses median of the 3 ping results for better accuracy
- **Speed Optimization**: Total resync time typically under 200ms
- **Quality Metrics**: Tracks variance and sync quality for monitoring

### 2. Media Playback Synchronization
- **Server Time + Offset**: Uses `getServerTime()` which includes client offset calculation
- **Precise Scheduling**: Schedules media play using `setTimeout` with calculated delay
- **Accuracy Tracking**: Measures and logs actual vs target play time
- **Analytics Integration**: Tracks sync accuracy and resync duration

### 3. Monitoring and Analytics
- **MediaSyncEvent**: New analytics event for tracking synchronization quality
- **Detailed Logging**: Console logs for debugging and monitoring
- **Performance Metrics**: Tracks resync duration, sync accuracy, and offset variance

## Implementation Details

### Client-Side (`src/utils/ws.ts`)

```typescript
export async function performFastResync(): Promise<number> {
  // 3 quick pings with 10ms delay between them
  // Returns resync duration for analytics
  // Uses median offset calculation for accuracy
}
```

### Media Store (`src/stores/media.ts`)

```typescript
async handlePlay(payload) {
  // Check if resync needed before media play
  if (shouldResyncBeforeMedia()) {
    resyncDuration = await performFastResync();
  }
  
  // Schedule media play with serverTime + offset
  const currentServerTime = getServerTime();
  const delay = Math.max(0, payload.serverTimeMs - currentServerTime);
  
  setTimeout(() => {
    // Track sync accuracy
    trackMediaSync({...});
  }, delay);
}
```

### Analytics (`src/utils/analytics.ts`)

```typescript
export interface MediaSyncEvent {
  properties: {
    target_time_ms: number;
    actual_time_ms: number;
    sync_accuracy_ms: number;
    resync_duration_ms: number;
    offset_ms: number;
  };
}
```

## Testing

### Browser Test (`scripts/test-sync.html`)
- Simulates multiple clients
- Visual interface for monitoring sync accuracy
- Real-time statistics and logging

### Server Test (`scripts/test-server-sync.js`)
- Node.js script for automated testing
- Tests actual WebSocket connections
- Measures sync accuracy and performance

### Usage

```bash
# Run server test
node scripts/test-server-sync.js

# With custom parameters
CLIENT_COUNT=5 TEST_DURATION=15000 node scripts/test-server-sync.js
```

## Performance Targets

- **Sync Accuracy**: ≤100ms between clients
- **Resync Speed**: ≤200ms total duration
- **Variance**: <100ms for stable sync
- **Drift Threshold**: >60ms triggers resync

## Monitoring

### Console Logs
```
Starting fast resync (3 quick pings)...
Fast resync completed in 45ms. New offset: -12.34ms
Sync quality - variance: 8.50ms, median: -12.34ms
Scheduling media play in 1500ms (target: 1234567890, current: 1234566390, offset: -12ms)
Media play triggered at 1234567890ms (target: 1234567890ms, accuracy: 0.5ms)
```

### Analytics Events
- `media_sync`: Tracks synchronization accuracy
- `media_desync`: Tracks when resync is needed
- `media_play`: Tracks media playback events

## Configuration

### Resync Triggers
- Insufficient sync samples (<3)
- Time drift >60ms
- High variance in recent samples

### Timing Parameters
- Ping delay: 10ms between pings
- Max samples: 10 (keeps last 10 offsets)
- Sync interval: 2000ms (regular background sync)
- Drift threshold: 60ms

## Troubleshooting

### Common Issues

1. **High Sync Variance**
   - Check network stability
   - Verify server time accuracy
   - Monitor RTT fluctuations

2. **Slow Resync**
   - Check WebSocket connection quality
   - Verify server response times
   - Monitor network latency

3. **Poor Accuracy**
   - Ensure fast resync completes before media play
   - Check for clock drift on client devices
   - Verify server time synchronization

### Debug Logging

Enable detailed logging by checking browser console for:
- Resync timing and quality metrics
- Media play scheduling details
- Sync accuracy measurements
- Offset calculations

## Future Improvements

1. **Adaptive Timing**: Adjust ping delays based on network conditions
2. **Predictive Sync**: Use historical data to predict drift
3. **Quality Scoring**: Implement sync quality scoring system
4. **Auto-Recovery**: Automatic resync on poor quality detection
