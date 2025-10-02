declare global {
  interface Performance {
    memory?: {
      usedJSHeapSize: number;
      totalJSHeapSize: number;
      jsHeapSizeLimit: number;
    };
  }

  interface Window {
    gc?: () => void;
  }
}

export {};

/**
 * Memory Monitor Utility
 * 
 * Provides memory monitoring and optimization utilities to prevent memory leaks
 * and excessive memory usage in the application.
 */

interface MemoryInfo {
  used: number;
  total: number;
  limit: number;
  usedPercentage: number;
}

class MemoryMonitor {
  private static instance: MemoryMonitor;
  private checkInterval: number | null = null;
  private isMonitoring = false;
  private maxMemoryUsage = 0.8; // 80% of available memory
  private checkFrequency = 30000; // 30 seconds

  private constructor() {}

  static getInstance(): MemoryMonitor {
    if (!MemoryMonitor.instance) {
      MemoryMonitor.instance = new MemoryMonitor();
    }
    return MemoryMonitor.instance;
  }

  /**
   * Start memory monitoring
   */
  startMonitoring(): void {
    if (this.isMonitoring || !performance.memory) {
      return;
    }

    this.isMonitoring = true;
    this.checkInterval = setInterval(() => {
      this.checkMemoryUsage();
    }, this.checkFrequency);

    console.log('Memory monitoring started');
  }

  /**
   * Stop memory monitoring
   */
  stopMonitoring(): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
    this.isMonitoring = false;
    console.log('Memory monitoring stopped');
  }

  /**
   * Check current memory usage
   */
  private checkMemoryUsage(): void {
    if (!performance.memory) {
      return;
    }

    const memInfo = this.getMemoryInfo();
    
    if (memInfo.usedPercentage > this.maxMemoryUsage) {
      console.warn(`High memory usage detected: ${memInfo.usedPercentage.toFixed(1)}%`);
      this.optimizeMemory();
    }
  }

  /**
   * Get current memory information
   */
  getMemoryInfo(): MemoryInfo {
    if (!performance.memory) {
      return {
        used: 0,
        total: 0,
        limit: 0,
        usedPercentage: 0
      };
    }

    const memInfo = performance.memory;
    const used = memInfo.usedJSHeapSize;
    const total = memInfo.totalJSHeapSize;
    const limit = memInfo.jsHeapSizeLimit;
    const usedPercentage = used / limit;

    return {
      used: Math.round(used / 1024 / 1024), // MB
      total: Math.round(total / 1024 / 1024), // MB
      limit: Math.round(limit / 1024 / 1024), // MB
      usedPercentage
    };
  }

  /**
   * Optimize memory usage
   */
  private optimizeMemory(): void {
    // Force garbage collection if available
    if (window.gc) {
      window.gc();
      console.log('Forced garbage collection');
    }

    // Clear any cached data
    this.clearCaches();

    // Log memory info after optimization
    const memInfo = this.getMemoryInfo();
    console.log(`Memory after optimization: ${memInfo.used}MB / ${memInfo.limit}MB (${(memInfo.usedPercentage * 100).toFixed(1)}%)`);
  }

  /**
   * Clear application caches
   */
  private clearCaches(): void {
    // Clear any stored data that might be taking up memory
    try {
      // Clear localStorage items that might be large
      const keysToCheck = ['ws-events', 'room-state', 'media-cache'];
      keysToCheck.forEach(key => {
        const item = localStorage.getItem(key);
        if (item && item.length > 100000) { // If item is larger than 100KB
          localStorage.removeItem(key);
          console.log(`Cleared large localStorage item: ${key}`);
        }
      });
    } catch (error) {
      console.warn('Error clearing caches:', error);
    }
  }

  /**
   * Set memory usage threshold
   */
  setMaxMemoryUsage(percentage: number): void {
    if (percentage > 0 && percentage <= 1) {
      this.maxMemoryUsage = percentage;
    }
  }

  /**
   * Set check frequency
   */
  setCheckFrequency(ms: number): void {
    if (ms > 0) {
      this.checkFrequency = ms;
      if (this.isMonitoring) {
        this.stopMonitoring();
        this.startMonitoring();
      }
    }
  }

  /**
   * Get memory usage statistics
   */
  getStats(): { current: MemoryInfo; isMonitoring: boolean } {
    return {
      current: this.getMemoryInfo(),
      isMonitoring: this.isMonitoring
    };
  }
}

// Export singleton instance
export const memoryMonitor = MemoryMonitor.getInstance();

// Export types
export type { MemoryInfo };


