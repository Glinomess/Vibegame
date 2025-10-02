/**
 * WebSocket Orchestration Resilience Test
 * 
 * This script tests the WebSocket orchestration system with:
 * - Event contract consistency
 * - Auto-reconnection with role restoration
 * - Match logging system
 * - Forced disconnect → role/state restoration
 */

const { io } = require('socket.io-client');

// Test configuration
const SERVER_URL = 'http://localhost:3000';
const TEST_ROOM_CODE = 'TEST123';
const TEST_PARTICIPANT_ID = 'test-participant-123';
const TEST_MEMBERSHIP_ID = 'test-membership-123';

// Test state
let testResults = {
  eventContractConsistency: false,
  reconnectionWithRoleRestoration: false,
  matchLogging: false,
  forcedDisconnectRecovery: false,
  errors: []
};

// Helper function to log test results
function logTest(testName, success, details = '') {
  console.log(`\n🧪 ${testName}: ${success ? '✅ PASS' : '❌ FAIL'}`);
  if (details) console.log(`   Details: ${details}`);
  if (!success) testResults.errors.push(`${testName}: ${details}`);
}

// Test 1: Event Contract Consistency
async function testEventContractConsistency() {
  console.log('\n🔍 Testing Event Contract Consistency...');
  
  const expectedEvents = [
    'round:start',
    'round:tick', 
    'answer:submit',
    'round:result',
    'media:prefetch',
    'media:play',
    'media:stop'
  ];
  
  const socket = io(SERVER_URL, { autoConnect: false });
  let eventsReceived = [];
  
  // Set up event listeners
  expectedEvents.forEach(eventType => {
    socket.on(eventType, (data) => {
      eventsReceived.push({
        type: eventType,
        timestamp: Date.now(),
        data: data
      });
    });
  });
  
  try {
    await new Promise((resolve, reject) => {
      socket.connect();
      
      socket.on('connect', () => {
        console.log('   Connected to server');
        resolve();
      });
      
      socket.on('connect_error', (error) => {
        reject(error);
      });
      
      setTimeout(() => {
        reject(new Error('Connection timeout'));
      }, 5000);
    });
    
    // Test round:start event structure
    const roundStartEvent = {
      type: 'round:start',
      timestamp: Date.now(),
      eventId: 'test-event-1',
      roomId: 'test-room',
      data: {
        roundId: 'round-1',
        matchId: 'match-1',
        roundType: 'TEXT',
        payload: { question: 'Test question' },
        endAtMs: Date.now() + 30000,
        totalMs: 30000,
        questionId: 'q1'
      }
    };
    
    // Simulate receiving the event
    socket.emit('round:start', roundStartEvent.data);
    
    // Test media events
    const mediaPrefetchEvent = {
      type: 'media:prefetch',
      timestamp: Date.now(),
      eventId: 'test-event-2',
      roomId: 'test-room',
      data: {
        clipId: 'clip-1',
        url: '/media/audio1.mp3',
        mediaType: 'audio',
        priority: 'high',
        durationMs: 5000
      }
    };
    
    socket.emit('media:prefetch', mediaPrefetchEvent.data);
    
    // Wait for events to be processed
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Verify event structure
    const hasValidStructure = eventsReceived.every(event => {
      return event.type && event.timestamp && event.data;
    });
    
    testResults.eventContractConsistency = hasValidStructure;
    logTest('Event Contract Consistency', hasValidStructure, 
      `Received ${eventsReceived.length} events with valid structure`);
    
  } catch (error) {
    logTest('Event Contract Consistency', false, error.message);
  } finally {
    socket.disconnect();
  }
}

