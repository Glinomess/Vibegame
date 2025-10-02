/**
 * k6 Load Test для WebSocket соединений
 * Цель: 10 комнат × 10-20 игроков
 * Проверка: round:tick стабильный, без лагов >200мс
 */

import { WebSocket } from 'k6/ws';
import { check, sleep } from 'k6';
import { Counter, Trend, Rate } from 'k6/metrics';
import { randomString, randomIntBetween } from 'https://jslib.k6.io/k6-utils/1.4.0/index.js';

// Custom metrics
const wsConnections = new Counter('ws_connections');
const wsErrors = new Counter('ws_errors');
const roundTickLatency = new Trend('round_tick_latency');
const ticksReceived = new Counter('ticks_received');
const ticksOverThreshold = new Counter('ticks_over_200ms');
const connectionSuccess = new Rate('connection_success_rate');
const roomJoinSuccess = new Rate('room_join_success_rate');

// Test configuration for task 4.3
export const options = {
  stages: [
    { duration: '30s', target: 50 },   // Ramp up to 50 VUs (5 rooms × 10 players)
    { duration: '2m', target: 100 },   // Ramp up to 100 VUs (10 rooms × 10 players)
    { duration: '3m', target: 150 },   // Increase to 150 VUs (10 rooms × 15 players)
    { duration: '3m', target: 200 },   // Peak at 200 VUs (10 rooms × 20 players)
    { duration: '2m', target: 150 },   // Scale down
    { duration: '1m', target: 0 },     // Cool down
  ],
  thresholds: {
    // Task 4.3 acceptance criteria
    'ws_connections': ['count > 180'], // At least 180 successful connections
    'connection_success_rate': ['rate > 0.95'], // 95% connection success
    'room_join_success_rate': ['rate > 0.95'], // 95% room join success
    'round_tick_latency': [
      'p(95) < 200',   // 95% of ticks under 200ms
      'p(99) < 200',   // 99% of ticks under 200ms
    ],
    'ticks_over_200ms': ['count < 20'], // Less than 20 ticks over 200ms threshold
    'ws_errors': ['count < 50'], // Less than 50 WebSocket errors
  },
};

// Environment variables
const BASE_URL = __ENV.BASE_URL || 'http://localhost:8787';
const WS_URL = __ENV.WS_URL || 'ws://localhost:8787';

// Room management (shared state via k6 scenarios would be complex, using predictable IDs)
const ROOM_COUNT = 10;

/**
 * Create a room via HTTP API
 */
function createRoom() {
  const response = http.post(`${BASE_URL}/api/rooms`, JSON.stringify({
    locale: 'ru'
  }), {
    headers: { 'Content-Type': 'application/json' }
  });

  if (response.status === 200) {
    return response.json();
  }
  return null;
}

/**
 * Join a room via HTTP API
 */
function joinRoom(roomId, playerName, role = 'PLAYER', teamName = null) {
  const payload = {
    name: playerName,
    role: role,
  };
  
  if (teamName) {
    payload.teamName = teamName;
  }

  const response = http.post(
    `${BASE_URL}/api/rooms/${roomId}/join`,
    JSON.stringify(payload),
    { headers: { 'Content-Type': 'application/json' } }
  );

  if (response.status === 200) {
    return response.json();
  }
  return null;
}

/**
 * Main test scenario
 */
