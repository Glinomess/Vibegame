import { Router } from 'express';
import { MonitoringService } from '../services/monitoring.js';
import { AlertingService } from '../services/alerting.js';
import { PrismaClient } from '@prisma/client';
import { Redis } from 'ioredis';

const router: Router = Router();

// Initialize services (these would be injected in real app)
let monitoringService: MonitoringService;
let alertingService: AlertingService;

export function initMonitoringRoutes(prisma: PrismaClient, redis: Redis) {
  monitoringService = new MonitoringService(prisma, redis);
  alertingService = new AlertingService({
    slackWebhookUrl: process.env.SLACK_WEBHOOK_URL,
    emailConfig: process.env.EMAIL_CONFIG ? JSON.parse(process.env.EMAIL_CONFIG) : undefined,
  });
}

/**
 * GET /api/monitoring/slo-status
 * Get current SLO status and alerts
 */
router.get('/slo-status', async (req, res) => {
  try {
    const sloStatus = await monitoringService.getSLOStatus();
    res.json(sloStatus);
  } catch (error) {
    console.error('Failed to get SLO status:', error);
    res.status(500).json({ error: 'Failed to get SLO status' });
  }
});

/**
 * GET /api/monitoring/dashboard
 * Get dashboard metrics for observability
 */
router.get('/dashboard', async (req, res) => {
  try {
    const metrics = await monitoringService.getDashboardMetrics();
    res.json(metrics);
  } catch (error) {
    console.error('Failed to get dashboard metrics:', error);
    res.status(500).json({ error: 'Failed to get dashboard metrics' });
  }
});

/**
 * POST /api/monitoring/track-media-sync
 * Track media synchronization performance
 */
router.post('/track-media-sync', async (req, res) => {
  try {
    const { roomId, roundType, syncAccuracy } = req.body;
    
    if (!roomId || typeof syncAccuracy !== 'number') {
      return res.status(400).json({ error: 'roomId and syncAccuracy are required' });
    }
    
    await monitoringService.trackMediaSync(roomId, roundType || 'unknown', syncAccuracy);
    
    // Check if this violates SLO thresholds
    const sloStatus = await monitoringService.getSLOStatus();
    if (sloStatus.alerts.length > 0) {
      // Send alerts for SLO violations
      for (const alert of sloStatus.alerts) {
        if (alert.includes('Media start skew')) {
          await alertingService.sendSLOAlert(
            'media_start_skew',
            sloStatus.mediaStartSkewP95,
            120, // threshold
            roomId,
            roundType
          );
        }
      }
    }
    
    res.json({ success: true });
  } catch (error) {
    console.error('Failed to track media sync:', error);
    res.status(500).json({ error: 'Failed to track media sync' });
  }
});

/**
 * POST /api/monitoring/track-http-request
 * Track HTTP request metrics
 */
router.post('/track-http-request', async (req, res) => {
  try {
    const { roomId, roundType, statusCode, responseTime } = req.body;
    
    if (!roomId || typeof statusCode !== 'number' || typeof responseTime !== 'number') {
      return res.status(400).json({ error: 'roomId, statusCode, and responseTime are required' });
    }
    
    await monitoringService.trackHttpRequest(roomId, roundType || 'unknown', statusCode, responseTime);
    
    // Check if this violates SLO thresholds
    const sloStatus = await monitoringService.getSLOStatus();
    if (sloStatus.alerts.length > 0) {
      // Send alerts for SLO violations
      for (const alert of sloStatus.alerts) {
        if (alert.includes('Error rate')) {
          await alertingService.sendSLOAlert(
            'error_rate',
            sloStatus.errorRate,
            1.0, // threshold
            roomId,
            roundType
          );
        }
        if (alert.includes('5xx rate')) {
          await alertingService.sendSLOAlert(
            'http_5xx_rate',
            sloStatus.http5xxRate,
            0.5, // threshold
            roomId,
            roundType
          );
        }
      }
    }
    
    res.json({ success: true });
  } catch (error) {
    console.error('Failed to track HTTP request:', error);
    res.status(500).json({ error: 'Failed to track HTTP request' });
  }
});

/**
 * POST /api/monitoring/track-ws-event
 * Track WebSocket event metrics
 */
router.post('/track-ws-event', async (req, res) => {
  try {
    const { roomId, roundType, eventType, latency } = req.body;
    
    if (!roomId || !eventType || typeof latency !== 'number') {
      return res.status(400).json({ error: 'roomId, eventType, and latency are required' });
    }
    
    await monitoringService.trackWebSocketEvent(roomId, roundType || 'unknown', eventType, latency);
    res.json({ success: true });
  } catch (error) {
    console.error('Failed to track WebSocket event:', error);
    res.status(500).json({ error: 'Failed to track WebSocket event' });
  }
});

/**
 * POST /api/monitoring/send-test-alert
 * Send a test alert to verify alerting configuration
 */
router.post('/send-test-alert', async (req, res) => {
  try {
    const { type = 'slo_violation', severity = 'medium' } = req.body;
    
    const testAlert = {
      id: 'test_alert',
      type: type as any,
      severity: severity as any,
      title: 'Test Alert',
      message: 'This is a test alert to verify the alerting system is working correctly.',
      metrics: { test: true },
      timestamp: Date.now(),
    };
    
    await alertingService['sendAlert'](testAlert);
    res.json({ success: true, message: 'Test alert sent' });
  } catch (error) {
    console.error('Failed to send test alert:', error);
    res.status(500).json({ error: 'Failed to send test alert' });
  }
});

/**
 * GET /api/monitoring/health
 * Health check endpoint for monitoring system
 */
router.get('/health', async (req, res) => {
  try {
    const sloStatus = await monitoringService.getSLOStatus();
    const isHealthy = sloStatus.alerts.length === 0;
    
    res.status(isHealthy ? 200 : 503).json({
      status: isHealthy ? 'healthy' : 'unhealthy',
      sloStatus,
      timestamp: Date.now(),
    });
  } catch (error) {
    console.error('Health check failed:', error);
    res.status(500).json({
      status: 'error',
      error: 'Health check failed',
      timestamp: Date.now(),
    });
  }
});

export default router;
