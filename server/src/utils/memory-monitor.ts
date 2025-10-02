import { CacheManager } from '../redis.js';

export interface MemoryStats {
  heapUsed: number;
  heapTotal: number;
  external: number;
  rss: number;
  arrayBuffers: number;
  cacheStats: {
    usedMemory: string;
    maxMemory: string;
    keysCount: number;
    hitRate: number;
  };
  timestamp: number;
}

export class MemoryMonitor {
  private static readonly WARNING_THRESHOLD = 0.8; // 80% of max memory
  private static readonly CRITICAL_THRESHOLD = 0.95; // 95% of max memory
  private static readonly MAX_HEAP_SIZE = 384 * 1024 * 1024; // 384MB in bytes
  
  // Get current memory usage
  static getMemoryUsage(): MemoryStats {
    const memUsage = process.memoryUsage();
    const timestamp = Date.now();
    
    return {
      heapUsed: memUsage.heapUsed,
      heapTotal: memUsage.heapTotal,
      external: memUsage.external,
      rss: memUsage.rss,
      arrayBuffers: memUsage.arrayBuffers,
      cacheStats: {
        usedMemory: 'Unknown',
        maxMemory: 'Unknown',
        keysCount: 0,
        hitRate: 0
      },
      timestamp
    };
  }
  
  // Get memory usage as percentage
  static getMemoryUsagePercentage(): number {
    const memUsage = process.memoryUsage();
    return memUsage.heapUsed / this.MAX_HEAP_SIZE;
  }
  
  // Check if memory usage is critical
  static isMemoryCritical(): boolean {
    return this.getMemoryUsagePercentage() >= this.CRITICAL_THRESHOLD;
  }
  
  // Check if memory usage is warning level
  static isMemoryWarning(): boolean {
    return this.getMemoryUsagePercentage() >= this.WARNING_THRESHOLD;
  }
  
  // Force garbage collection if available
  static forceGC(): void {
    if (global.gc) {
      global.gc();
      console.log('Forced garbage collection');
    } else {
      console.log('Garbage collection not available (run with --expose-gc)');
    }
  }
  
  // Get comprehensive memory report
  static async getMemoryReport(): Promise<{
    node: MemoryStats;
    cache: any;
    recommendations: string[];
  }> {
    const nodeStats = this.getMemoryUsage();
    const cacheStats = await CacheManager.getStats();
    
    const recommendations: string[] = [];
    
    // Check heap usage
    if (this.isMemoryCritical()) {
      recommendations.push('CRITICAL: Memory usage is at critical levels. Consider restarting the application.');
    } else if (this.isMemoryWarning()) {
      recommendations.push('WARNING: Memory usage is high. Monitor closely and consider optimization.');
    }
    
    // Check cache usage
    if (cacheStats.keysCount > 800) {
      recommendations.push('Cache has many keys. Consider implementing more aggressive eviction policies.');
    }
    
    // Check for memory leaks
    if (nodeStats.heapUsed > nodeStats.heapTotal * 0.9) {
      recommendations.push('Heap usage is very high relative to total heap. Possible memory leak detected.');
    }
    
    return {
      node: { ...nodeStats, cacheStats },
      cache: cacheStats,
      recommendations
    };
  }
  
  // Start memory monitoring
  static startMonitoring(intervalMs: number = 30000): NodeJS.Timeout {
    return setInterval(async () => {
      const report = await MemoryMonitor.getMemoryReport();
      
      if (report.recommendations.length > 0) {
        console.warn('Memory monitoring alerts:', report.recommendations);
      }
      
      // Log memory stats every 5 minutes
      if (Date.now() % 300000 < intervalMs) {
        console.log('Memory stats:', {
          heapUsed: `${Math.round(report.node.heapUsed / 1024 / 1024)}MB`,
          heapTotal: `${Math.round(report.node.heapTotal / 1024 / 1024)}MB`,
          rss: `${Math.round(report.node.rss / 1024 / 1024)}MB`,
          cacheKeys: report.cache.keysCount,
          cacheMemory: report.cache.usedMemory
        });
      }
    }, intervalMs);
  }
  
  // Emergency memory cleanup
  static async emergencyCleanup(): Promise<void> {
    console.log('Performing emergency memory cleanup...');
    
    // Force garbage collection
    this.forceGC();
    
    // Clear cache if memory is critical
    if (this.isMemoryCritical()) {
      await CacheManager.clear();
      console.log('Cleared all cache due to critical memory usage');
    }
    
    // Log final memory state
    const finalStats = this.getMemoryUsage();
    console.log('Emergency cleanup completed. Memory usage:', {
      heapUsed: `${Math.round(finalStats.heapUsed / 1024 / 1024)}MB`,
      rss: `${Math.round(finalStats.rss / 1024 / 1024)}MB`
    });
  }
}

// Export memory monitoring utilities
export const startMemoryMonitoring = MemoryMonitor.startMonitoring;
export const getMemoryReport = MemoryMonitor.getMemoryReport;
export const emergencyCleanup = MemoryMonitor.emergencyCleanup;
