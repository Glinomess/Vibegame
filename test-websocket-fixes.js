#!/usr/bin/env node

/**
 * Test script to verify WebSocket fixes
 * This script tests the critical issues that were blocking testing:
 * 1. WebSocket event handlers not executing
 * 2. Rate limiting too aggressive
 * 3. Game rounds not testable
 * 4. Timer/media synchronization
 */

const { io } = require('socket.io-client');
const http = require('http');

const SERVER_URL = process.env.SERVER_URL || 'http://localhost:3001';
const TEST_ROOM_ID = 'test-room-' + Date.now();
const TEST_PARTICIPANT_ID = 'test-participant-' + Date.now();

console.log('🧪 Starting WebSocket fixes test...');
console.log('Server URL:', SERVER_URL);
console.log('Test Room ID:', TEST_ROOM_ID);
console.log('Test Participant ID:', TEST_PARTICIPANT_ID);

// Helper function to make HTTP requests
function makeRequest(options, data) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => body += chunk);
      res.on('end', () => {
        try {
          const result = JSON.parse(body);
          resolve({ status: res.statusCode, data: result });
        } catch (e) {
          resolve({ status: res.statusCode, data: body });
        }
      });
    });
    
    req.on('error', reject);
    
    if (data) {
      req.write(JSON.stringify(data));
    }
    
    req.end();
  });
}

// Create room via API
async function createRoom() {
  const options = {
    hostname: 'localhost',
    port: 3001,
    path: '/api/rooms',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    }
  };
  
  const data = { locale: 'ru' };
  const response = await makeRequest(options, data);
  
  if (response.status === 200) {
    return response.data;
  }
  
  throw new Error(`Failed to create room: ${response.status} ${JSON.stringify(response.data)}`);
}

// Join room via API
async function joinRoom(roomId, participantId) {
  const options = {
    hostname: 'localhost',
    port: 3001,
    path: `/api/rooms/${roomId}/join`,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    }
  };
  
  const data = {
    name: 'Test User',
    role: 'HOST'
  };
  
  const response = await makeRequest(options, data);
  
  if (response.status === 200) {
    return response.data;
  }
  
  throw new Error(`Failed to join room: ${response.status} ${JSON.stringify(response.data)}`);
}

let testResults = {
  connection: false,
  eventHandlers: false,
  rateLimiting: false,
  roundStart: false,
  roundTick: false,
  timeSync: false
};

let eventCount = 0;
let tickCount = 0;
let lastTickTime = 0;
let roomData = null;
let participantData = null;

// Main test function
async function runTest() {
  try {
    // Step 1: Create room via API
    console.log('🏠 Creating room via API...');
    roomData = await createRoom();
    console.log('✅ Room created:', roomData.id);
    
    // Step 2: Join room via API
    console.log('👤 Joining room via API...');
    participantData = await joinRoom(roomData.id, TEST_PARTICIPANT_ID);
    console.log('✅ Joined room:', participantData.participantId);
    
    // Step 3: Connect via WebSocket
    console.log('🔌 Connecting via WebSocket...');
    const socket = io(SERVER_URL, {
      autoConnect: true,
      reconnection: false,
      timeout: 10000
    });
    
    // Test connection
    socket.on('connect', () => {
      console.log('✅ WebSocket connected successfully');
      testResults.connection = true;
      
      // Test room join via WebSocket
      socket.emit('room:join', { 
        roomId: roomData.id, 
        participantId: participantData.participantId 
      }, (ack) => {
        if (ack?.ok) {
          console.log('✅ Room joined successfully via WebSocket');
          testResults.eventHandlers = true;
          
          // Test rate limiting by sending multiple requests quickly
          console.log('🧪 Testing rate limiting...');
          let rateLimitTestCount = 0;
          const rateLimitTest = setInterval(() => {
            socket.emit('round:start', {
              roomId: roomData.id,
              round: {
                type: 'BLITZ',
                durationMs: 10000,
                questionId: 'test-question'
              }
            }, (ack) => {
              rateLimitTestCount++;
              if (ack?.ok) {
                console.log(`✅ Round start ${rateLimitTestCount} succeeded`);
                testResults.rateLimiting = true;
                testResults.roundStart = true;
              } else if (ack?.error?.includes('Rate limited')) {
                console.log(`⚠️ Rate limited at request ${rateLimitTestCount} (expected)`);
                testResults.rateLimiting = true;
                clearInterval(rateLimitTest);
              } else {
                console.log(`❌ Round start ${rateLimitTestCount} failed:`, ack?.error);
              }
            });
            
            if (rateLimitTestCount >= 5) {
              clearInterval(rateLimitTest);
            }
          }, 100);
        } else {
          console.log('❌ Room join failed:', ack);
        }
      });
    });
    
    // Test event handlers
    socket.on('round:start', (event) => {
      eventCount++;
      console.log('🔔 Received round:start event:', event);
      if (event.type && event.timestamp && event.eventId && event.data) {
        console.log('✅ Event structure is correct');
        testResults.eventHandlers = true;
      } else {
        console.log('❌ Event structure is incorrect:', event);
      }
    });

    socket.on('round:tick', (event) => {
      tickCount++;
      console.log('⏰ Received round:tick event:', event);
      if (event.type && event.timestamp && event.eventId && event.data) {
        console.log('✅ Tick event structure is correct');
        testResults.roundTick = true;
        
        const now = Date.now();
        if (lastTickTime > 0) {
          const interval = now - lastTickTime;
          console.log(`⏱️ Tick interval: ${interval}ms`);
          if (interval >= 900 && interval <= 1100) {
            console.log('✅ Tick timing is correct');
          } else {
            console.log('⚠️ Tick timing is off');
          }
        }
        lastTickTime = now;
      } else {
        console.log('❌ Tick event structure is incorrect:', event);
      }
    });

    socket.on('meta:time', (event) => {
      console.log('🕐 Received meta:time event:', event);
      if (event.type && event.timestamp && event.eventId && event.data?.serverTime) {
        console.log('✅ Time sync event structure is correct');
        testResults.timeSync = true;
      } else {
        console.log('❌ Time sync event structure is incorrect:', event);
      }
    });

    socket.on('connect_error', (error) => {
      console.log('❌ Connection failed:', error.message);
    });

    socket.on('disconnect', (reason) => {
      console.log('🔌 Disconnected:', reason);
    });

    // Test timeout
    setTimeout(() => {
      console.log('\n📊 Test Results:');
      console.log('================');
      console.log('Connection:', testResults.connection ? '✅' : '❌');
      console.log('Event Handlers:', testResults.eventHandlers ? '✅' : '❌');
      console.log('Rate Limiting:', testResults.rateLimiting ? '✅' : '❌');
      console.log('Round Start:', testResults.roundStart ? '✅' : '❌');
      console.log('Round Tick:', testResults.roundTick ? '✅' : '❌');
      console.log('Time Sync:', testResults.timeSync ? '✅' : '❌');
      console.log('Events Received:', eventCount);
      console.log('Ticks Received:', tickCount);
      
      const allPassed = Object.values(testResults).every(result => result === true);
      console.log('\nOverall Result:', allPassed ? '✅ ALL TESTS PASSED' : '❌ SOME TESTS FAILED');
      
      process.exit(allPassed ? 0 : 1);
    }, 15000);
    
  } catch (error) {
    console.error('❌ Test setup failed:', error.message);
    process.exit(1);
  }
}

// Run the test
runTest();

// Cleanup on exit
process.on('SIGINT', () => {
  console.log('\n🛑 Test interrupted');
  process.exit(1);
});
