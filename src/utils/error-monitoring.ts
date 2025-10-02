/**
 * Error Monitoring and Logging Utilities
 * Provides comprehensive error tracking, logging, and monitoring capabilities
 */

import { trackError } from './analytics';

export interface ErrorReport {
  id: string;
  timestamp: number;
  error: {
    message: string;
    stack?: string;
    name: string;
    cause?: Error;
  };
  context: {
    userAgent: string;
    url: string;
    userId?: string;
    roomId?: string;
    component?: string;
    operation?: string;
    retryCount?: number;
  };
  environment: {
    version: string;
    build: string;
    platform: string;
    language: string;
    timezone: string;
  };
  performance: {
    memoryUsage?: number;
    connectionType?: string;
    onlineStatus: boolean;
  };
  severity: 'low' | 'medium' | 'high' | 'critical';
  category: 'network' | 'api' | 'websocket' | 'media' | 'ui' | 'validation' | 'unknown';
  tags: string[];
}

export interface ErrorMetrics {
  totalErrors: number;
  errorsByCategory: Record<string, number>;
  errorsBySeverity: Record<string, number>;
  errorsByComponent: Record<string, number>;
  recentErrors: ErrorReport[];
  errorRate: number;
  lastErrorTime: number;
}

class ErrorMonitor {
  private errors: ErrorReport[] = [];
  private maxErrors = 1000;
  private errorRateWindow = 5 * 60 * 1000; // 5 minutes
  private metrics: ErrorMetrics = {
    totalErrors: 0,
    errorsByCategory: {},
    errorsBySeverity: {},
    errorsByComponent: {},
    recentErrors: [],
    errorRate: 0,
    lastErrorTime: 0,
  };

  constructor() {
    this.setupGlobalErrorHandlers();
    this.startMetricsCalculation();
  }

  /**
   * Report an error
   */
  reportError(
    error: Error,
    context: Partial<ErrorReport['context']> = {},
    severity: ErrorReport['severity'] = 'medium',
    category: ErrorReport['category'] = 'unknown'
  ): string {
    const errorReport: ErrorReport = {
      id: this.generateErrorId(),
      timestamp: Date.now(),
      error: {
        message: error.message,
        stack: error.stack,
        name: error.name,
        cause: error.cause as Error,
      },
      context: {
        userAgent: navigator.userAgent,
        url: window.location.href,
        ...context,
      },
      environment: this.getEnvironmentInfo(),
      performance: this.getPerformanceInfo(),
      severity,
      category,
      tags: this.generateTags(error, context),
    };

    this.addError(errorReport);
    this.updateMetrics();
    this.sendToAnalytics(errorReport);

    return errorReport.id;
  }

  /**
   * Get error metrics
   */
  getMetrics(): ErrorMetrics {
    return { ...this.metrics };
  }

