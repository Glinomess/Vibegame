# Reconnection Flow Implementation

## Overview

This document describes the complete implementation of the reconnection flow for the Erudit Battle application. The system ensures that users don't lose their role and room state when experiencing network interruptions.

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
// Key functions:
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
- Shows error messages when reconnection fails
- Provides manual retry button after multiple failures
- Responsive design with smooth transitions

### Server-Side (Backend)

#### Room Recovery Handler (`server/src/index.ts`)
```typescript
socket.on('room:recover', async (payload, ack) => {
  // Validates participant and room code
  // Joins socket to room
  // Sends current room state
  // Sends active round state if applicable
  // Sends current scoreboard
});
```

## Reconnection Flow

1. **Connection Loss**: WebSocket connection is lost
2. **State Storage**: Room state is already stored in localStorage
3. **Reconnection Attempts**: Socket.io automatically attempts reconnection
4. **Banner Display**: "Reconnecting..." banner appears with attempt counter
5. **State Recovery**: On successful reconnection, `recoverRoomState()` is called
6. **Server Validation**: Server validates roomCode + membershipId + participantId
7. **State Restoration**: Server sends complete room state back to client
8. **Banner Hide**: Reconnection banner disappears on success

## Error Handling

- **Timeout**: 10-second timeout for room recovery
- **Failed Recovery**: Clears stored state and shows error message
- **Max Attempts**: After 5 failed attempts, shows retry button
- **User Feedback**: Clear error messages and retry options

## Testing

### Manual Testing
1. Open the application and join/create a room
2. Open browser developer tools (F12)
3. Go to Network tab and disable network or throttle connection
4. Observe the reconnection banner appearing
5. Re-enable network and verify reconnection
6. Check that room state and user role are preserved

### Test Script
Run `scripts/test-reconnection-flow.ps1` to verify the implementation.

## Key Files Modified

- `src/utils/ws.ts` - Enhanced reconnection logic with timeout and error handling
- `src/components/shared/ReconnectionBanner.vue` - Added error display
- `src/stores/room.ts` - Fixed room state storage to use correct participant ID
- `server/src/index.ts` - Room recovery handler (already implemented)

## Acceptance Criteria Met

✅ **Auto-recovery of role and room state using roomCode + membershipId**
✅ **"Reconnecting..." banner display during reconnection attempts**
✅ **Manual connection breaking triggers automatic reconnection**
✅ **All state is restored after successful reconnection**
✅ **Proper error handling for failed reconnection attempts**
✅ **User-friendly error messages and retry options**

The reconnection flow is now fully implemented and ready for production use.
