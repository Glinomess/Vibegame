/**
 * Performance monitoring and budgets
 * Implements LCP ≤2.5s, TBT ≤200ms targets for Landing/Host/Play pages
 */

export interface PerformanceBudget {
  lcp: number; // Largest Contentful Paint (ms)
  tbt: number; // Total Blocking Time (ms)
  fid: number; // First Input Delay (ms)
  cls: number; // Cumulative Layout Shift
}

export const PERFORMANCE_BUDGETS: Record<string, PerformanceBudget> = {
  landing: {
    lcp: 2500, // 2.5s
    tbt: 200,  // 200ms
    fid: 100,  // 100ms
    cls: 0.1   // 0.1
  },
  host: {
    lcp: 2500, // 2.5s
    tbt: 200,  // 200ms
    fid: 100,  // 100ms
    cls: 0.1   // 0.1
  },
  play: {
    lcp: 2500, // 2.5s
    tbt: 200,  // 200ms
    fid: 100,  // 100ms
    cls: 0.1   // 0.1
  }
};

export class PerformanceMonitor {
  private metrics: Map<string, number> = new Map();
  private observers: PerformanceObserver[] = [];

  constructor() {
    this.setupObservers();
  }

  private setupObservers() {
    // LCP Observer
    if ('PerformanceObserver' in window) {
      try {
        const lcpObserver = new PerformanceObserver((list) => {
          const entries = list.getEntries();
          const lastEntry = entries[entries.length - 1] as PerformanceEntry & { renderTime?: number };
          const lcp = lastEntry.renderTime || lastEntry.startTime;
          this.metrics.set('lcp', lcp);
          this.checkBudget('lcp', lcp);
        });
        lcpObserver.observe({ entryTypes: ['largest-contentful-paint'] });
        this.observers.push(lcpObserver);
      } catch (e) {
        console.warn('LCP observer not supported:', e);
      }

      // FID Observer
      try {
        const fidObserver = new PerformanceObserver((list) => {
          const entries = list.getEntries();
          entries.forEach((entry: any) => {
            const fid = entry.processingStart - entry.startTime;
            this.metrics.set('fid', fid);
            this.checkBudget('fid', fid);
          });
        });
        fidObserver.observe({ entryTypes: ['first-input'] });
        this.observers.push(fidObserver);
      } catch (e) {
        console.warn('FID observer not supported:', e);
      }

      // CLS Observer
      try {
        let clsValue = 0;
        const clsObserver = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (!(entry as any).hadRecentInput) {
              clsValue += (entry as any).value;
            }
          }
          this.metrics.set('cls', clsValue);
          this.checkBudget('cls', clsValue);
        });
        clsObserver.observe({ entryTypes: ['layout-shift'] });
        this.observers.push(clsObserver);
      } catch (e) {
        console.warn('CLS observer not supported:', e);
      }
    }

    // TBT calculation (simplified)
    this.calculateTBT();
  }

  private calculateTBT() {
    if ('PerformanceObserver' in window) {
      try {
        const longTaskObserver = new PerformanceObserver((list) => {
          const entries = list.getEntries();
          let tbt = 0;
          entries.forEach((entry) => {
            if (entry.duration > 50) {
              tbt += entry.duration - 50;
            }
          });
          this.metrics.set('tbt', tbt);
          this.checkBudget('tbt', tbt);
        });
        longTaskObserver.observe({ entryTypes: ['longtask'] });
        this.observers.push(longTaskObserver);
      } catch (e) {
        console.warn('Long task observer not supported:', e);
      }
    }
  }

  private checkBudget(metric: string, value: number) {
    const currentRoute = this.getCurrentRoute();
    const budget = PERFORMANCE_BUDGETS[currentRoute];
    if (!budget) return;

    const threshold = budget[metric as keyof PerformanceBudget];
    if (value > threshold) {
      console.warn(`Performance budget exceeded for ${currentRoute}: ${metric} = ${value}ms (budget: ${threshold}ms)`);
      
      // Send to analytics
      this.reportViolation(currentRoute, metric, value, threshold);
    }
  }

  private getCurrentRoute(): string {
    const path = window.location.pathname;
    if (path === '/' || path.includes('landing')) return 'landing';
    if (path.includes('host')) return 'host';
    if (path.includes('play')) return 'play';
    return 'landing';
  }

  private reportViolation(route: string, metric: string, value: number, threshold: number) {
    // Send to analytics service
    if (typeof window !== 'undefined' && (window as any).posthog) {
      (window as any).posthog.capture('performance_budget_violation', {
        route,
        metric,
        value,
        threshold,
        violation: value - threshold
      });
    }
  }

  getMetrics(): Record<string, number> {
    return Object.fromEntries(this.metrics);
  }

  getCurrentBudget(): PerformanceBudget | null {
    const route = this.getCurrentRoute();
    return PERFORMANCE_BUDGETS[route] || null;
  }

  cleanup() {
    this.observers.forEach(observer => observer.disconnect());
    this.observers = [];
  }
}

