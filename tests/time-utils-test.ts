// Test-specific time utilities that can be properly reset
let serverTimeOffset = 0;
let lastSyncTime = 0;
let syncSamples: number[] = [];
const MAX_SYNC_SAMPLES = 10;

export function nowMs() { return Date.now(); }
export function clamp(n: number, min: number, max: number) { return Math.max(min, Math.min(max, n)); }

export function setServerTimeOffset(offset: number) {
  serverTimeOffset = offset;
  lastSyncTime = Date.now();
}

export function getServerTime(): number {
  return Date.now() + serverTimeOffset;
}

export function addSyncSample(offset: number) {
  syncSamples.push(offset);
  if (syncSamples.length > MAX_SYNC_SAMPLES) {
    syncSamples.shift();
  }
  
  // Calculate median offset for stability
  const sorted = [...syncSamples].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const medianOffset = sorted.length % 2 === 0 
    ? (sorted[mid - 1] + sorted[mid]) / 2 
    : sorted[mid];
  
  setServerTimeOffset(medianOffset);
}

export function getTimeDrift(): number {
  return Math.abs(serverTimeOffset);
}

export function needsResync(): boolean {
  if (syncSamples.length < 3) return true;
  
  const recent = syncSamples.slice(-3);
  const avgOffset = recent.reduce((a, b) => a + b, 0) / recent.length;
  return Math.abs(avgOffset) > 60; // More than 60ms drift
}

export function isTimeSyncStable(): boolean {
  if (syncSamples.length < 3) return false;
  
  const recent = syncSamples.slice(-3);
  const variance = recent.reduce((sum, offset) => {
    const mean = recent.reduce((a, b) => a + b, 0) / recent.length;
    return sum + Math.pow(offset - mean, 2);
  }, 0) / recent.length;
  
  return variance < 100; // Less than 100ms variance
}

export function getSyncQuality(): 'poor' | 'good' | 'excellent' {
  if (syncSamples.length < 3) return 'poor';
  
  const drift = getTimeDrift();
  if (drift < 20) return 'excellent';
  if (drift < 60) return 'good';
  return 'poor';
}

export function resetTimeState() {
  serverTimeOffset = 0;
  lastSyncTime = 0;
  syncSamples = [];
}
