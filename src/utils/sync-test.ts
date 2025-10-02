// Test utility for audio synchronization
import { getServerTime, getTimeDrift, getSyncQuality } from './time';
import { performFastResync, shouldResyncBeforeMedia } from './ws';

export function logSyncStatus() {
  const serverTime = getServerTime();
  const drift = getTimeDrift();
  const quality = getSyncQuality();
  
  console.log('=== Audio Sync Status ===');
  console.log(`Server Time: ${serverTime}`);
  console.log(`Time Drift: ${drift.toFixed(2)}ms`);
  console.log(`Sync Quality: ${quality}`);
  console.log(`Needs Resync: ${shouldResyncBeforeMedia()}`);
  console.log('========================');
}

export async function testSynchronization() {
  console.log('Testing audio synchronization...');
  
  // Log initial status
  logSyncStatus();
  
  // Test fast resync if needed
  if (shouldResyncBeforeMedia()) {
    console.log('Performing fast resync...');
    await performFastResync();
    logSyncStatus();
  }
  
  // Simulate media play with server time
  const futureServerTime = getServerTime() + 3000; // 3 seconds from now
  console.log(`Simulating media play at server time: ${futureServerTime}`);
  
  const delay = Math.max(0, futureServerTime - getServerTime());
  console.log(`Calculated delay: ${delay}ms`);
  
  return {
    scheduledTime: futureServerTime,
    delay,
    currentTime: getServerTime()
  };
}

// Auto-log sync status every 5 seconds for debugging
if (typeof window !== 'undefined') {
  setInterval(logSyncStatus, 5000);
}
