import { Router } from 'express';
import { z } from 'zod';
import CanaryMetricsService from '../services/canary-metrics';
import BacklogPrioritizationService from '../services/backlog-prioritization';

const router: Router = Router();

// Initialize services (in production, these would be injected)
let canaryMetricsService: CanaryMetricsService;
let backlogPrioritizationService: BacklogPrioritizationService;

// Canary release configuration
interface CanaryReleaseConfig {
  id: string;
  name: string;
  version: string;
  trafficPercentage: number;
  enabled: boolean;
  startTime: string;
  endTime?: string;
  features: string[];
  userGroups: string[];
  status: 'draft' | 'active' | 'paused' | 'completed' | 'failed';
  rollbackThreshold: {
    errorRate: number;
    responseTimeP95: number;
    userSatisfaction: number;
  };
  successCriteria: {
    minTestGroups: number;
    maxCriticalErrors: number;
    minDuration: number; // minutes
    minSuccessRate: number;
  };
}

// In-memory storage for canary releases
const canaryReleases = new Map<string, CanaryReleaseConfig>();

// Create a new canary release
router.post('/releases', (req, res) => {
  try {
    const { name, version, trafficPercentage, features, userGroups, rollbackThreshold, successCriteria } = req.body;
    
    const releaseId = `canary_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const canaryRelease: CanaryReleaseConfig = {
      id: releaseId,
      name,
      version,
      trafficPercentage: trafficPercentage || 10,
      enabled: false,
      startTime: new Date().toISOString(),
      features: features || [],
      userGroups: userGroups || [],
      status: 'draft',
      rollbackThreshold: {
        errorRate: rollbackThreshold?.errorRate || 5.0,
        responseTimeP95: rollbackThreshold?.responseTimeP95 || 2000,
        userSatisfaction: rollbackThreshold?.userSatisfaction || 3.0,
      },
      successCriteria: {
        minTestGroups: successCriteria?.minTestGroups || 5,
        maxCriticalErrors: successCriteria?.maxCriticalErrors || 0,
        minDuration: successCriteria?.minDuration || 30,
        minSuccessRate: successCriteria?.minSuccessRate || 95,
      },
    };
    
    canaryReleases.set(releaseId, canaryRelease);
    
    console.log('Canary release created:', releaseId, name);
    
    res.json({
      message: 'Canary release created successfully',
      releaseId,
      canaryRelease,
    });
  } catch (error) {
    console.error('Error creating canary release:', error);
    res.status(500).json({ error: 'Failed to create canary release' });
  }
});

// Start canary release
router.post('/releases/:releaseId/start', async (req, res) => {
  try {
    const { releaseId } = req.params;
    
    const canaryRelease = canaryReleases.get(releaseId);
    
    if (!canaryRelease) {
      return res.status(404).json({ error: 'Canary release not found' });
    }
    
    if (canaryRelease.status !== 'draft') {
      return res.status(400).json({ error: 'Canary release is not in draft status' });
    }
    
    // Update release status
    canaryRelease.status = 'active';
    canaryRelease.enabled = true;
    canaryRelease.startTime = new Date().toISOString();
    
    canaryReleases.set(releaseId, canaryRelease);
    
    // Initialize metrics service for this release
    if (canaryMetricsService) {
      await canaryMetricsService.resetMetrics();
    }
    
    console.log('Canary release started:', releaseId);
    
    res.json({
      message: 'Canary release started successfully',
      canaryRelease,
    });
  } catch (error) {
    console.error('Error starting canary release:', error);
    res.status(500).json({ error: 'Failed to start canary release' });
  }
});

// Pause canary release
router.post('/releases/:releaseId/pause', (req, res) => {
  try {
    const { releaseId } = req.params;
    
    const canaryRelease = canaryReleases.get(releaseId);
    
    if (!canaryRelease) {
      return res.status(404).json({ error: 'Canary release not found' });
    }
    
    if (canaryRelease.status !== 'active') {
      return res.status(400).json({ error: 'Canary release is not active' });
    }
    
    canaryRelease.status = 'paused';
    canaryRelease.enabled = false;
    
    canaryReleases.set(releaseId, canaryRelease);
    
    console.log('Canary release paused:', releaseId);
    
    res.json({
      message: 'Canary release paused successfully',
      canaryRelease,
    });
  } catch (error) {
    console.error('Error pausing canary release:', error);
    res.status(500).json({ error: 'Failed to pause canary release' });
  }
});

// Resume canary release
router.post('/releases/:releaseId/resume', (req, res) => {
  try {
    const { releaseId } = req.params;
    
    const canaryRelease = canaryReleases.get(releaseId);
    
    if (!canaryRelease) {
      return res.status(404).json({ error: 'Canary release not found' });
    }
    
    if (canaryRelease.status !== 'paused') {
      return res.status(400).json({ error: 'Canary release is not paused' });
    }
    
    canaryRelease.status = 'active';
    canaryRelease.enabled = true;
    
    canaryReleases.set(releaseId, canaryRelease);
    
    console.log('Canary release resumed:', releaseId);
    
    res.json({
      message: 'Canary release resumed successfully',
      canaryRelease,
    });
  } catch (error) {
    console.error('Error resuming canary release:', error);
    res.status(500).json({ error: 'Failed to resume canary release' });
  }
});

// Complete canary release
router.post('/releases/:releaseId/complete', async (req, res) => {
  try {
    const { releaseId } = req.params;
    const { decision } = req.body; // 'promote' or 'rollback'
    
    const canaryRelease = canaryReleases.get(releaseId);
    
    if (!canaryRelease) {
      return res.status(404).json({ error: 'Canary release not found' });
    }
    
    if (canaryRelease.status !== 'active' && canaryRelease.status !== 'paused') {
      return res.status(400).json({ error: 'Canary release is not active or paused' });
    }
    
    canaryRelease.status = decision === 'promote' ? 'completed' : 'failed';
    canaryRelease.enabled = false;
    canaryRelease.endTime = new Date().toISOString();
    
    canaryReleases.set(releaseId, canaryRelease);
    
    console.log('Canary release completed:', releaseId, decision);
    
    res.json({
      message: `Canary release ${decision}ed successfully`,
      canaryRelease,
    });
  } catch (error) {
    console.error('Error completing canary release:', error);
    res.status(500).json({ error: 'Failed to complete canary release' });
  }
});

// Get canary release
router.get('/releases/:releaseId', (req, res) => {
  try {
    const { releaseId } = req.params;
    
    const canaryRelease = canaryReleases.get(releaseId);
    
    if (!canaryRelease) {
      return res.status(404).json({ error: 'Canary release not found' });
    }
    
    res.json(canaryRelease);
  } catch (error) {
    console.error('Error getting canary release:', error);
    res.status(500).json({ error: 'Failed to get canary release' });
  }
});

// Get all canary releases
router.get('/releases', (req, res) => {
  try {
    const { status } = req.query;
    
    let releases = Array.from(canaryReleases.values());
    
    if (status) {
      releases = releases.filter(r => r.status === status);
    }
    
    // Sort by start time (newest first)
    releases.sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());
    
    res.json({
      releases,
      total: releases.length,
      active: releases.filter(r => r.status === 'active').length,
      completed: releases.filter(r => r.status === 'completed').length,
      failed: releases.filter(r => r.status === 'failed').length,
    });
  } catch (error) {
    console.error('Error getting canary releases:', error);
    res.status(500).json({ error: 'Failed to get canary releases' });
  }
});

// Get canary release dashboard
router.get('/dashboard', async (req, res) => {
  try {
    const activeReleases = Array.from(canaryReleases.values()).filter(r => r.status === 'active');
    
    let metrics = null;
    if (canaryMetricsService && activeReleases.length > 0) {
      metrics = await canaryMetricsService.getMetricsSummary();
    }
    
    let backlogItems = null;
    if (backlogPrioritizationService) {
      backlogItems = await backlogPrioritizationService.getTopPrioritizedItems(10);
    }
    
    res.json({
      activeReleases: activeReleases.length,
      totalReleases: canaryReleases.size,
      metrics,
      topBacklogItems: backlogItems,
      lastUpdated: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error getting canary dashboard:', error);
    res.status(500).json({ error: 'Failed to get canary dashboard' });
  }
});

// Get canary release health
router.get('/health', async (req, res) => {
  try {
    const activeReleases = Array.from(canaryReleases.values()).filter(r => r.status === 'active');
    
    if (activeReleases.length === 0) {
      return res.json({
        status: 'healthy',
        activeReleases: 0,
        message: 'No active canary releases',
      });
    }
    
    let healthStatus = 'healthy';
    const issues = [];
    
    // Check each active release
    for (const release of activeReleases) {
      if (canaryMetricsService) {
        const metrics = await canaryMetricsService.getMetrics();
        
        // Check rollback thresholds
        if (metrics.errorRate > release.rollbackThreshold.errorRate) {
          healthStatus = 'critical';
          issues.push(`Release ${release.id}: Error rate ${metrics.errorRate}% exceeds threshold ${release.rollbackThreshold.errorRate}%`);
        }
        
        if (metrics.responseTimeP95 > release.rollbackThreshold.responseTimeP95) {
          healthStatus = 'warning';
          issues.push(`Release ${release.id}: Response time P95 ${metrics.responseTimeP95}ms exceeds threshold ${release.rollbackThreshold.responseTimeP95}ms`);
        }
        
        if (metrics.userSatisfaction < release.rollbackThreshold.userSatisfaction) {
          healthStatus = 'warning';
          issues.push(`Release ${release.id}: User satisfaction ${metrics.userSatisfaction} below threshold ${release.rollbackThreshold.userSatisfaction}`);
        }
      }
    }
    
    res.json({
      status: healthStatus,
      activeReleases: activeReleases.length,
      issues,
      lastChecked: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error checking canary health:', error);
    res.status(500).json({ error: 'Failed to check canary health' });
  }
});

// Get canary release report
router.get('/releases/:releaseId/report', async (req, res) => {
  try {
    const { releaseId } = req.params;
    
    const canaryRelease = canaryReleases.get(releaseId);
    
    if (!canaryRelease) {
      return res.status(404).json({ error: 'Canary release not found' });
    }
    
    let metrics = null;
    if (canaryMetricsService) {
      metrics = await canaryMetricsService.getMetricsSummary();
    }
    
    let backlogItems = null;
    if (backlogPrioritizationService) {
      backlogItems = await backlogPrioritizationService.getTopPrioritizedItems(10);
    }
    
    const report = {
      release: canaryRelease,
      metrics,
      topBacklogItems: backlogItems,
      generatedAt: new Date().toISOString(),
    };
    
    res.json(report);
  } catch (error) {
    console.error('Error generating canary report:', error);
    res.status(500).json({ error: 'Failed to generate canary report' });
  }
});

// Initialize services
export function initializeCanaryManagement(redis: any) {
  canaryMetricsService = new CanaryMetricsService(redis);
  backlogPrioritizationService = new BacklogPrioritizationService(redis);
  
  // Initialize services
  canaryMetricsService.initialize();
  backlogPrioritizationService.initialize();
  
  console.log('Canary management services initialized');
}

export default router;
