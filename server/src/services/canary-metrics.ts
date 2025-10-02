import { Redis } from 'ioredis';

interface CanaryMetrics {
  totalRequests: number;
  canaryRequests: number;
  productionRequests: number;
  errorRate: number;
  responseTimeP95: number;
  responseTimeP99: number;
  userSatisfaction: number;
  featureAdoption: Record<string, number>;
  mediaSyncAccuracy: number;
  disconnectionRate: number;
  roundCompletionRate: number;
  answerAccuracy: number;
  bugsReported: number;
  feedbackSubmitted: number;
}

interface CanaryEvent {
  type: 'request' | 'error' | 'response_time' | 'feature_adoption' | 'user_satisfaction' | 'media_sync' | 'disconnection' | 'round_completion' | 'answer_submission' | 'bug_report' | 'feedback';
  timestamp: number;
  data: any;
  sessionId?: string;
  roomId?: string;
  userId?: string;
  isCanary: boolean;
}

class CanaryMetricsService {
  private redis: Redis | null;
  private metrics: CanaryMetrics;
  private events: CanaryEvent[] = [];
  private readonly METRICS_KEY = 'canary:metrics';
  private readonly EVENTS_KEY = 'canary:events';
  private readonly SESSION_KEY = 'canary:session:';

  constructor(redis: Redis | null) {
    this.redis = redis;
    this.metrics = {
      totalRequests: 0,
      canaryRequests: 0,
      productionRequests: 0,
      errorRate: 0,
      responseTimeP95: 0,
      responseTimeP99: 0,
      userSatisfaction: 0,
      featureAdoption: {},
      mediaSyncAccuracy: 0,
      disconnectionRate: 0,
      roundCompletionRate: 0,
      answerAccuracy: 0,
      bugsReported: 0,
      feedbackSubmitted: 0,
    };
  }

  async initialize(): Promise<void> {
    try {
      // Load existing metrics from Redis
      if (this.redis) {
        const storedMetrics = await this.redis.get(this.METRICS_KEY);
        if (storedMetrics) {
          this.metrics = { ...this.metrics, ...JSON.parse(storedMetrics) };
        }

        // Load recent events
        const events = await this.redis.lrange(this.EVENTS_KEY, 0, -1);
        this.events = events.map(event => JSON.parse(event));
      }

      console.log('Canary metrics service initialized');
    } catch (error) {
      console.error('Error initializing canary metrics service:', error);
    }
  }

  async trackEvent(event: CanaryEvent): Promise<void> {
    try {
      // Add to in-memory events
      this.events.push(event);
      
      // Store in Redis
      if (this.redis) {
        await this.redis.lpush(this.EVENTS_KEY, JSON.stringify(event));
        
        // Keep only last 1000 events
        await this.redis.ltrim(this.EVENTS_KEY, 0, 999);

        // Store updated metrics
        await this.redis.set(this.METRICS_KEY, JSON.stringify(this.metrics));
      }

      // Update metrics based on event type
      await this.updateMetrics(event);

      console.log('Canary event tracked:', event.type, event.isCanary ? 'CANARY' : 'PRODUCTION');
    } catch (error) {
      console.error('Error tracking canary event:', error);
    }
  }

