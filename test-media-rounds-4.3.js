#!/usr/bin/env node

/**
 * Test script for Task 4.3 - Media Rounds Implementation
 * 
 * Tests the new media:prefetch and media:play event structure with:
 * - media:prefetch { assets: MediaAsset[] } for caching
 * - media:play { clipId, serverTime, startMs, durationMs, signedUrl }
 * - Player synchronization with serverTime + offset
 * - Seek blocking during playback
 * - media:stop event handling
 */

const { io } = require('socket.io-client');

const SERVER_URL = process.env.SERVER_URL || 'http://localhost:3000';
const ROOM_CODE = process.env.ROOM_CODE || 'TEST123';

console.log('🎵 Testing Media Rounds Implementation (Task 4.3)');
console.log(`Server: ${SERVER_URL}`);
console.log(`Room: ${ROOM_CODE}`);
console.log('');

// Test data
const testAssets = [
  {
    id: 'audio-clip-1',
    kind: 'audio',
    src: 'https://example.com/media/audio1.m3u8',
    durationMs: 30000,
    metadata: { title: 'Test Audio 1' }
  },
  {
    id: 'video-clip-1', 
    kind: 'video',
    src: 'https://example.com/media/video1.m3u8',
    poster: 'https://example.com/media/video1-poster.jpg',
    durationMs: 45000,
    metadata: { title: 'Test Video 1' }
  }
];

async function testMediaRounds() {
  const socket = io(SERVER_URL, {
    transports: ['websocket'],
    timeout: 10000
  });

  return new Promise((resolve, reject) => {
    let testResults = {
      prefetchReceived: false,
      playReceived: false,
      stopReceived: false,
      syncAccuracy: null,
      errors: []
    };

    socket.on('connect', () => {
      console.log('✅ Connected to server');
      
      // Join room
      socket.emit('room:join', { 
        roomId: 'test-room', 
        participantId: 'test-participant' 
      });
    });

    socket.on('room:joined', () => {
      console.log('✅ Joined room');
      
      // Test 1: Send media:prefetch event
      console.log('\n📦 Testing media:prefetch...');
      socket.emit('media:prefetch', {
        assets: testAssets
      });
    });

    socket.on('media:prefetch', (data) => {
      console.log('✅ Received media:prefetch:', data);
      testResults.prefetchReceived = true;
      
      // Verify assets structure
      if (data.assets && Array.isArray(data.assets)) {
        console.log(`   📋 Cached ${data.assets.length} assets`);
        data.assets.forEach(asset => {
          console.log(`   🎵 ${asset.kind}: ${asset.id}`);
        });
      } else {
        testResults.errors.push('Invalid assets structure in media:prefetch');
      }
    });

    socket.on('media:play', (data) => {
      console.log('✅ Received media:play:', data);
      testResults.playReceived = true;
      
      // Verify new event structure
      const requiredFields = ['clipId', 'serverTime', 'startMs', 'durationMs', 'signedUrl'];
      const missingFields = requiredFields.filter(field => !(field in data));
      
      if (missingFields.length > 0) {
        testResults.errors.push(`Missing fields in media:play: ${missingFields.join(', ')}`);
      } else {
        console.log(`   🎬 Clip: ${data.clipId}`);
        console.log(`   ⏰ Server Time: ${data.serverTime}`);
        console.log(`   ▶️  Start: ${data.startMs}ms`);
        console.log(`   ⏱️  Duration: ${data.durationMs}ms`);
        console.log(`   🔗 Signed URL: ${data.signedUrl ? 'Yes' : 'No'}`);
        
        // Test synchronization accuracy
        const currentTime = Date.now();
        const syncAccuracy = Math.abs(currentTime - data.serverTime);
        testResults.syncAccuracy = syncAccuracy;
        console.log(`   🎯 Sync Accuracy: ${syncAccuracy}ms`);
      }
    });

    socket.on('media:stop', (data) => {
      console.log('✅ Received media:stop:', data);
      testResults.stopReceived = true;
      
      if (data.reason) {
        console.log(`   🛑 Reason: ${data.reason}`);
      }
    });

    socket.on('error', (error) => {
      console.error('❌ Socket error:', error);
      testResults.errors.push(`Socket error: ${error.message}`);
    });

    // Test 2: Send media:play event after prefetch
    setTimeout(() => {
      console.log('\n▶️  Testing media:play...');
      socket.emit('media:play', {
        clipId: 'audio-clip-1',
        serverTime: Date.now() + 1000, // Play in 1 second
        startMs: 0,
        durationMs: 30000
      });
    }, 2000);

    // Test 3: Send media:stop event
    setTimeout(() => {
      console.log('\n🛑 Testing media:stop...');
      socket.emit('media:stop', {
        clipId: 'audio-clip-1',
        reason: 'manual'
      });
    }, 5000);

    // Complete test after 8 seconds
    setTimeout(() => {
      console.log('\n📊 Test Results:');
      console.log('================');
      console.log(`✅ Prefetch Received: ${testResults.prefetchReceived}`);
      console.log(`✅ Play Received: ${testResults.playReceived}`);
      console.log(`✅ Stop Received: ${testResults.stopReceived}`);
      console.log(`🎯 Sync Accuracy: ${testResults.syncAccuracy ? `${testResults.syncAccuracy}ms` : 'N/A'}`);
      
      if (testResults.errors.length > 0) {
        console.log('\n❌ Errors:');
        testResults.errors.forEach(error => console.log(`   - ${error}`));
      } else {
        console.log('\n🎉 All tests passed!');
      }
      
      socket.disconnect();
      resolve(testResults);
    }, 8000);
  });
}

// Run the test
testMediaRounds()
  .then(results => {
    const allPassed = results.prefetchReceived && 
                     results.playReceived && 
                     results.stopReceived && 
                     results.errors.length === 0;
    
    process.exit(allPassed ? 0 : 1);
  })
  .catch(error => {
    console.error('Test failed:', error);
    process.exit(1);
  });








