import { Router } from 'express';
import { z } from 'zod';

const router: Router = Router();

// Test group schema
const TestGroupSchema = z.object({
  groupId: z.string(),
  name: z.string(),
  participants: z.array(z.object({
    userId: z.string(),
    name: z.string(),
    role: z.enum(['HOST', 'PLAYER']),
    teamId: z.string().optional(),
  })),
  startTime: z.string(),
  endTime: z.string().optional(),
  duration: z.number().optional(),
  rounds: z.array(z.object({
    roundId: z.string(),
    roundType: z.string(),
    startTime: z.string(),
    endTime: z.string().optional(),
    duration: z.number().optional(),
    questions: z.array(z.object({
      questionId: z.string(),
      mediaType: z.string().optional(),
      mediaUrl: z.string().optional(),
      correctAnswer: z.string(),
      userAnswers: z.record(z.string()),
      responseTime: z.number().optional(),
      accuracy: z.number().optional(),
    })),
  })),
  metrics: z.object({
    totalRounds: z.number(),
    completedRounds: z.number(),
    averageResponseTime: z.number(),
    mediaSyncAccuracy: z.number(),
    errorCount: z.number(),
    disconnections: z.number(),
    bugsReported: z.number(),
    userSatisfaction: z.number(),
  }).optional(),
  status: z.enum(['scheduled', 'in_progress', 'completed', 'failed']),
  errors: z.array(z.object({
    type: z.string(),
    message: z.string(),
    timestamp: z.string(),
    severity: z.enum(['low', 'medium', 'high', 'critical']),
    context: z.record(z.any()).optional(),
  })).optional(),
});

// In-memory storage for test groups
const testGroups = new Map<string, any>();