  private async updateMetrics(event: CanaryEvent): Promise<void> {
    switch (event.type) {
      case 'request':
        this.metrics.totalRequests++;
        if (event.isCanary) {
          this.metrics.canaryRequests++;
        } else {
          this.metrics.productionRequests++;
        }
        break;

      case 'error':
        const errorRate = (event.data.errorCount / event.data.totalRequests) * 100;
        this.metrics.errorRate = (this.metrics.errorRate + errorRate) / 2;
        break;

      case 'response_time':
        this.metrics.responseTimeP95 = Math.max(this.metrics.responseTimeP95, event.data.p95);
        this.metrics.responseTimeP99 = Math.max(this.metrics.responseTimeP99, event.data.p99);
        break;

      case 'feature_adoption':
        const feature = event.data.feature;
        this.metrics.featureAdoption[feature] = (this.metrics.featureAdoption[feature] || 0) + 1;
        break;

      case 'user_satisfaction':
        const satisfaction = event.data.satisfaction;
        this.metrics.userSatisfaction = (this.metrics.userSatisfaction + satisfaction) / 2;
        break;

      case 'media_sync':
        const accuracy = event.data.accuracy;
        this.metrics.mediaSyncAccuracy = (this.metrics.mediaSyncAccuracy + accuracy) / 2;
        break;

      case 'disconnection':
        this.metrics.disconnectionRate = (this.metrics.disconnectionRate + event.data.rate) / 2;
        break;

      case 'round_completion':
        const completionRate = event.data.completed / event.data.total;
        this.metrics.roundCompletionRate = (this.metrics.roundCompletionRate + completionRate) / 2;
        break;

      case 'answer_submission':
        const accuracy = event.data.correct / event.data.total;
        this.metrics.answerAccuracy = (this.metrics.answerAccuracy + accuracy) / 2;
        break;

      case 'bug_report':
        this.metrics.bugsReported++;
        break;

      case 'feedback':
        this.metrics.feedbackSubmitted++;
        break;
    }
  }

  async getMetrics(): Promise<CanaryMetrics> {
    return { ...this.metrics };
  }

  async getMetricsSummary(): Promise<any> {
    const canaryTrafficPercentage = this.metrics.totalRequests > 0 
      ? (this.metrics.canaryRequests / this.metrics.totalRequests) * 100 
      : 0;

    return {
      traffic: {
        total: this.metrics.totalRequests,
        canary: this.metrics.canaryRequests,
        production: this.metrics.productionRequests,
        canaryPercentage: Math.round(canaryTrafficPercentage * 100) / 100,
      },
      performance: {
        errorRate: Math.round(this.metrics.errorRate * 100) / 100,
        responseTimeP95: Math.round(this.metrics.responseTimeP95),
        responseTimeP99: Math.round(this.metrics.responseTimeP99),
        mediaSyncAccuracy: Math.round(this.metrics.mediaSyncAccuracy * 100) / 100,
      },
      userExperience: {
        satisfaction: Math.round(this.metrics.userSatisfaction * 100) / 100,
        disconnectionRate: Math.round(this.metrics.disconnectionRate * 100) / 100,
        roundCompletionRate: Math.round(this.metrics.roundCompletionRate * 100) / 100,
        answerAccuracy: Math.round(this.metrics.answerAccuracy * 100) / 100,
      },
      feedback: {
        bugsReported: this.metrics.bugsReported,
        feedbackSubmitted: this.metrics.feedbackSubmitted,
      },
      featureAdoption: this.metrics.featureAdoption,
    };
  }

  async getEvents(filters?: {
    type?: string;
    isCanary?: boolean;
    startTime?: number;
    endTime?: number;
    limit?: number;
  }): Promise<CanaryEvent[]> {
    let filteredEvents = [...this.events];

    if (filters) {
      if (filters.type) {
        filteredEvents = filteredEvents.filter(e => e.type === filters.type);
      }
      if (filters.isCanary !== undefined) {
        filteredEvents = filteredEvents.filter(e => e.isCanary === filters.isCanary);
      }
      if (filters.startTime) {
        filteredEvents = filteredEvents.filter(e => e.timestamp >= filters.startTime!);
      }
      if (filters.endTime) {
        filteredEvents = filteredEvents.filter(e => e.timestamp <= filters.endTime!);
      }
      if (filters.limit) {
        filteredEvents = filteredEvents.slice(0, filters.limit);
      }
    }

    return filteredEvents;
  }

  async getSessionMetrics(sessionId: string): Promise<any> {
    try {
      if (!this.redis) return null;
      
      const sessionData = await this.redis.get(`${this.SESSION_KEY}${sessionId}`);
      if (!sessionData) {
        return null;
      }

      return JSON.parse(sessionData);
    } catch (error) {
      console.error('Error getting session metrics:', error);
      return null;
    }
  }

  async updateSessionMetrics(sessionId: string, metrics: any): Promise<void> {
    try {
      if (!this.redis) return;
      
      await this.redis.set(
        `${this.SESSION_KEY}${sessionId}`,
        JSON.stringify(metrics),
        'EX',
        86400 // 24 hours
      );
    } catch (error) {
      console.error('Error updating session metrics:', error);
    }
  }