  /**
   * Get recent errors
   */
  getRecentErrors(limit: number = 10): ErrorReport[] {
    return this.errors
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, limit);
  }

  /**
   * Get errors by category
   */
  getErrorsByCategory(category: ErrorReport['category']): ErrorReport[] {
    return this.errors.filter(error => error.category === category);
  }

  /**
   * Get errors by severity
   */
  getErrorsBySeverity(severity: ErrorReport['severity']): ErrorReport[] {
    return this.errors.filter(error => error.severity === severity);
  }

  /**
   * Clear old errors
   */
  clearOldErrors(maxAge: number = 24 * 60 * 60 * 1000): void {
    const cutoff = Date.now() - maxAge;
    this.errors = this.errors.filter(error => error.timestamp > cutoff);
  }

  /**
   * Export errors for debugging
   */
  exportErrors(): string {
    return JSON.stringify({
      errors: this.errors,
      metrics: this.metrics,
      exportTime: new Date().toISOString(),
    }, null, 2);
  }

  private addError(errorReport: ErrorReport): void {
    this.errors.push(errorReport);
    
    // Limit number of stored errors
    if (this.errors.length > this.maxErrors) {
      this.errors.shift();
    }
  }

  private updateMetrics(): void {
    const now = Date.now();
    const recentErrors = this.errors.filter(
      error => now - error.timestamp < this.errorRateWindow
    );

    this.metrics = {
      totalErrors: this.errors.length,
      errorsByCategory: this.groupBy(this.errors, 'category'),
      errorsBySeverity: this.groupBy(this.errors, 'severity'),
      errorsByComponent: this.groupBy(this.errors, 'context.component'),
      recentErrors: recentErrors.slice(-10),
      errorRate: recentErrors.length / (this.errorRateWindow / 1000 / 60), // errors per minute
      lastErrorTime: this.errors.length > 0 ? this.errors[this.errors.length - 1].timestamp : 0,
    };
  }

  private groupBy<T>(array: T[], key: keyof T): Record<string, number> {
    return array.reduce((groups, item) => {
      const value = String(item[key] || 'unknown');
      groups[value] = (groups[value] || 0) + 1;
      return groups;
    }, {} as Record<string, number>);
  }

  private generateErrorId(): string {
    return `error_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateTags(error: Error, context: Partial<ErrorReport['context']>): string[] {
    const tags: string[] = [];
    
    // Error type tags
    if (error.name) tags.push(`error:${error.name}`);
    
    // Context tags
    if (context.component) tags.push(`component:${context.component}`);
    if (context.operation) tags.push(`operation:${context.operation}`);
    if (context.roomId) tags.push(`room:${context.roomId}`);
    
    // Error message tags
    if (error.message.includes('network')) tags.push('network-error');
    if (error.message.includes('timeout')) tags.push('timeout-error');
    if (error.message.includes('WebSocket')) tags.push('websocket-error');
    if (error.message.includes('API')) tags.push('api-error');
    if (error.message.includes('media')) tags.push('media-error');
    
    return tags;
  }

  private getEnvironmentInfo() {
    return {
      version: import.meta.env.VITE_APP_VERSION || 'unknown',
      build: import.meta.env.VITE_APP_BUILD || 'unknown',
      platform: navigator.platform,
      language: navigator.language,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    };
  }

  private getPerformanceInfo() {
    const performance = (window as any).performance;
    const memory = (performance as any).memory;
    
    return {
      memoryUsage: memory ? Math.round(memory.usedJSHeapSize / 1024 / 1024) : undefined,
      connectionType: (navigator as any).connection?.effectiveType || 'unknown',
      onlineStatus: navigator.onLine,
    };
  }

  private sendToAnalytics(errorReport: ErrorReport): void {
    try {
      trackError({
        error: errorReport.error.message,
        stack: errorReport.error.stack || '',
        component: errorReport.context.component || 'unknown',
        userAgent: errorReport.context.userAgent,
        url: errorReport.context.url,
        timestamp: errorReport.timestamp,
        severity: errorReport.severity,
        category: errorReport.category,
        tags: errorReport.tags,
      });
    } catch (error) {
      console.warn('Failed to send error to analytics:', error);
    }
  }

  private setupGlobalErrorHandlers(): void {
    // Global error handler
    window.addEventListener('error', (event) => {
      this.reportError(
        event.error || new Error(event.message),
        {
          component: 'global',
          operation: 'global-error',
        },
        'high',
        'unknown'
      );
    });

    // Unhandled promise rejection handler
    window.addEventListener('unhandledrejection', (event) => {
      this.reportError(
        event.reason instanceof Error ? event.reason : new Error(String(event.reason)),
        {
          component: 'global',
          operation: 'unhandled-rejection',
        },
        'high',
        'unknown'
      );
    });
  }

  private startMetricsCalculation(): void {
    // Update metrics every minute
    setInterval(() => {
      this.updateMetrics();
      this.clearOldErrors();
    }, 60 * 1000);
  }
}

// Global error monitor instance
export const errorMonitor = new ErrorMonitor();

/**
 * Convenience function to report errors
 */
export function reportError(
  error: Error,
  context?: Partial<ErrorReport['context']>,
  severity?: ErrorReport['severity'],
  category?: ErrorReport['category']
): string {
  return errorMonitor.reportError(error, context, severity, category);
}

/**
 * Get error metrics
 */
export function getErrorMetrics(): ErrorMetrics {
  return errorMonitor.getMetrics();
}

/**
 * Get recent errors
 */
export function getRecentErrors(limit?: number): ErrorReport[] {
  return errorMonitor.getRecentErrors(limit);
}

/**
 * Export errors for debugging
 */
export function exportErrors(): string {
  return errorMonitor.exportErrors();
}

/**
 * Error severity levels
 */
export const ErrorSeverity = {
  LOW: 'low' as const,
  MEDIUM: 'medium' as const,
  HIGH: 'high' as const,
  CRITICAL: 'critical' as const,
} as const;

/**
 * Error categories
 */
export const ErrorCategory = {
  NETWORK: 'network' as const,
  API: 'api' as const,
  WEBSOCKET: 'websocket' as const,
  MEDIA: 'media' as const,
  UI: 'ui' as const,
  VALIDATION: 'validation' as const,
  UNKNOWN: 'unknown' as const,
} as const;

/**
 * Create error with context
 */
export function createContextualError(
  message: string,
  context: Partial<ErrorReport['context']> = {},
  severity: ErrorReport['severity'] = 'medium',
  category: ErrorReport['category'] = 'unknown'
): Error {
  const error = new Error(message);
  errorMonitor.reportError(error, context, severity, category);
  return error;
}

/**
 * Wrap function with error monitoring
 */
export function withErrorMonitoring<T extends (...args: any[]) => any>(
  fn: T,
  context: Partial<ErrorReport['context']> = {},
  severity: ErrorReport['severity'] = 'medium',
  category: ErrorReport['category'] = 'unknown'
): T {
  return ((...args: Parameters<T>) => {
    try {
      const result = fn(...args);
      
      // Handle async functions
      if (result instanceof Promise) {
        return result.catch((error: Error) => {
          errorMonitor.reportError(error, context, severity, category);
          throw error;
        });
      }
      
      return result;
    } catch (error) {
      errorMonitor.reportError(error as Error, context, severity, category);
      throw error;
    }
  }) as T;
}
