import { Router } from 'express';
import { z } from 'zod';

const router: Router = Router();

// Canary configuration schema
const CanaryConfigSchema = z.object({
  trafficPercentage: z.number().min(0).max(100),
  enabled: z.boolean(),
  features: z.array(z.string()),
  userGroups: z.array(z.string()).optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
});

// Canary metrics schema
const CanaryMetricsSchema = z.object({
  totalRequests: z.number(),
  canaryRequests: z.number(),
  productionRequests: z.number(),
  errorRate: z.number(),
  responseTimeP95: z.number(),
  userSatisfaction: z.number().optional(),
  featureAdoption: z.record(z.number()),
});

// In-memory canary configuration
let canaryConfig = {
  trafficPercentage: 10,
  enabled: false,
  features: ['mediaRounds', 'canaryUserTesting', 'canaryFeedbackCollection'],
  userGroups: [],
  startTime: null,
  endTime: null,
};

// In-memory canary metrics
let canaryMetrics: CanaryMetricsSchema = {
  totalRequests: 0,
  canaryRequests: 0,
  productionRequests: 0,
  errorRate: 0,
  responseTimeP95: 0,
  userSatisfaction: 0,
  featureAdoption: {},
};

// Get canary configuration
router.get('/config', (req, res) => {
  try {
    res.json({
      config: canaryConfig,
      metrics: canaryMetrics,
      status: canaryConfig.enabled ? 'active' : 'inactive',
    });
  } catch (error) {
    console.error('Error getting canary config:', error);
    res.status(500).json({ error: 'Failed to get canary configuration' });
  }
});

// Update canary configuration
router.put('/config', (req, res) => {
  try {
    const validatedConfig = CanaryConfigSchema.parse(req.body);
    
    canaryConfig = { ...canaryConfig, ...validatedConfig };
    
    // Log canary configuration change
    console.log('Canary configuration updated:', canaryConfig);
    
    res.json({
      message: 'Canary configuration updated successfully',
      config: canaryConfig,
    });
  } catch (error) {
    console.error('Error updating canary config:', error);
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: 'Invalid canary configuration',
        details: error.errors,
      });
    }
    res.status(500).json({ error: 'Failed to update canary configuration' });
  }
});

// Start canary release
router.post('/start', (req, res) => {
  try {
    const { trafficPercentage = 10, features = [], userGroups = [] } = req.body;
    
    canaryConfig = {
      ...canaryConfig,
      enabled: true,
      trafficPercentage,
      features,
      userGroups,
      startTime: new Date().toISOString(),
      endTime: null,
    };
    
    // Reset metrics for new canary release
    canaryMetrics = {
      totalRequests: 0,
      canaryRequests: 0,
      productionRequests: 0,
      errorRate: 0,
      responseTimeP95: 0,
      userSatisfaction: 0,
      featureAdoption: {},
    };
    
    console.log('Canary release started:', canaryConfig);
    
    res.json({
      message: 'Canary release started successfully',
      config: canaryConfig,
    });
  } catch (error) {
    console.error('Error starting canary release:', error);
    res.status(500).json({ error: 'Failed to start canary release' });
  }
});

// Stop canary release
router.post('/stop', (req, res) => {
  try {
    canaryConfig = {
      ...canaryConfig,
      enabled: false,
      endTime: new Date().toISOString(),
    };
    
    console.log('Canary release stopped:', canaryConfig);
    
    res.json({
      message: 'Canary release stopped successfully',
      config: canaryConfig,
      finalMetrics: canaryMetrics,
    });
  } catch (error) {
    console.error('Error stopping canary release:', error);
    res.status(500).json({ error: 'Failed to stop canary release' });
  }
});