  async getFeatureAdoptionMetrics(): Promise<any> {
    const totalAdoptions = Object.values(this.metrics.featureAdoption).reduce((sum, count) => sum + count, 0);
    
    return {
      totalAdoptions,
      features: Object.entries(this.metrics.featureAdoption).map(([feature, count]) => ({
        feature,
        count,
        percentage: totalAdoptions > 0 ? Math.round((count / totalAdoptions) * 10000) / 100 : 0,
      })),
    };
  }

  async getErrorAnalysis(): Promise<any> {
    const errorEvents = this.events.filter(e => e.type === 'error');
    const canaryErrors = errorEvents.filter(e => e.isCanary);
    const productionErrors = errorEvents.filter(e => !e.isCanary);

    return {
      totalErrors: errorEvents.length,
      canaryErrors: canaryErrors.length,
      productionErrors: productionErrors.length,
      canaryErrorRate: canaryErrors.length / Math.max(this.metrics.canaryRequests, 1) * 100,
      productionErrorRate: productionErrors.length / Math.max(this.metrics.productionRequests, 1) * 100,
      errorTypes: this.groupErrorsByType(errorEvents),
    };
  }

  private groupErrorsByType(events: CanaryEvent[]): Record<string, number> {
    const errorTypes: Record<string, number> = {};
    
    events.forEach(event => {
      const errorType = event.data.errorType || 'unknown';
      errorTypes[errorType] = (errorTypes[errorType] || 0) + 1;
    });

    return errorTypes;
  }

  async getPerformanceComparison(): Promise<any> {
    const canaryEvents = this.events.filter(e => e.isCanary);
    const productionEvents = this.events.filter(e => !e.isCanary);

    const canaryResponseTimes = canaryEvents
      .filter(e => e.type === 'response_time')
      .map(e => e.data.p95);
    
    const productionResponseTimes = productionEvents
      .filter(e => e.type === 'response_time')
      .map(e => e.data.p95);

    return {
      canary: {
        averageResponseTime: canaryResponseTimes.length > 0 
          ? Math.round(canaryResponseTimes.reduce((sum, time) => sum + time, 0) / canaryResponseTimes.length)
          : 0,
        maxResponseTime: canaryResponseTimes.length > 0 ? Math.max(...canaryResponseTimes) : 0,
        errorRate: this.metrics.errorRate,
      },
      production: {
        averageResponseTime: productionResponseTimes.length > 0 
          ? Math.round(productionResponseTimes.reduce((sum, time) => sum + time, 0) / productionResponseTimes.length)
          : 0,
        maxResponseTime: productionResponseTimes.length > 0 ? Math.max(...productionResponseTimes) : 0,
        errorRate: this.metrics.errorRate,
      },
    };
  }

  async resetMetrics(): Promise<void> {
    try {
      this.metrics = {
        totalRequests: 0,
        canaryRequests: 0,
        productionRequests: 0,
        errorRate: 0,
        responseTimeP95: 0,
        responseTimeP99: 0,
        userSatisfaction: 0,
        featureAdoption: {},
        mediaSyncAccuracy: 0,
        disconnectionRate: 0,
        roundCompletionRate: 0,
        answerAccuracy: 0,
        bugsReported: 0,
        feedbackSubmitted: 0,
      };

      this.events = [];
      
      if (this.redis) {
        await this.redis.del(this.METRICS_KEY);
        await this.redis.del(this.EVENTS_KEY);
      }

      console.log('Canary metrics reset');
    } catch (error) {
      console.error('Error resetting canary metrics:', error);
    }
  }

  async exportMetrics(): Promise<any> {
    return {
      metrics: this.metrics,
      events: this.events,
      summary: await this.getMetricsSummary(),
      featureAdoption: await this.getFeatureAdoptionMetrics(),
      errorAnalysis: await this.getErrorAnalysis(),
      performanceComparison: await this.getPerformanceComparison(),
      exportedAt: new Date().toISOString(),
    };
  }
}

export default CanaryMetricsService;
