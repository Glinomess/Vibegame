import { PrismaClient } from '@prisma/client';
import { Redis } from 'ioredis';
import { trackPerformance, setRoomContext } from '../config/sentry.js';

export interface SLOThresholds {
  mediaStartSkewP95: number; // milliseconds
  errorRate: number; // percentage (0-100)
  http5xxRate: number; // percentage (0-100)
}

export interface MonitoringMetrics {
  mediaStartSkew: number[];
  errorCount: number;
  totalRequests: number;
  http5xxCount: number;
  timestamp: number;
}

export class MonitoringService {
  private prisma: PrismaClient;
  private redis: Redis;
  private metrics: Map<string, MonitoringMetrics> = new Map();
  private thresholds: SLOThresholds;

  constructor(prisma: PrismaClient, redis: Redis) {
    this.prisma = prisma;
    this.redis = redis;
    this.thresholds = {
      mediaStartSkewP95: 120, // 120ms
      errorRate: 1.0, // 1%
      http5xxRate: 0.5, // 0.5%
    };
  }

  /**
   * Track media synchronization performance
   */
  async trackMediaSync(roomId: string, roundType: string, syncAccuracy: number) {
    const key = `media_sync:${roomId}`;
    
    // Set room context for Sentry
    setRoomContext(roomId, roundType);
    
    // Track performance in Sentry
    trackPerformance('media_sync_accuracy', syncAccuracy);
    
    // Store in Redis for real-time monitoring
    await this.redis.lpush(`metrics:media_sync`, JSON.stringify({
      roomId,
      roundType,
      syncAccuracy,
      timestamp: Date.now(),
    }));
    
    // Keep only last 1000 entries
    await this.redis.ltrim(`metrics:media_sync`, 0, 999);
    
    // Update local metrics
    this.updateLocalMetrics(roomId, 'mediaStartSkew', syncAccuracy);
  }

  /**
   * Track HTTP request metrics
   */
  async trackHttpRequest(roomId: string, roundType: string, statusCode: number, responseTime: number) {
    const key = `http_request:${roomId}`;
    
    // Set room context for Sentry
    setRoomContext(roomId, roundType);
    
    // Track performance in Sentry
    trackPerformance('http_response_time', responseTime);
    
    // Store in Redis
    await this.redis.lpush(`metrics:http_requests`, JSON.stringify({
      roomId,
      roundType,
      statusCode,
      responseTime,
      timestamp: Date.now(),
    }));
    
    // Keep only last 1000 entries
    await this.redis.ltrim(`metrics:http_requests`, 0, 999);
    
    // Update local metrics
    this.updateLocalMetrics(roomId, 'totalRequests', 1);
    
    if (statusCode >= 500) {
      this.updateLocalMetrics(roomId, 'http5xxCount', 1);
    }
    
    if (statusCode >= 400) {
      this.updateLocalMetrics(roomId, 'errorCount', 1);
    }
  }

  /**
   * Track WebSocket connection metrics
   */
  async trackWebSocketEvent(roomId: string, roundType: string, eventType: string, latency: number) {
    const key = `ws_event:${roomId}`;
    
    // Set room context for Sentry
    setRoomContext(roomId, roundType);
    
    // Track performance in Sentry
    trackPerformance(`ws_${eventType}_latency`, latency);
    
    // Store in Redis
    await this.redis.lpush(`metrics:ws_events`, JSON.stringify({
      roomId,
      roundType,
      eventType,
      latency,
      timestamp: Date.now(),
    }));
    
    // Keep only last 1000 entries
    await this.redis.ltrim(`metrics:ws_events`, 0, 999);
  }

  /**
   * Get current SLO status
   */
  async getSLOStatus(): Promise<{
    mediaStartSkewP95: number;
    errorRate: number;
    http5xxRate: number;
    alerts: string[];
  }> {
    const alerts: string[] = [];
    
    // Get media sync metrics
    const mediaSyncData = await this.redis.lrange(`metrics:media_sync`, 0, -1);
    const mediaSyncValues = mediaSyncData
      .map(data => JSON.parse(data))
      .map(item => item.syncAccuracy)
      .filter(val => typeof val === 'number');
    
    const mediaStartSkewP95 = this.calculatePercentile(mediaSyncValues, 95);
    
    // Get HTTP request metrics
    const httpData = await this.redis.lrange(`metrics:http_requests`, 0, -1);
    const httpValues = httpData.map(data => JSON.parse(data));
    
    const totalRequests = httpValues.length;
    const errorCount = httpValues.filter(item => item.statusCode >= 400).length;
    const http5xxCount = httpValues.filter(item => item.statusCode >= 500).length;
    
    const errorRate = totalRequests > 0 ? (errorCount / totalRequests) * 100 : 0;
    const http5xxRate = totalRequests > 0 ? (http5xxCount / totalRequests) * 100 : 0;
    
    // Check thresholds and generate alerts
    if (mediaStartSkewP95 > this.thresholds.mediaStartSkewP95) {
      alerts.push(`Media start skew P95 is ${mediaStartSkewP95.toFixed(2)}ms (threshold: ${this.thresholds.mediaStartSkewP95}ms)`);
    }
    
    if (errorRate > this.thresholds.errorRate) {
      alerts.push(`Error rate is ${errorRate.toFixed(2)}% (threshold: ${this.thresholds.errorRate}%)`);
    }
    
    if (http5xxRate > this.thresholds.http5xxRate) {
      alerts.push(`5xx rate is ${http5xxRate.toFixed(2)}% (threshold: ${this.thresholds.http5xxRate}%)`);
    }
    
    return {
      mediaStartSkewP95,
      errorRate,
      http5xxRate,
      alerts,
    };
  }

