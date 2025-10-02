#!/usr/bin/env node

/**
 * Simple WebSocket connection test
 * Tests basic WebSocket connectivity without database dependencies
 */

const { io } = require('socket.io-client');

const SERVER_URL = process.env.SERVER_URL || 'http://localhost:3001';

console.log('🧪 Starting simple WebSocket test...');
console.log('Server URL:', SERVER_URL);

let testResults = {
  connection: false,
  timeSync: false,
  disconnect: false
};

let timeSyncCount = 0;

const socket = io(SERVER_URL, {
  autoConnect: true,
  reconnection: false,
  timeout: 10000
});

// Test connection
socket.on('connect', () => {
  console.log('✅ WebSocket connected successfully');
  testResults.connection = true;
});

socket.on('meta:time', (event) => {
  timeSyncCount++;
  console.log(`🕐 Received meta:time event #${timeSyncCount}:`, event);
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
  testResults.disconnect = true;
});

// Test timeout
setTimeout(() => {
  console.log('\n📊 Test Results:');
  console.log('================');
  console.log('Connection:', testResults.connection ? '✅' : '❌');
  console.log('Time Sync:', testResults.timeSync ? '✅' : '❌');
  console.log('Time Sync Events:', timeSyncCount);
  
  const allPassed = testResults.connection && testResults.timeSync;
  console.log('\nOverall Result:', allPassed ? '✅ ALL TESTS PASSED' : '❌ SOME TESTS FAILED');
  
  socket.disconnect();
  process.exit(allPassed ? 0 : 1);
}, 10000);

// Cleanup on exit
process.on('SIGINT', () => {
  console.log('\n🛑 Test interrupted');
  socket.disconnect();
  process.exit(1);
});