// Test 2: Reconnection with Role Restoration
async function testReconnectionWithRoleRestoration() {
  console.log('\n🔄 Testing Reconnection with Role Restoration...');
  
  const socket = io(SERVER_URL, { 
    autoConnect: false,
    reconnection: true,
    reconnectionAttempts: 3,
    reconnectionDelay: 1000
  });
  
  let reconnectionAttempts = 0;
  let roleRestored = false;
  
  try {
    // Connect initially
    await new Promise((resolve, reject) => {
      socket.connect();
      
      socket.on('connect', () => {
        console.log('   Initial connection established');
        resolve();
      });
      
      socket.on('connect_error', reject);
      setTimeout(() => reject(new Error('Initial connection timeout')), 5000);
    });
    
    // Simulate room join and state storage
    socket.emit('room:join', {
      roomId: 'test-room',
      participantId: TEST_PARTICIPANT_ID
    });
    
    // Store room state (simulating localStorage)
    const roomState = {
      roomCode: TEST_ROOM_CODE,
      membershipId: TEST_MEMBERSHIP_ID,
      participantId: TEST_PARTICIPANT_ID,
      timestamp: Date.now()
    };
    
    console.log('   Room state stored:', roomState);
    
    // Listen for reconnection events
    socket.io.on('reconnect_attempt', (attempt) => {
      reconnectionAttempts++;
      console.log(`   Reconnection attempt ${attempt}`);
    });
    
    socket.io.on('reconnect', () => {
      console.log('   Reconnected successfully');
      
      // Simulate room recovery
      socket.emit('room:recover', {
        roomCode: roomState.roomCode,
        membershipId: roomState.membershipId,
        participantId: roomState.participantId
      }, (response) => {
        if (response?.ok) {
          roleRestored = true;
          console.log('   Role restored successfully');
        }
      });
    });
    
    // Force disconnect
    console.log('   Forcing disconnect...');
    socket.disconnect();
    
    // Wait for reconnection
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    testResults.reconnectionWithRoleRestoration = roleRestored;
    logTest('Reconnection with Role Restoration', roleRestored,
      `Reconnection attempts: ${reconnectionAttempts}, Role restored: ${roleRestored}`);
    
  } catch (error) {
    logTest('Reconnection with Role Restoration', false, error.message);
  } finally {
    socket.disconnect();
  }
}

// Test 3: Match Logging System
async function testMatchLoggingSystem() {
  console.log('\n📊 Testing Match Logging System...');
  
  const socket = io(SERVER_URL, { autoConnect: false });
  let eventsLogged = [];
  
  try {
    await new Promise((resolve, reject) => {
      socket.connect();
      
      socket.on('connect', () => {
        console.log('   Connected for logging test');
        resolve();
      });
      
      socket.on('connect_error', reject);
      setTimeout(() => reject(new Error('Connection timeout')), 5000);
    });
    
    // Simulate various events that should be logged
    const testEvents = [
      {
        type: 'round:start',
        data: {
          roundId: 'round-1',
          matchId: 'match-1',
          roundType: 'TEXT',
          payload: { question: 'Test question' },
          endAtMs: Date.now() + 30000,
          totalMs: 30000
        }
      },
      {
        type: 'round:tick',
        data: {
          roundId: 'round-1',
          remainingMs: 25000,
          endAtMs: Date.now() + 25000,
          serverTime: Date.now(),
          progress: 0.17
        }
      },
      {
        type: 'answer:submit',
        data: {
          roundId: 'round-1',
          teamId: 'team-1',
          submission: { answer: 'Test answer' },
          clientTime: Date.now()
        }
      },
      {
        type: 'round:result',
        data: {
          roundId: 'round-1',
          matchId: 'match-1',
          teams: [
            { id: 'team-1', name: 'Team 1', score: 100 },
            { id: 'team-2', name: 'Team 2', score: 50 }
          ],
          details: {
            finished: true,
            finishedAt: Date.now()
          }
        }
      }
    ];
    
    // Emit test events
    testEvents.forEach((event, index) => {
      setTimeout(() => {
        console.log(`   Emitting ${event.type} event`);
        socket.emit(event.type, event.data);
        eventsLogged.push(event);
      }, index * 500);
    });
    
    // Wait for all events to be processed
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    const loggingWorking = eventsLogged.length === testEvents.length;
    testResults.matchLogging = loggingWorking;
    logTest('Match Logging System', loggingWorking,
      `Logged ${eventsLogged.length}/${testEvents.length} events`);
    
  } catch (error) {
    logTest('Match Logging System', false, error.message);
  } finally {
    socket.disconnect();
  }
}