// Global performance monitor instance
export const performanceMonitor = new PerformanceMonitor();

// Resource hints for critical resources
export function addResourceHints() {
  // Preconnect to external domains
  const preconnectDomains = [
    'https://fonts.googleapis.com',
    'https://fonts.gstatic.com'
  ];

  preconnectDomains.forEach(domain => {
    const link = document.createElement('link');
    link.rel = 'preconnect';
    link.href = domain;
    link.crossOrigin = 'anonymous';
    document.head.appendChild(link);
  });

  // DNS prefetch for API endpoints
  const dnsPrefetchDomains = [
    '//localhost:3001',
    '//api.erudit-battle.com'
  ];

  dnsPrefetchDomains.forEach(domain => {
    const link = document.createElement('link');
    link.rel = 'dns-prefetch';
    link.href = domain;
    document.head.appendChild(link);
  });
}

// Critical CSS inlining helper
export function inlineCriticalCSS(css: string) {
  const style = document.createElement('style');
  style.textContent = css;
  style.setAttribute('data-critical', 'true');
  document.head.insertBefore(style, document.head.firstChild);
}

// Enhanced image optimization with modern features
export function optimizeImageLoading() {
  // Lazy load images with enhanced performance
  if ('IntersectionObserver' in window) {
    const imageObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const img = entry.target as HTMLImageElement;
          if (img.dataset.src) {
            // Add performance optimizations
            img.loading = 'lazy';
            img.decoding = 'async';
            img.fetchPriority = 'low';
            
            // Add blur-to-sharp transition
            if (img.dataset.blur) {
              img.style.filter = 'blur(5px)';
              img.style.transition = 'filter 0.3s ease-in-out';
            }
            
            img.src = img.dataset.src;
            img.removeAttribute('data-src');
            
            // Remove blur after load
            img.onload = () => {
              if (img.dataset.blur) {
                img.style.filter = 'none';
                img.removeAttribute('data-blur');
              }
            };
            
            imageObserver.unobserve(img);
          }
        }
      });
    }, {
      threshold: 0.1,
      rootMargin: '50px'
    });

    document.querySelectorAll('img[data-src]').forEach(img => {
      imageObserver.observe(img);
    });
  }
}

// Image format optimization
export function getOptimizedImageUrl(src: string, options: {
  width?: number;
  height?: number;
  quality?: number;
  format?: 'webp' | 'avif' | 'jpeg' | 'png';
  blur?: boolean;
} = {}): string {
  if (!src) return '';
  
  const {
    width,
    height,
    quality = 80,
    format = 'webp',
    blur = false
  } = options;
  
  try {
    const url = new URL(src, window.location.origin);
    
    // Add format parameter
    if (format !== 'jpeg') {
      url.searchParams.set('format', format);
    }
    
    // Add quality parameter
    url.searchParams.set('quality', quality.toString());
    
    // Add dimensions for responsive images
    if (width) {
      url.searchParams.set('w', width.toString());
    }
    if (height) {
      url.searchParams.set('h', height.toString());
    }
    
    // Add blur for placeholder
    if (blur) {
      url.searchParams.set('blur', '5');
    }
    
    return url.toString();
  } catch {
    return src;
  }
}

