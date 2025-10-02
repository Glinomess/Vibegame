/**
 * Lazy loading utilities for bundle splitting
 * Implements lazy imports for rounds and prefetch for next round
 */

import type { Component } from 'vue';

// Round component imports with lazy loading
export const roundComponents = {
  BLITZ: () => import('@/components/rounds/Blitz.vue'),
  FACT_MYTH: () => import('@/components/rounds/FactMyth.vue'),
  TIMELINE: () => import('@/components/rounds/Timeline.vue'),
  ODD_ONE_OUT: () => import('@/components/rounds/OddOneOut.vue'),
  COMMON_LINK: () => import('@/components/rounds/CommonLink.vue'),
  GEOMAP: () => import('@/components/rounds/GeoMap.vue'),
  MELODY: () => import('@/components/rounds/Melody.vue'),
  SCENE: () => import('@/components/rounds/Scene.vue'),
  FINAL: () => import('@/components/rounds/Final.vue')
};

// Heavy component imports with lazy loading
export const heavyComponents = {
  HostDashboard: () => import('@/components/host/HostDashboard.vue'),
  Scoreboard: () => import('@/components/host/Scoreboard.vue'),
  MediaPreview: () => import('@/components/host/MediaPreview.vue'),
  RoundController: () => import('@/components/host/RoundController.vue'),
  AudioPlayer: () => import('@/components/shared/AudioPlayer.vue'),
  VideoPlayer: () => import('@/components/shared/VideoPlayer.vue'),
  MapPoint: () => import('@/components/shared/MapPoint.vue')
};

// Prefetch queue for next round
class PrefetchQueue {
  private queue: Set<string> = new Set();
  private prefetched: Set<string> = new Set();
  private prefetchDelay = 2000; // 2 seconds delay before prefetching

  add(roundType: string) {
    if (this.prefetched.has(roundType) || this.queue.has(roundType)) {
      return;
    }

    this.queue.add(roundType);
    
    // Delay prefetch to not interfere with current loading
    setTimeout(() => {
      this.prefetch(roundType);
    }, this.prefetchDelay);
  }

  private async prefetch(roundType: string) {
    if (this.prefetched.has(roundType)) return;

    try {
      const componentLoader = roundComponents[roundType as keyof typeof roundComponents];
      if (componentLoader) {
        await componentLoader();
        this.prefetched.add(roundType);
        this.queue.delete(roundType);
        console.log(`✅ Prefetched round component: ${roundType}`);
      }
    } catch (error) {
      console.warn(`Failed to prefetch ${roundType}:`, error);
      this.queue.delete(roundType);
    }
  }

  // Prefetch all round types for better performance
  prefetchAll() {
    Object.keys(roundComponents).forEach(roundType => {
      this.add(roundType);
    });
  }

  // Prefetch based on round sequence
  prefetchNext(currentRoundType: string) {
    const roundSequence = [
      'BLITZ',
      'FACT_MYTH', 
      'TIMELINE',
      'ODD_ONE_OUT',
      'COMMON_LINK',
      'GEOMAP',
      'MELODY',
      'SCENE',
      'FINAL'
    ];

    const currentIndex = roundSequence.indexOf(currentRoundType);
    if (currentIndex >= 0 && currentIndex < roundSequence.length - 1) {
      const nextRoundType = roundSequence[currentIndex + 1];
      this.add(nextRoundType);
    }
  }
}

export const prefetchQueue = new PrefetchQueue();

// Component cache for instant loading
class ComponentCache {
  private cache = new Map<string, Component>();

  async get(roundType: string): Promise<Component> {
    if (this.cache.has(roundType)) {
      return this.cache.get(roundType)!;
    }

    const componentLoader = roundComponents[roundType as keyof typeof roundComponents];
    if (!componentLoader) {
      throw new Error(`Unknown round type: ${roundType}`);
    }

    try {
      const component = await componentLoader();
      this.cache.set(roundType, component.default || component);
      return this.cache.get(roundType)!;
    } catch (error) {
      console.error(`Failed to load round component ${roundType}:`, error);
      throw error;
    }
  }

  has(roundType: string): boolean {
    return this.cache.has(roundType);
  }

  clear() {
    this.cache.clear();
  }
}

export const componentCache = new ComponentCache();

// Smart prefetching based on user behavior
export class SmartPrefetcher {
  private userBehavior: string[] = [];
  private maxHistory = 10;

  recordRoundType(roundType: string) {
    this.userBehavior.push(roundType);
    if (this.userBehavior.length > this.maxHistory) {
      this.userBehavior.shift();
    }

    // Prefetch next round
    prefetchQueue.prefetchNext(roundType);
  }

  // Prefetch based on common patterns
  prefetchCommonPatterns() {
    const patterns = this.analyzePatterns();
    patterns.forEach(pattern => {
      prefetchQueue.add(pattern);
    });
  }

  private analyzePatterns(): string[] {
    const frequency: Record<string, number> = {};
    
    this.userBehavior.forEach(roundType => {
      frequency[roundType] = (frequency[roundType] || 0) + 1;
    });

    // Return most frequent round types
    return Object.entries(frequency)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 3)
      .map(([roundType]) => roundType);
  }
}

export const smartPrefetcher = new SmartPrefetcher();

// Resource hints for better loading
export function addResourceHints() {
  // Prefetch critical round components
  const criticalRounds = ['BLITZ', 'FACT_MYTH', 'TIMELINE'];
  
  criticalRounds.forEach(roundType => {
    const link = document.createElement('link');
    link.rel = 'prefetch';
    link.href = `/src/components/rounds/${roundType.toLowerCase()}.vue`;
    document.head.appendChild(link);
  });

  // Preload critical assets
  const criticalAssets = [
    '/src/components/shared/AudioPlayer.vue',
    '/src/components/shared/VideoPlayer.vue'
  ];

  criticalAssets.forEach(asset => {
    const link = document.createElement('link');
    link.rel = 'preload';
    link.href = asset;
    link.as = 'script';
    document.head.appendChild(link);
  });
}

// Performance monitoring for lazy loading
export function trackLazyLoadingPerformance(roundType: string, loadTime: number) {
  if (typeof window !== 'undefined' && (window as any).posthog) {
    (window as any).posthog.capture('lazy_loading_performance', {
      roundType,
      loadTime,
      timestamp: Date.now()
    });
  }
}

// Initialize prefetching on app start
export function initializePrefetching() {
  // Add resource hints
  addResourceHints();
  
  // Prefetch critical components
  prefetchQueue.prefetchAll();
  
  // Start smart prefetching
  smartPrefetcher.prefetchCommonPatterns();
}
