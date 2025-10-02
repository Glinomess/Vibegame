export function nowMs(): number {
  return Date.now();
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function median(values: number[]): number {
  if (values.length === 0) {
    throw new Error('Cannot compute median of empty array');
  }
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[middle - 1] + sorted[middle]) / 2;
  }
  return sorted[middle];
}

export function calculateOffset(clientStartMs: number, serverTimeMs: number, clientEndMs: number): number {
  const roundTrip = clientEndMs - clientStartMs;
  const estimatedServerArrival = clientEndMs - roundTrip / 2;
  return serverTimeMs - estimatedServerArrival;
}

const MAX_SYNC_SAMPLES = 10;
let offsetSamples: number[] = [];
let serverOffset = 0;

export function recordOffsetSample(offset: number) {
  offsetSamples.push(offset);
  if (offsetSamples.length > MAX_SYNC_SAMPLES) {
    offsetSamples.shift();
  }
  serverOffset = median(offsetSamples);
}

export function clearOffsetSamples() {
  offsetSamples = [];
  serverOffset = 0;
}

export function getServerOffset(): number {
  return serverOffset;
}

export function getServerTime(): number {
  return nowMs() + serverOffset;
}

export function getTimeDrift(): number {
  return Math.abs(serverOffset);
}

export function needsResync(thresholdMs = 60): boolean {
  if (offsetSamples.length < 3) {
    return true;
  }
  const recent = offsetSamples.slice(-3);
  const avg = recent.reduce((total, value) => total + value, 0) / recent.length;
  return Math.abs(avg) > thresholdMs;
}

export function isTimeSyncStable(varianceThreshold = 100): boolean {
  if (offsetSamples.length < 3) {
    return false;
  }
  const recent = offsetSamples.slice(-3);
  const mean = recent.reduce((total, value) => total + value, 0) / recent.length;
  const variance = recent.reduce((total, value) => total + Math.pow(value - mean, 2), 0) / recent.length;
  return variance < varianceThreshold;
}

export function getSyncQuality(): 'poor' | 'good' | 'excellent' {
  if (offsetSamples.length < 3) {
    return 'poor';
  }
  const drift = getTimeDrift();
  if (drift <= 20) return 'excellent';
  if (drift <= 60) return 'good';
  return 'poor';
}

type TimeSyncPing = () => Promise<number>;

async function defaultPing(): Promise<number> {
  const start = nowMs();
  const response = await fetch('/api/time-sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientTime: start }),
  });

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }

  const end = nowMs();
  const payload = await response.json();
  return calculateOffset(start, payload.serverTime, end);
}

export async function fastResyncBeforeMediaPlay(
  options: { samples?: number; ping?: TimeSyncPing; maxDriftMs?: number } = {},
): Promise<boolean> {
  const { samples = 3, ping = defaultPing, maxDriftMs = 100 } = options;

  const offsets: number[] = [];
  for (let index = 0; index < samples; index += 1) {
    const offset = await ping();
    offsets.push(offset);
  }

  offsets.forEach(recordOffsetSample);

  return isTimeSyncStable() && getTimeDrift() <= maxDriftMs;
}