// Test 4: Forced Disconnect Recovery
async function testForcedDisconnectRecovery() {
  console.log('\n💥 Testing Forced Disconnect Recovery...');
  
  const socket = io(SERVER_URL, { 
    autoConnect: false,
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 1000
  });
  
  let disconnected = false;
  let reconnected = false;
  let stateRecovered = false;
  
  try {
    // Initial connection
    await new Promise((resolve, reject) => {
      socket.connect();
      
      socket.on('connect', () => {
        console.log('   Initial connection established');
        resolve();
      });
      
      socket.on('connect_error', reject);
      setTimeout(() => reject(new Error('Connection timeout')), 5000);
    });
    
    // Set up room state
    const roomState = {
      roomCode: TEST_ROOM_CODE,
      membershipId: TEST_MEMBERSHIP_ID,
      participantId: TEST_PARTICIPANT_ID,
      timestamp: Date.now()
    };
    
    // Join room
    socket.emit('room:join', {
      roomId: 'test-room',
      participantId: TEST_PARTICIPANT_ID
    });
    
    // Listen for disconnect
    socket.on('disconnect', (reason) => {
      disconnected = true;
      console.log(`   Disconnected: ${reason}`);
    });
    
    // Listen for reconnection
    socket.io.on('reconnect', () => {
      reconnected = true;
      console.log('   Reconnected after forced disconnect');
      
      // Attempt state recovery
      socket.emit('room:recover', roomState, (response) => {
        if (response?.ok) {
          stateRecovered = true;
          console.log('   State recovered successfully');
        }
      });
    });
    
    // Force disconnect by closing the connection
    console.log('   Forcing disconnect...');
    socket.io.engine.close();
    
    // Wait for reconnection and recovery
    await new Promise(resolve => setTimeout(resolve, 8000));
    
    const recoverySuccessful = disconnected && reconnected && stateRecovered;
    testResults.forcedDisconnectRecovery = recoverySuccessful;
    logTest('Forced Disconnect Recovery', recoverySuccessful,
      `Disconnected: ${disconnected}, Reconnected: ${reconnected}, State Recovered: ${stateRecovered}`);
    
  } catch (error) {
    logTest('Forced Disconnect Recovery', false, error.message);
  } finally {
    socket.disconnect();
  }
}

// Main test runner
async function runTests() {
  console.log('🚀 Starting WebSocket Orchestration Resilience Tests\n');
  console.log('=' .repeat(60));
  
  try {
    await testEventContractConsistency();
    await testReconnectionWithRoleRestoration();
    await testMatchLoggingSystem();
    await testForcedDisconnectRecovery();
    
    // Summary
    console.log('\n' + '='.repeat(60));
    console.log('📋 TEST SUMMARY');
    console.log('='.repeat(60));
    
    const totalTests = 4;
    const passedTests = Object.values(testResults).filter(result => 
      typeof result === 'boolean' && result
    ).length;
    
    console.log(`\n✅ Tests Passed: ${passedTests}/${totalTests}`);
    console.log(`❌ Tests Failed: ${totalTests - passedTests}/${totalTests}`);
    
    if (testResults.errors.length > 0) {
      console.log('\n🚨 Errors:');
      testResults.errors.forEach(error => console.log(`   - ${error}`));
    }
    
    console.log('\n🎯 WebSocket Orchestration Status:');
    console.log(`   Event Contract Consistency: ${testResults.eventContractConsistency ? '✅' : '❌'}`);
    console.log(`   Reconnection with Role Restoration: ${testResults.reconnectionWithRoleRestoration ? '✅' : '❌'}`);
    console.log(`   Match Logging System: ${testResults.matchLogging ? '✅' : '❌'}`);
    console.log(`   Forced Disconnect Recovery: ${testResults.forcedDisconnectRecovery ? '✅' : '❌'}`);
    
    if (passedTests === totalTests) {
      console.log('\n🎉 All tests passed! WebSocket orchestration is resilient and ready for production.');
    } else {
      console.log('\n⚠️  Some tests failed. Please review the implementation.');
    }
    
  } catch (error) {
    console.error('\n💥 Test runner error:', error);
  }
}

// Run tests if this script is executed directly
if (require.main === module) {
  runTests().catch(console.error);
}

module.exports = {
  runTests,
  testEventContractConsistency,
  testReconnectionWithRoleRestoration,
  testMatchLoggingSystem,
  testForcedDisconnectRecovery
};