// Responsive image generation
export function generateResponsiveImageSrcSet(
  baseSrc: string, 
  sizes: number[], 
  options: {
    quality?: number;
    format?: 'webp' | 'avif' | 'jpeg' | 'png';
  } = {}
): string {
  return sizes
    .map(size => {
      const url = getOptimizedImageUrl(baseSrc, {
        ...options,
        width: size
      });
      return `${url} ${size}w`;
    })
    .join(', ');
}

// Animation performance optimizations
export function optimizeAnimations() {
  // Add will-change hints for animated elements
  const animatedElements = document.querySelectorAll('[class*="animate-"], [class*="transition-"]');
  animatedElements.forEach(element => {
    const el = element as HTMLElement;
    el.style.willChange = 'transform, opacity';
  });

  // Remove will-change after animation completes
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      if (mutation.type === 'attributes' && mutation.attributeName === 'class') {
        const target = mutation.target as HTMLElement;
        const hasAnimation = target.classList.toString().includes('animate-') || 
                           target.classList.toString().includes('transition-');
        
        if (!hasAnimation) {
          target.style.willChange = 'auto';
        }
      }
    });
  });

  observer.observe(document.body, {
    attributes: true,
    subtree: true,
    attributeFilter: ['class']
  });
}

// CSS Transform optimizations
export function optimizeTransforms() {
  // Use transform3d to enable hardware acceleration
  const style = document.createElement('style');
  style.textContent = `
    .gpu-accelerated {
      transform: translate3d(0, 0, 0);
      backface-visibility: hidden;
      perspective: 1000px;
    }
    
    .smooth-transform {
      will-change: transform;
      transform: translateZ(0);
    }
    
    .optimized-animation {
      animation-fill-mode: both;
      animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
    }
  `;
  document.head.appendChild(style);
}

// Minimize reflow/repaint
export function minimizeReflow() {
  // Batch DOM reads and writes
  const raf = window.requestAnimationFrame;
  let readQueue: (() => void)[] = [];
  let writeQueue: (() => void)[] = [];
  let scheduled = false;

  const flush = () => {
    // Execute all reads first
    readQueue.forEach(fn => fn());
    readQueue = [];
    
    // Then execute all writes
    writeQueue.forEach(fn => fn());
    writeQueue = [];
    
    scheduled = false;
  };

  const scheduleFlush = () => {
    if (!scheduled) {
      scheduled = true;
      raf(flush);
    }
  };

  // Expose batching functions
  (window as any).batchRead = (fn: () => void) => {
    readQueue.push(fn);
    scheduleFlush();
  };

  (window as any).batchWrite = (fn: () => void) => {
    writeQueue.push(fn);
    scheduleFlush();
  };
}

// Performance monitoring for animations
export function monitorAnimationPerformance() {
  if (!('PerformanceObserver' in window)) return;

  const observer = new PerformanceObserver((list) => {
    const entries = list.getEntries();
    entries.forEach((entry) => {
      if (entry.entryType === 'measure' && entry.name.includes('animation')) {
        const duration = entry.duration;
        if (duration > 16.67) { // More than one frame at 60fps
          console.warn(`Slow animation detected: ${entry.name} took ${duration}ms`);
        }
      }
    });
  });

  observer.observe({ entryTypes: ['measure'] });
}

// Initialize all performance optimizations
export function initializePerformanceOptimizations() {
  optimizeImageLoading();
  optimizeAnimations();
  optimizeTransforms();
  minimizeReflow();
  monitorAnimationPerformance();
}

// Web Vitals reporting
export function reportWebVitals() {
  if (typeof window !== 'undefined' && (window as any).posthog) {
    const metrics = performanceMonitor.getMetrics();
    (window as any).posthog.capture('web_vitals', {
      ...metrics,
      url: window.location.href,
      timestamp: Date.now()
    });
  }
}