// Get canary metrics
router.get('/metrics', (req, res) => {
  try {
    const { startTime, endTime } = req.query;
    
    // In production, filter metrics by time range
    let filteredMetrics = canaryMetrics;
    
    if (startTime && endTime) {
      // Filter metrics by time range (implementation depends on storage)
      // For now, return all metrics
    }
    
    res.json({
      metrics: filteredMetrics,
      config: canaryConfig,
      summary: {
        canaryTrafficPercentage: canaryConfig.enabled 
          ? (canaryMetrics.canaryRequests / Math.max(canaryMetrics.totalRequests, 1)) * 100 
          : 0,
        successRate: 100 - canaryMetrics.errorRate,
        averageResponseTime: canaryMetrics.responseTimeP95,
      },
    });
  } catch (error) {
    console.error('Error getting canary metrics:', error);
    res.status(500).json({ error: 'Failed to get canary metrics' });
  }
});

// Update canary metrics (called by middleware)
router.post('/metrics', (req, res) => {
  try {
    const { type, data } = req.body;
    
    switch (type) {
      case 'request':
        canaryMetrics.totalRequests++;
        if (data.isCanary) {
          canaryMetrics.canaryRequests++;
        } else {
          canaryMetrics.productionRequests++;
        }
        break;
        
      case 'error':
        canaryMetrics.errorRate = (canaryMetrics.errorRate + data.errorRate) / 2;
        break;
        
      case 'response_time':
        canaryMetrics.responseTimeP95 = Math.max(canaryMetrics.responseTimeP95, data.responseTime);
        break;
        
      case 'feature_adoption':
        canaryMetrics.featureAdoption[data.feature] = 
          (canaryMetrics.featureAdoption[data.feature] || 0) + 1;
        break;
        
      case 'user_satisfaction':
        canaryMetrics.userSatisfaction = 
          (canaryMetrics.userSatisfaction + data.satisfaction) / 2;
        break;
    }
    
    res.json({ message: 'Metrics updated successfully' });
  } catch (error) {
    console.error('Error updating canary metrics:', error);
    res.status(500).json({ error: 'Failed to update canary metrics' });
  }
});

// Get canary traffic decision for a request
router.get('/traffic-decision', (req, res) => {
  try {
    const { userId, ip, userAgent } = req.query;
    
    if (!canaryConfig.enabled) {
      return res.json({ isCanary: false, reason: 'canary_disabled' });
    }
    
    // Simple traffic routing based on IP hash
    const ipHash = ip ? ip.split('.').reduce((a, b) => a + parseInt(b), 0) : 0;
    const trafficBucket = ipHash % 100;
    const isCanary = trafficBucket < canaryConfig.trafficPercentage;
    
    // Check if user is in specific user groups
    if (canaryConfig.userGroups.length > 0) {
      // In production, check against user groups
      // For now, use simple logic
      const userGroup = userId ? `group_${userId}` : 'anonymous';
      const inUserGroup = canaryConfig.userGroups.includes(userGroup);
      
      if (inUserGroup) {
        return res.json({ isCanary: true, reason: 'user_group' });
      }
    }
    
    res.json({
      isCanary,
      reason: isCanary ? 'traffic_percentage' : 'production_traffic',
      trafficPercentage: canaryConfig.trafficPercentage,
      trafficBucket,
    });
  } catch (error) {
    console.error('Error getting traffic decision:', error);
    res.status(500).json({ error: 'Failed to get traffic decision' });
  }
});

// Health check for canary environment
router.get('/health', (req, res) => {
  try {
    const health = {
      status: 'healthy',
      canary: canaryConfig.enabled,
      trafficPercentage: canaryConfig.trafficPercentage,
      uptime: canaryConfig.startTime 
        ? Date.now() - new Date(canaryConfig.startTime).getTime()
        : 0,
      metrics: {
        totalRequests: canaryMetrics.totalRequests,
        canaryRequests: canaryMetrics.canaryRequests,
        errorRate: canaryMetrics.errorRate,
      },
    };
    
    res.json(health);
  } catch (error) {
    console.error('Error checking canary health:', error);
    res.status(500).json({ error: 'Failed to check canary health' });
  }
});

export default router;
