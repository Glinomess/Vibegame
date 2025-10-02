import { Request, Response, NextFunction } from 'express';
import { MonitoringService } from '../services/monitoring.js';
import { PrismaClient } from '@prisma/client';
import { Redis } from 'ioredis';

let monitoringService: MonitoringService;

export function initMonitoringMiddleware(prisma: PrismaClient, redis: Redis) {
  monitoringService = new MonitoringService(prisma, redis);
}

/**
 * Middleware to track HTTP request metrics
 */
export function trackHttpMetrics(req: Request, res: Response, next: NextFunction) {
  if (!monitoringService) {
    return next();
  }

  const startTime = Date.now();
  const originalSend = res.send;
  
  // Extract room context from request
  const roomId = req.params.roomId || req.body?.roomId || req.query?.roomId;
  const roundType = req.body?.roundType || req.query?.roundType;
  
  // Override res.send to capture response time and status code
  res.send = function(body: any) {
    const responseTime = Date.now() - startTime;
    
    // Track the request asynchronously
    if (roomId) {
      monitoringService.trackHttpRequest(
        roomId as string,
        roundType as string || 'unknown',
        res.statusCode,
        responseTime
      ).catch(error => {
        console.error('Failed to track HTTP request:', error);
      });
    }
    
    return originalSend.call(this, body);
  };
  
  next();
}

/**
 * Middleware to track WebSocket events
 */
export function trackWebSocketMetrics(roomId: string, roundType: string, eventType: string) {
  if (!monitoringService) {
    return;
  }

  const startTime = Date.now();
  
  return {
    end: () => {
      const latency = Date.now() - startTime;
      monitoringService.trackWebSocketEvent(roomId, roundType, eventType, latency)
        .catch(error => {
          console.error('Failed to track WebSocket event:', error);
        });
    }
  };
}

/**
 * Middleware to track media synchronization
 */
export function trackMediaSync(roomId: string, roundType: string, syncAccuracy: number) {
  if (!monitoringService) {
    return;
  }

  monitoringService.trackMediaSync(roomId, roundType, syncAccuracy)
    .catch(error => {
      console.error('Failed to track media sync:', error);
    });
}
