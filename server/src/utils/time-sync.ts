interface TimeSyncData {
  clientTime: number;
  serverTime: number;
  rtt: number;
}

class TimeSync {
  private offsets: number[] = [];
  private maxSamples = 10;
  private currentOffset = 0;

  addSample(data: TimeSyncData): void {
    const offset = (data.serverTime - data.clientTime) - (data.rtt / 2);
    this.offsets.push(offset);
    
    // Keep only the last maxSamples
    if (this.offsets.length > this.maxSamples) {
      this.offsets.shift();
    }
    
    // Calculate median offset
    const sorted = [...this.offsets].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    this.currentOffset = sorted.length % 2 === 0 
      ? (sorted[mid - 1] + sorted[mid]) / 2 
      : sorted[mid];
  }

  getServerTime(): number {
    return Date.now() + this.currentOffset;
  }

  getOffset(): number {
    return this.currentOffset;
  }

  isStable(): boolean {
    if (this.offsets.length < 3) return false;
    
    const recent = this.offsets.slice(-3);
    const variance = this.calculateVariance(recent);
    return variance < 100; // Less than 100ms variance
  }

  needsResync(): boolean {
    if (this.offsets.length < 3) return true;
    
    const recent = this.offsets.slice(-3);
    const avgOffset = recent.reduce((a, b) => a + b, 0) / recent.length;
    return Math.abs(avgOffset) > 60; // More than 60ms drift
  }

  private calculateVariance(values: number[]): number {
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const squaredDiffs = values.map(value => Math.pow(value - mean, 2));
    return squaredDiffs.reduce((a, b) => a + b, 0) / values.length;
  }

  reset(): void {
    this.offsets = [];
    this.currentOffset = 0;
  }
}

export const timeSync = new TimeSync();

export function createTimeSyncResponse(): { serverTime: number; rtt: number } {
  const serverTime = Date.now();
  return { serverTime, rtt: 0 }; // RTT will be calculated on client side
}

export function processTimeSyncRequest(clientTime: number, serverTime: number, rtt: number): void {
  timeSync.addSample({ clientTime, serverTime, rtt });
}
