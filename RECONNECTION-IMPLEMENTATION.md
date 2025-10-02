# Auto-Reconnection and Resilience Implementation

## Overview

This document describes the implementation of auto-reconnection and resilience features for the Erudit Battle application. The system ensures that users don't lose their role and state when experiencing network interruptions.

## Features Implemented

### 1. Auto-Reconnection Logic
- **Exponential backoff**: Reconnection attempts start at 1 second and increase up to 30 seconds
- **Maximum attempts**: 5 reconnection attempts before giving up
- **Automatic recovery**: Room state is automatically restored after successful reconnection
- **Visual feedback**: PWA banner shows reconnection status to users

### 2. Room State Persistence
- **LocalStorage storage**: Room state (roomCode, membershipId, participantId) is stored locally
- **State expiration**: Stored state expires after 1 hour for security
- **Automatic cleanup**: State is cleared on successful reconnection or after failed attempts

### 3. Server-Side Recovery
- **Room recovery endpoint**: `room:recover` event handler on the server
- **State validation**: Verifies room code, membership ID, and participant ID
- **Complete state restoration**: Sends current room state, active rounds, and scoreboard

## Implementation Details

### Client-Side (Frontend)

#### WebSocket Utils (`src/utils/ws.ts`)
```typescript
// Key functions added:
- storeRoomState(roomCode, membershipId, participantId)
- clearStoredRoomState()
- getStoredRoomState()
- recoverRoomState()
```

#### Room Store (`src/stores/room.ts`)
- Automatically stores room state when joining/creating rooms
- Clears stored state when leaving rooms
- Integrates with WebSocket reconnection logic

#### PWA Reconnection Banner (`src/components/shared/ReconnectionBanner.vue`)
- Shows reconnection status with spinner animation
- Displays attempt counter
- Provides manual retry button after multiple failures
- Responsive design with smooth transitions

### Server-Side (Backend)

#### Room Recovery Handler (`server/src/index.ts`)
```typescript
socket.on('room:recover', async (payload, ack) => {
  // Validates participant and room
  // Restores socket connection
  // Sends current room state
  // Sends active round state if applicable
  // Sends current scoreboard
});
```

## Usage

### Automatic Reconnection
The system automatically handles reconnection without user intervention:

1. **Network interruption detected**
2. **Reconnection banner appears**
3. **Automatic reconnection attempts begin**
4. **Room state is restored upon successful connection**
5. **Banner disappears**

### Manual Testing
Use the test page at `scripts/test-reconnection.html` to simulate various scenarios:

- Network loss simulation
- Server restart simulation
- Slow connection testing
- Room recovery testing

## Configuration

### Reconnection Settings
```typescript
const maxReconnectAttempts = 5;
const reconnectDelay = 1000; // Start with 1 second
const maxReconnectDelay = 30000; // Max 30 seconds
```

### State Storage
```typescript
const RECONNECT_STORAGE_KEY = 'erudit-reconnect-state';
const STATE_EXPIRY = 60 * 60 * 1000; // 1 hour
```

## Security Considerations

1. **State expiration**: Stored room state expires after 1 hour
2. **Server validation**: All recovery attempts are validated on the server
3. **Membership verification**: Participant membership is verified before state restoration
4. **Room code validation**: Room code must match the participant's room

## Error Handling

### Client-Side Errors
- **Invalid stored state**: Automatically cleared and user redirected
- **Reconnection failures**: User notified and manual retry option provided
- **Network errors**: Graceful degradation with retry mechanisms

### Server-Side Errors
- **Invalid participant**: Returns error and clears client state
- **Room not found**: Returns error and clears client state
- **Membership mismatch**: Returns error and clears client state

## Testing

### Manual Testing Steps
1. **Start the application** and join/create a room
2. **Simulate network loss** (disable network adapter or use browser dev tools)
3. **Verify reconnection banner appears**
4. **Restore network** and verify automatic reconnection
5. **Confirm room state is restored** (role, team, scores, active rounds)

### Automated Testing
The test page provides various simulation scenarios:
- Network interruption
- Server restart
- Slow connections
- Room recovery testing

## Browser Compatibility

- **Modern browsers**: Full support with WebSocket and LocalStorage
- **PWA support**: Reconnection banner works in PWA mode
- **Mobile browsers**: Responsive design for mobile devices

## Performance Considerations

- **Minimal storage**: Only essential state is stored locally
- **Efficient reconnection**: Exponential backoff prevents server overload
- **State cleanup**: Automatic cleanup prevents storage bloat
- **Memory management**: Proper cleanup of event listeners and timers

## Future Enhancements

1. **Offline mode**: Queue actions when offline and sync when reconnected
2. **Connection quality monitoring**: Adjust reconnection strategy based on connection quality
3. **User preferences**: Allow users to configure reconnection behavior
4. **Analytics**: Track reconnection success rates and failure patterns

## Troubleshooting

### Common Issues

1. **State not restored**: Check browser LocalStorage and clear if corrupted
2. **Infinite reconnection**: Check server availability and network connectivity
3. **Role lost**: Verify room code and participant ID are correct
4. **Banner not showing**: Check component registration and CSS classes

### Debug Information

Enable debug logging by setting:
```javascript
localStorage.setItem('erudit-debug', 'true');
```

This will log detailed reconnection information to the browser console.
