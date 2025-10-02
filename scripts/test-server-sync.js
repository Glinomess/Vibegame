#!/usr/bin/env node

/**
 * Server-side time synchronization test
 * Tests the time:ping endpoint and time sync accuracy
 */

const io = require('socket.io-client');

const SERVER_URL = process.env.SERVER_URL || 'http://localhost:3000';
const CLIENT_COUNT = parseInt(process.env.CLIENT_COUNT) || 3;
const TEST_DURATION = parseInt(process.env.TEST_DURATION) || 10000; // 10 seconds

class SyncTestClient {
  constructor(id) {
    this.id = id;
    this.socket = null;
    this.connected = false;
    this.offsets = [];
    this.syncResults = [];
    this.startTime = Date.now();
  }

  async connect() {
    return new Promise((resolve, reject) => {
      this.socket = io(SERVER_URL, {
        transports: ['websocket'],
        timeout: 5000
      });

      this.socket.on('connect', () => {
        this.connected = true;
        console.log(`Client ${this.id}: Connected`);
        resolve();
      });

      this.socket.on('connect_error', (error) => {
        console.error(`Client ${this.id}: Connection failed:`, error.message);
        reject(error);
      });

      this.socket.on('meta:time', (data) => {
        const clientTime = Date.now();
        const serverTime = data.serverTime;
        const offset = serverTime - clientTime;
        this.offsets.push(offset);
      });
    });
  }

  async performFastResync() {
    if (!this.connected) return 0;

    const startTime = Date.now();
    const pingPromises = [];

    console.log(`Client ${this.id}: Starting fast resync (3 pings)...`);

    for (let i = 0; i < 3; i++) {
      const promise = new Promise((resolve) => {
        const clientTime = Date.now();
        this.socket.emit('time:ping', { clientTime }, (response) => {
          const rtt = Date.now() - clientTime;
          const offset = (response.serverTime - clientTime) - (rtt / 2);
          resolve(offset);
        });
      });
      pingPromises.push(promise);

      // Small delay between pings
      if (i < 2) {
        await new Promise(resolve => setTimeout(resolve, 10));
      }
    }

    try {
      const offsets = await Promise.all(pingPromises);
      
      // Calculate median offset
      const sortedOffsets = [...offsets].sort((a, b) => a - b);
      const medianOffset = sortedOffsets.length % 2 === 0 
        ? (sortedOffsets[sortedOffsets.length / 2 - 1] + sortedOffsets[sortedOffsets.length / 2]) / 2
        : sortedOffsets[Math.floor(sortedOffsets.length / 2)];

      const duration = Date.now() - startTime;
      console.log(`Client ${this.id}: Fast resync completed in ${duration}ms, offset: ${medianOffset.toFixed(2)}ms`);
      
      return { duration, offset: medianOffset, variance: this.calculateVariance(offsets) };
    } catch (error) {
      console.error(`Client ${this.id}: Fast resync failed:`, error);
      return { duration: 0, offset: 0, variance: 0 };
    }
  }

  calculateVariance(values) {
    if (values.length === 0) return 0;
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const squaredDiffs = values.map(value => Math.pow(value - mean, 2));
    return squaredDiffs.reduce((a, b) => a + b, 0) / values.length;
  }

  getServerTime() {
    if (this.offsets.length === 0) return Date.now();
    const recent = this.offsets.slice(-5); // Use last 5 samples
    const avgOffset = recent.reduce((a, b) => a + b, 0) / recent.length;
    return Date.now() + avgOffset;
  }

  async simulateMediaPlay(targetTime) {
    const currentServerTime = this.getServerTime();
    const delay = Math.max(0, targetTime - currentServerTime);
    
    console.log(`Client ${this.id}: Scheduling media play in ${delay}ms (target: ${targetTime}, current: ${currentServerTime})`);
    
    return new Promise((resolve) => {
      setTimeout(() => {
        const actualTime = this.getServerTime();
        const accuracy = Math.abs(actualTime - targetTime);
        
        const result = {
          clientId: this.id,
          targetTime,
          actualTime,
          accuracy,
          offset: this.getServerTime() - Date.now()
        };
        
        this.syncResults.push(result);
        console.log(`Client ${this.id}: Media play at ${actualTime}ms (accuracy: ${accuracy.toFixed(2)}ms)`);
        resolve(result);
      }, delay);
    });
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.connected = false;
    }
  }
}

async function runSyncTest() {
  console.log(`Starting synchronization test with ${CLIENT_COUNT} clients...`);
  console.log(`Server URL: ${SERVER_URL}`);
  console.log(`Test duration: ${TEST_DURATION}ms\n`);

  const clients = [];
  
  // Create and connect clients
  for (let i = 1; i <= CLIENT_COUNT; i++) {
    const client = new SyncTestClient(i);
    try {
      await client.connect();
      clients.push(client);
    } catch (error) {
      console.error(`Failed to connect client ${i}:`, error.message);
    }
  }

  if (clients.length === 0) {
    console.error('No clients connected. Exiting.');
    process.exit(1);
  }

  console.log(`\n${clients.length} clients connected. Starting sync test...\n`);

  // Perform initial fast resync on all clients
  const resyncResults = [];
  for (const client of clients) {
    const result = await client.performFastResync();
    resyncResults.push({ clientId: client.id, ...result });
  }

  // Wait a bit for sync to stabilize
  await new Promise(resolve => setTimeout(resolve, 1000));

  // Simulate synchronized media play
  const targetTime = Date.now() + 2000; // Play in 2 seconds
  console.log(`\nScheduling synchronized media play at ${targetTime}ms...\n`);

  const playResults = await Promise.all(
    clients.map(client => client.simulateMediaPlay(targetTime))
  );

  // Calculate statistics
  const accuracies = playResults.map(r => r.accuracy);
  const avgAccuracy = accuracies.reduce((a, b) => a + b, 0) / accuracies.length;
  const maxAccuracy = Math.max(...accuracies);
  const minAccuracy = Math.min(...accuracies);

  const resyncDurations = resyncResults.map(r => r.duration);
  const avgResyncDuration = resyncDurations.reduce((a, b) => a + b, 0) / resyncDurations.length;

  console.log('\n=== SYNCHRONIZATION TEST RESULTS ===');
  console.log(`Clients tested: ${clients.length}`);
  console.log(`Average sync accuracy: ${avgAccuracy.toFixed(2)}ms`);
  console.log(`Max sync accuracy: ${maxAccuracy.toFixed(2)}ms`);
  console.log(`Min sync accuracy: ${minAccuracy.toFixed(2)}ms`);
  console.log(`Average resync duration: ${avgResyncDuration.toFixed(2)}ms`);
  console.log(`Sync quality: ${avgAccuracy <= 100 ? 'PASS' : 'FAIL'} (target: ≤100ms)`);
  console.log(`Resync speed: ${avgResyncDuration <= 200 ? 'PASS' : 'FAIL'} (target: ≤200ms)`);

  console.log('\n=== DETAILED RESULTS ===');
  playResults.forEach(result => {
    console.log(`Client ${result.clientId}: accuracy ${result.accuracy.toFixed(2)}ms, offset ${result.offset.toFixed(2)}ms`);
  });

  // Cleanup
  clients.forEach(client => client.disconnect());
  
  // Exit with appropriate code
  const success = avgAccuracy <= 100 && avgResyncDuration <= 200;
  process.exit(success ? 0 : 1);
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\nTest interrupted by user');
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

// Run the test
runSyncTest().catch(error => {
  console.error('Test failed:', error);
  process.exit(1);
});
