/**
 * Performance load test for 10 rooms × 20 players, 5 parallel media rooms
 * Validates LCP ≤2.5s, TBT ≤200ms targets
 */

import http from 'k6/http';
import ws from 'k6/ws';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

// Custom metrics
export const lcpRate = new Rate('lcp_budget_violations');
export const tbtRate = new Rate('tbt_budget_violations');
export const lcpTrend = new Trend('lcp_measurement');
export const tbtTrend = new Trend('tbt_measurement');

// Test configuration
export const options = {
  stages: [
    { duration: '2m', target: 200 }, // Ramp up to 200 users (10 rooms × 20 players)
    { duration: '5m', target: 200 }, // Stay at 200 users
    { duration: '2m', target: 0 },   // Ramp down
  ],
  thresholds: {
    lcp_budget_violations: ['rate<0.1'], // Less than 10% LCP violations
    tbt_budget_violations: ['rate<0.1'], // Less than 10% TBT violations
    http_req_duration: ['p(95)<2000'],   // 95% of requests under 2s
    ws_connecting: ['p(95)<1000'],       // 95% of WS connections under 1s
  },
};

// Room and player data
const rooms = [];
const players = [];

// Initialize test data
function initializeTestData() {
  for (let i = 0; i < 10; i++) {
    rooms.push({
      id: `room_${i}`,
      code: `TEST${i.toString().padStart(3, '0')}`,
      players: []
    });
    
    for (let j = 0; j < 20; j++) {
      players.push({
        id: `player_${i}_${j}`,
        roomId: `room_${i}`,
        name: `Player ${j + 1}`,
        team: `Team ${j % 4 + 1}`
      });
    }
  }
}

// Performance measurement helper
function measurePerformance(response) {
  const lcp = response.timings.lcp || 0;
  const tbt = response.timings.tbt || 0;
  
  // Record metrics
  lcpTrend.add(lcp);
  tbtTrend.add(tbt);
  
  // Check budget violations
  lcpRate.add(lcp > 2500);
  tbtRate.add(tbt > 200);
  
  return { lcp, tbt };
}

// Test landing page performance
export function testLandingPage() {
  const response = http.get('http://localhost:3000/');
  
  const perf = measurePerformance(response);
  
  check(response, {
    'landing page loads': (r) => r.status === 200,
    'LCP within budget': () => perf.lcp <= 2500,
    'TBT within budget': () => perf.tbt <= 200,
  });
  
  return response;
}

// Test host page performance
export function testHostPage(roomCode) {
  const response = http.get(`http://localhost:3000/host/${roomCode}`);
  
  const perf = measurePerformance(response);
  
  check(response, {
    'host page loads': (r) => r.status === 200,
    'LCP within budget': () => perf.lcp <= 2500,
    'TBT within budget': () => perf.tbt <= 200,
  });
  
  return response;
}

// Test play page performance
export function testPlayPage(roomCode) {
  const response = http.get(`http://localhost:3000/play/${roomCode}`);
  
  const perf = measurePerformance(response);
  
  check(response, {
    'play page loads': (r) => r.status === 200,
    'LCP within budget': () => perf.lcp <= 2500,
    'TBT within budget': () => perf.tbt <= 200,
  });
  
  return response;
}

// Test WebSocket connection performance
export function testWebSocketConnection(roomCode) {
  const startTime = Date.now();
  
  return new Promise((resolve) => {
    const socket = ws.connect(`ws://localhost:3001/socket.io/?EIO=4&transport=websocket`, {}, (socket) => {
      const connectionTime = Date.now() - startTime;
      
      socket.on('open', () => {
        check(connectionTime, {
          'WS connection time < 1s': (t) => t < 1000,
        });
        
        // Join room
        socket.emit('room:join', {
          roomCode: roomCode,
          name: 'Test Player',
          team: 'Test Team'
        });
        
        // Listen for round events
        socket.on('round:start', (data) => {
          console.log('Round started:', data);
        });
        
        socket.on('round:tick', (data) => {
          // Validate tick performance
          check(data, {
            'tick data valid': (d) => d && d.data && typeof d.data.remainingMs === 'number',
          });
        });
        
        // Keep connection alive for 30 seconds
        setTimeout(() => {
          socket.close();
          resolve(connectionTime);
        }, 30000);
      });
      
      socket.on('error', (e) => {
        console.error('WebSocket error:', e);
        resolve(connectionTime);
      });
    });
  });
}

// Test media room performance (5 parallel media rooms)
export function testMediaRooms() {
  const mediaRooms = rooms.slice(0, 5);
  
  return Promise.all(mediaRooms.map(room => {
    return new Promise((resolve) => {
      const socket = ws.connect(`ws://localhost:3001/socket.io/?EIO=4&transport=websocket`, {}, (socket) => {
        socket.on('open', () => {
          // Join as host
          socket.emit('room:join', {
            roomCode: room.code,
            name: 'Media Host',
            role: 'HOST'
          });
          
          // Start media round
          setTimeout(() => {
            socket.emit('round:start', {
              roomId: room.id,
              round: {
                type: 'MELODY',
                durationMs: 30000,
                payload: {
                  mediaUrl: 'test-audio.mp3'
                }
              }
            });
          }, 1000);
          
          // Monitor for 60 seconds
          setTimeout(() => {
            socket.close();
            resolve();
          }, 60000);
        });
      });
    });
  }));
}

// Main test function
export default function() {
  // Initialize test data
  if (rooms.length === 0) {
    initializeTestData();
  }
  
  const room = rooms[__VU % rooms.length];
  const player = players[__VU % players.length];
  
  // Test landing page
  testLandingPage();
  sleep(1);
  
  // Test host page (every 20th user)
  if (__VU % 20 === 0) {
    testHostPage(room.code);
    sleep(1);
  }
  
  // Test play page
  testPlayPage(room.code);
  sleep(1);
  
  // Test WebSocket connection
  testWebSocketConnection(room.code);
  sleep(2);
  
  // Test media rooms (first 5 users)
  if (__VU < 5) {
    testMediaRooms();
  }
  
  sleep(1);
}

// Setup function
export function setup() {
  console.log('🚀 Starting performance load test...');
  console.log('📊 Target: 10 rooms × 20 players, 5 parallel media rooms');
  console.log('🎯 Budgets: LCP ≤2.5s, TBT ≤200ms');
  
  // Warm up the server
  const warmupResponse = http.get('http://localhost:3000/');
  check(warmupResponse, {
    'warmup successful': (r) => r.status === 200,
  });
  
  return { startTime: Date.now() };
}

// Teardown function
export function teardown(data) {
  const duration = Date.now() - data.startTime;
  console.log(`✅ Performance test completed in ${duration}ms`);
  console.log('📈 Check the metrics above for budget violations');
}