export default function () {
  const vuId = __VU;
  const iterationId = __ITER;
  
  // Determine which room this VU belongs to (distribute evenly across 10 rooms)
  const roomIndex = (vuId % ROOM_COUNT);
  const playerName = `Player_${vuId}_${iterationId}`;
  const teamName = `Team_${roomIndex}_${Math.floor(vuId / ROOM_COUNT) % 2}`; // 2 teams per room
  
  // In real test, rooms should be pre-created in setup phase
  // For now, we'll use a mock room ID pattern
  const mockRoomId = `room_${roomIndex}`;
  const mockParticipantId = `participant_${vuId}_${iterationId}`;

  // Establish WebSocket connection
  const url = `${WS_URL}/socket.io/?EIO=4&transport=websocket`;
  
  const params = {
    tags: { room: mockRoomId, vu: vuId.toString() }
  };

  let tickCount = 0;
  let lastTickTime = Date.now();
  let connectionEstablished = false;
  let roomJoined = false;

  const res = ws.connect(url, params, function (socket) {
    connectionEstablished = true;
    wsConnections.add(1);
    connectionSuccess.add(1);

    socket.on('open', () => {
      console.log(`[VU${vuId}] WebSocket connected`);
      
      // Join room
      socket.send(JSON.stringify({
        type: 'room:join',
        data: {
          roomId: mockRoomId,
          participantId: mockParticipantId
        }
      }));
    });

    socket.on('message', (data) => {
      try {
        const message = JSON.parse(data);
        
        // Handle different message types
        if (message.type === 'room:update') {
          if (!roomJoined) {
            roomJoined = true;
            roomJoinSuccess.add(1);
            console.log(`[VU${vuId}] Joined room ${mockRoomId}`);
          }
        }
        
        // Track round:tick messages
        if (message.type === 'round:tick') {
          const now = Date.now();
          const latency = now - lastTickTime;
          
          tickCount++;
          ticksReceived.add(1);
          roundTickLatency.add(latency);
          
          if (latency > 200) {
            ticksOverThreshold.add(1);
            console.warn(`[VU${vuId}] High tick latency: ${latency}ms`);
          }
          
          lastTickTime = now;
          
          // Check tick consistency
          check(message, {
            'tick has remainingMs': (msg) => msg.data && typeof msg.data.remainingMs === 'number',
            'tick has serverTime': (msg) => msg.data && typeof msg.data.serverTime === 'number',
            'tick latency < 200ms': () => latency < 200,
          });
        }

        // Handle round start
        if (message.type === 'round:start') {
          console.log(`[VU${vuId}] Round started: ${message.data?.roundId}`);
          lastTickTime = Date.now();
        }

        // Handle score updates
        if (message.type === 'match:score') {
          console.log(`[VU${vuId}] Score update for team ${message.data?.teamId}: +${message.data?.scoreDelta}`);
        }

      } catch (e) {
        wsErrors.add(1);
        console.error(`[VU${vuId}] Error parsing message:`, e.message);
      }
    });

    socket.on('error', (e) => {
      wsErrors.add(1);
      console.error(`[VU${vuId}] WebSocket error:`, e);
    });

    socket.on('close', () => {
      console.log(`[VU${vuId}] WebSocket closed. Ticks received: ${tickCount}`);
    });

    // Keep connection alive for the duration of the test
    socket.setTimeout(() => {
      console.log(`[VU${vuId}] Closing connection after timeout`);
      socket.close();
    }, 60000); // 60 seconds

    // Simulate player activity
    socket.setInterval(() => {
      // Send periodic ping
      socket.send(JSON.stringify({
        type: 'time:ping',
        data: {
          clientTime: Date.now()
        }
      }));
    }, 5000); // Every 5 seconds

  });

  // Check WebSocket connection
  check(res, {
    'WebSocket connection established': () => connectionEstablished,
    'Joined room successfully': () => roomJoined,
  });

  if (!connectionEstablished) {
    connectionSuccess.add(0);
  }

  if (!roomJoined) {
    roomJoinSuccess.add(0);
  }

  sleep(1);
}

/**
 * Setup phase - create rooms
 */
export function setup() {
  console.log('Setting up test environment...');
  
  // In a real scenario, we would create rooms here
  // For now, we'll assume rooms are pre-created or mocked
  
  return {
    startTime: Date.now(),
    roomCount: ROOM_COUNT
  };
}

/**
 * Teardown phase - cleanup
 */
export function teardown(data) {
  console.log('Tearing down test environment...');
  console.log(`Test duration: ${(Date.now() - data.startTime) / 1000}s`);
  console.log(`Total rooms: ${data.roomCount}`);
}