  /**
   * Get dashboard metrics
   */
  async getDashboardMetrics(): Promise<{
    conversions: {
      roomCreated: number;
      playerJoined: number;
      roundStarted: number;
      answerSubmitted: number;
    };
    latencies: {
      mediaStartSkew: {
        p50: number;
        p95: number;
        p99: number;
      };
      httpResponseTime: {
        p50: number;
        p95: number;
        p99: number;
      };
    };
    errors: {
      total: number;
      byType: Record<string, number>;
    };
  }> {
    // Get conversion metrics from analytics
    const roomCreated = await this.redis.get('analytics:room_created:count') || '0';
    const playerJoined = await this.redis.get('analytics:player_joined:count') || '0';
    const roundStarted = await this.redis.get('analytics:round_started:count') || '0';
    const answerSubmitted = await this.redis.get('analytics:answer_submitted:count') || '0';
    
    // Get latency metrics
    const mediaSyncData = await this.redis.lrange(`metrics:media_sync`, 0, -1);
    const mediaSyncValues = mediaSyncData
      .map(data => JSON.parse(data))
      .map(item => item.syncAccuracy)
      .filter(val => typeof val === 'number')
      .sort((a, b) => a - b);
    
    const httpData = await this.redis.lrange(`metrics:http_requests`, 0, -1);
    const httpResponseTimes = httpData
      .map(data => JSON.parse(data))
      .map(item => item.responseTime)
      .filter(val => typeof val === 'number')
      .sort((a, b) => a - b);
    
    // Get error metrics
    const errorData = await this.redis.lrange(`metrics:errors`, 0, -1);
    const errors = errorData.map(data => JSON.parse(data));
    const errorByType = errors.reduce((acc, error) => {
      acc[error.type] = (acc[error.type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    return {
      conversions: {
        roomCreated: parseInt(roomCreated),
        playerJoined: parseInt(playerJoined),
        roundStarted: parseInt(roundStarted),
        answerSubmitted: parseInt(answerSubmitted),
      },
      latencies: {
        mediaStartSkew: {
          p50: this.calculatePercentile(mediaSyncValues, 50),
          p95: this.calculatePercentile(mediaSyncValues, 95),
          p99: this.calculatePercentile(mediaSyncValues, 99),
        },
        httpResponseTime: {
          p50: this.calculatePercentile(httpResponseTimes, 50),
          p95: this.calculatePercentile(httpResponseTimes, 95),
          p99: this.calculatePercentile(httpResponseTimes, 99),
        },
      },
      errors: {
        total: errors.length,
        byType: errorByType,
      },
    };
  }

  /**
   * Update local metrics for real-time monitoring
   */
  private updateLocalMetrics(roomId: string, metric: keyof MonitoringMetrics, value: number) {
    if (!this.metrics.has(roomId)) {
      this.metrics.set(roomId, {
        mediaStartSkew: [],
        errorCount: 0,
        totalRequests: 0,
        http5xxCount: 0,
        timestamp: Date.now(),
      });
    }
    
    const metrics = this.metrics.get(roomId)!;
    
    if (metric === 'mediaStartSkew') {
      metrics.mediaStartSkew.push(value);
      // Keep only last 100 values
      if (metrics.mediaStartSkew.length > 100) {
        metrics.mediaStartSkew = metrics.mediaStartSkew.slice(-100);
      }
    } else if (typeof metrics[metric] === 'number') {
      (metrics[metric] as number) += value;
    }
    
    metrics.timestamp = Date.now();
  }

  /**
   * Calculate percentile from sorted array
   */
  private calculatePercentile(sortedArray: number[], percentile: number): number {
    if (sortedArray.length === 0) return 0;
    
    const index = (percentile / 100) * (sortedArray.length - 1);
    const lower = Math.floor(index);
    const upper = Math.ceil(index);
    const weight = index % 1;
    
    if (upper >= sortedArray.length) return sortedArray[sortedArray.length - 1];
    
    return sortedArray[lower] * (1 - weight) + sortedArray[upper] * weight;
  }

  /**
   * Clean up old metrics
   */
  async cleanupOldMetrics() {
    const cutoff = Date.now() - (24 * 60 * 60 * 1000); // 24 hours ago
    
    // Clean up Redis metrics
    const keys = ['metrics:media_sync', 'metrics:http_requests', 'metrics:ws_events', 'metrics:errors'];
    
    for (const key of keys) {
      const data = await this.redis.lrange(key, 0, -1);
      const filtered = data.filter(item => {
        const parsed = JSON.parse(item);
        return parsed.timestamp > cutoff;
      });
      
      if (filtered.length !== data.length) {
        await this.redis.del(key);
        if (filtered.length > 0) {
          await this.redis.lpush(key, ...filtered);
        }
      }
    }
    
    // Clean up local metrics
    for (const [roomId, metrics] of this.metrics.entries()) {
      if (metrics.timestamp < cutoff) {
        this.metrics.delete(roomId);
      }
    }
  }
}