// Create a new test group
router.post('/groups', (req, res) => {
  try {
    const { name, participants } = req.body;
    
    const groupId = `test_group_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const testGroup = {
      groupId,
      name,
      participants,
      startTime: new Date().toISOString(),
      endTime: null,
      duration: null,
      rounds: [],
      metrics: {
        totalRounds: 0,
        completedRounds: 0,
        averageResponseTime: 0,
        mediaSyncAccuracy: 0,
        errorCount: 0,
        disconnections: 0,
        bugsReported: 0,
        userSatisfaction: 0,
      },
      status: 'scheduled',
      errors: [],
    };
    
    testGroups.set(groupId, testGroup);
    
    console.log('Test group created:', groupId, name);
    
    res.json({
      message: 'Test group created successfully',
      groupId,
      testGroup,
    });
  } catch (error) {
    console.error('Error creating test group:', error);
    res.status(500).json({ error: 'Failed to create test group' });
  }
});

// Start test group
router.post('/groups/:groupId/start', (req, res) => {
  try {
    const { groupId } = req.params;
    
    const testGroup = testGroups.get(groupId);
    
    if (!testGroup) {
      return res.status(404).json({ error: 'Test group not found' });
    }
    
    if (testGroup.status !== 'scheduled') {
      return res.status(400).json({ error: 'Test group is not in scheduled status' });
    }
    
    testGroup.status = 'in_progress';
    testGroup.startTime = new Date().toISOString();
    
    testGroups.set(groupId, testGroup);
    
    console.log('Test group started:', groupId);
    
    res.json({
      message: 'Test group started successfully',
      testGroup,
    });
  } catch (error) {
    console.error('Error starting test group:', error);
    res.status(500).json({ error: 'Failed to start test group' });
  }
});

// Complete test group
router.post('/groups/:groupId/complete', (req, res) => {
  try {
    const { groupId } = req.params;
    const { metrics, errors } = req.body;
    
    const testGroup = testGroups.get(groupId);
    
    if (!testGroup) {
      return res.status(404).json({ error: 'Test group not found' });
    }
    
    if (testGroup.status !== 'in_progress') {
      return res.status(400).json({ error: 'Test group is not in progress' });
    }
    
    testGroup.status = 'completed';
    testGroup.endTime = new Date().toISOString();
    testGroup.duration = new Date(testGroup.endTime).getTime() - new Date(testGroup.startTime).getTime();
    
    if (metrics) {
      testGroup.metrics = { ...testGroup.metrics, ...metrics };
    }
    
    if (errors) {
      testGroup.errors = [...(testGroup.errors || []), ...errors];
    }
    
    testGroups.set(groupId, testGroup);
    
    console.log('Test group completed:', groupId, 'duration:', Math.round(testGroup.duration / 1000 / 60), 'minutes');
    
    res.json({
      message: 'Test group completed successfully',
      testGroup,
    });
  } catch (error) {
    console.error('Error completing test group:', error);
    res.status(500).json({ error: 'Failed to complete test group' });
  }
});

// Add error to test group
router.post('/groups/:groupId/errors', (req, res) => {
  try {
    const { groupId } = req.params;
    const { type, message, severity, context } = req.body;
    
    const testGroup = testGroups.get(groupId);
    
    if (!testGroup) {
      return res.status(404).json({ error: 'Test group not found' });
    }
    
    const error = {
      type,
      message,
      timestamp: new Date().toISOString(),
      severity,
      context: context || {},
    };
    
    testGroup.errors = testGroup.errors || [];
    testGroup.errors.push(error);
    
    // Update error count in metrics
    testGroup.metrics.errorCount = (testGroup.metrics.errorCount || 0) + 1;
    
    testGroups.set(groupId, testGroup);
    
    console.log('Error added to test group:', groupId, type, severity);
    
    res.json({
      message: 'Error added successfully',
      error,
    });
  } catch (error) {
    console.error('Error adding error to test group:', error);
    res.status(500).json({ error: 'Failed to add error to test group' });
  }
});

// Get test group
router.get('/groups/:groupId', (req, res) => {
  try {
    const { groupId } = req.params;
    
    const testGroup = testGroups.get(groupId);
    
    if (!testGroup) {
      return res.status(404).json({ error: 'Test group not found' });
    }
    
    res.json(testGroup);
  } catch (error) {
    console.error('Error getting test group:', error);
    res.status(500).json({ error: 'Failed to get test group' });
  }
});

// Get all test groups
router.get('/groups', (req, res) => {
  try {
    const { status, startDate, endDate } = req.query;
    
    let groups = Array.from(testGroups.values());
    
    // Filter by status
    if (status) {
      groups = groups.filter(g => g.status === status);
    }
    
    // Filter by date range
    if (startDate) {
      groups = groups.filter(g => new Date(g.startTime) >= new Date(startDate as string));
    }
    
    if (endDate) {
      groups = groups.filter(g => new Date(g.startTime) <= new Date(endDate as string));
    }
    
    // Sort by start time (newest first)
    groups.sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());
    
    res.json({
      groups,
      total: groups.length,
      completed: groups.filter(g => g.status === 'completed').length,
      inProgress: groups.filter(g => g.status === 'in_progress').length,
      scheduled: groups.filter(g => g.status === 'scheduled').length,
      failed: groups.filter(g => g.status === 'failed').length,
    });
  } catch (error) {
    console.error('Error getting test groups:', error);
    res.status(500).json({ error: 'Failed to get test groups' });
  }
});

// Get test validation summary
router.get('/validation/summary', (req, res) => {
  try {
    const groups = Array.from(testGroups.values());
    const completedGroups = groups.filter(g => g.status === 'completed');
    
    if (completedGroups.length === 0) {
      return res.json({
        totalGroups: groups.length,
        completedGroups: 0,
        successRate: 0,
        averageDuration: 0,
        totalErrors: 0,
        criticalErrors: 0,
        validationPassed: false,
        recommendations: ['No completed test groups found'],
      });
    }
    
    // Calculate validation metrics
    const totalErrors = completedGroups.reduce((sum, g) => sum + (g.errors?.length || 0), 0);
    const criticalErrors = completedGroups.reduce((sum, g) => 
      sum + (g.errors?.filter((e: any) => e.severity === 'critical').length || 0), 0
    );
    
    const averageDuration = completedGroups.reduce((sum, g) => sum + (g.duration || 0), 0) / completedGroups.length;
    
    const successRate = criticalErrors === 0 ? 100 : Math.max(0, 100 - (criticalErrors / completedGroups.length) * 100);
    
    // Validation criteria
    const validationPassed = 
      completedGroups.length >= 5 && // At least 5 groups completed
      criticalErrors === 0 && // No critical errors
      averageDuration >= 30 * 60 * 1000 && // At least 30 minutes average duration
      successRate >= 95; // At least 95% success rate
    
    // Generate recommendations
    const recommendations = [];
    
    if (completedGroups.length < 5) {
      recommendations.push('Need at least 5 completed test groups');
    }
    
    if (criticalErrors > 0) {
      recommendations.push(`Fix ${criticalErrors} critical errors before production release`);
    }
    
    if (averageDuration < 30 * 60 * 1000) {
      recommendations.push('Test groups should run for at least 30 minutes');
    }
    
    if (successRate < 95) {
      recommendations.push(`Improve success rate from ${Math.round(successRate)}% to at least 95%`);
    }
    
    if (validationPassed) {
      recommendations.push('✅ Canary release validation passed - ready for production');
    }
    
    res.json({
      totalGroups: groups.length,
      completedGroups: completedGroups.length,
      successRate: Math.round(successRate * 100) / 100,
      averageDuration: Math.round(averageDuration / 1000 / 60), // in minutes
      totalErrors,
      criticalErrors,
      validationPassed,
      recommendations,
      detailedMetrics: {
        averageResponseTime: completedGroups.reduce((sum, g) => sum + (g.metrics?.averageResponseTime || 0), 0) / completedGroups.length,
        averageMediaSyncAccuracy: completedGroups.reduce((sum, g) => sum + (g.metrics?.mediaSyncAccuracy || 0), 0) / completedGroups.length,
        averageUserSatisfaction: completedGroups.reduce((sum, g) => sum + (g.metrics?.userSatisfaction || 0), 0) / completedGroups.length,
        totalDisconnections: completedGroups.reduce((sum, g) => sum + (g.metrics?.disconnections || 0), 0),
        totalBugsReported: completedGroups.reduce((sum, g) => sum + (g.metrics?.bugsReported || 0), 0),
      },
    });
  } catch (error) {
    console.error('Error getting validation summary:', error);
    res.status(500).json({ error: 'Failed to get validation summary' });
  }
});

// Get test group analytics
router.get('/analytics', (req, res) => {
  try {
    const groups = Array.from(testGroups.values());
    const completedGroups = groups.filter(g => g.status === 'completed');
    
    if (completedGroups.length === 0) {
      return res.json({
        totalGroups: 0,
        completedGroups: 0,
        averageDuration: 0,
        successRate: 0,
        errorBreakdown: {},
        performanceMetrics: {},
      });
    }
    
    // Calculate analytics
    const totalDuration = completedGroups.reduce((sum, g) => sum + (g.duration || 0), 0);
    const averageDuration = totalDuration / completedGroups.length;
    
    const totalErrors = completedGroups.reduce((sum, g) => sum + (g.errors?.length || 0), 0);
    const errorBreakdown = completedGroups.reduce((acc, g) => {
      g.errors?.forEach((error: any) => {
        acc[error.type] = (acc[error.type] || 0) + 1;
      });
      return acc;
    }, {} as Record<string, number>);
    
    const performanceMetrics = {
      averageResponseTime: completedGroups.reduce((sum, g) => sum + (g.metrics?.averageResponseTime || 0), 0) / completedGroups.length,
      averageMediaSyncAccuracy: completedGroups.reduce((sum, g) => sum + (g.metrics?.mediaSyncAccuracy || 0), 0) / completedGroups.length,
      averageUserSatisfaction: completedGroups.reduce((sum, g) => sum + (g.metrics?.userSatisfaction || 0), 0) / completedGroups.length,
      totalDisconnections: completedGroups.reduce((sum, g) => sum + (g.metrics?.disconnections || 0), 0),
      totalBugsReported: completedGroups.reduce((sum, g) => sum + (g.metrics?.bugsReported || 0), 0),
    };
    
    const successRate = totalErrors === 0 ? 100 : Math.max(0, 100 - (totalErrors / completedGroups.length) * 10);
    
    res.json({
      totalGroups: groups.length,
      completedGroups: completedGroups.length,
      averageDuration: Math.round(averageDuration / 1000 / 60), // in minutes
      successRate: Math.round(successRate * 100) / 100,
      errorBreakdown,
      performanceMetrics,
    });
  } catch (error) {
    console.error('Error getting test analytics:', error);
    res.status(500).json({ error: 'Failed to get test analytics' });
  }
});

// Generate test report
router.get('/report', (req, res) => {
  try {
    const groups = Array.from(testGroups.values());
    const completedGroups = groups.filter(g => g.status === 'completed');
    
    const report = {
      summary: {
        totalGroups: groups.length,
        completedGroups: completedGroups.length,
        successRate: completedGroups.length > 0 
          ? Math.round((1 - (completedGroups.reduce((sum, g) => sum + (g.errors?.length || 0), 0) / completedGroups.length)) * 10000) / 100
          : 0,
        averageDuration: completedGroups.length > 0 
          ? Math.round(completedGroups.reduce((sum, g) => sum + (g.duration || 0), 0) / completedGroups.length / 1000 / 60)
          : 0,
      },
      groups: completedGroups.map(g => ({
        groupId: g.groupId,
        name: g.name,
        duration: Math.round((g.duration || 0) / 1000 / 60),
        rounds: g.rounds.length,
        completedRounds: g.metrics?.completedRounds || 0,
        errors: g.errors?.length || 0,
        criticalErrors: g.errors?.filter((e: any) => e.severity === 'critical').length || 0,
        userSatisfaction: g.metrics?.userSatisfaction || 0,
        mediaSyncAccuracy: g.metrics?.mediaSyncAccuracy || 0,
      })),
      validation: {
        passed: completedGroups.length >= 5 && 
                completedGroups.every(g => (g.errors?.filter((e: any) => e.severity === 'critical').length || 0) === 0) &&
                completedGroups.every(g => (g.duration || 0) >= 30 * 60 * 1000),
        criteria: {
          minGroups: 5,
          maxCriticalErrors: 0,
          minDuration: 30, // minutes
        },
      },
      generatedAt: new Date().toISOString(),
    };
    
    res.json(report);
  } catch (error) {
    console.error('Error generating test report:', error);
    res.status(500).json({ error: 'Failed to generate test report' });
  }
});

export default router;
