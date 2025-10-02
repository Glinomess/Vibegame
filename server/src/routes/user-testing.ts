import { Router } from 'express';
import { z } from 'zod';

const router: Router = Router();

// User testing session schema
const UserTestingSessionSchema = z.object({
  sessionId: z.string(),
  roomId: z.string(),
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
    })),
  })),
  feedback: z.object({
    overallSatisfaction: z.number().min(1).max(5),
    difficulty: z.number().min(1).max(5),
    balance: z.number().min(1).max(5),
    uiUsability: z.number().min(1).max(5),
    mediaQuality: z.number().min(1).max(5),
    synchronization: z.number().min(1).max(5),
    comments: z.string().optional(),
    suggestions: z.string().optional(),
    bugs: z.array(z.string()).optional(),
  }).optional(),
  metrics: z.object({
    totalRounds: z.number(),
    completedRounds: z.number(),
    averageResponseTime: z.number(),
    mediaSyncAccuracy: z.number(),
    errorCount: z.number(),
    disconnections: z.number(),
  }).optional(),
});

// In-memory storage for user testing sessions
const userTestingSessions = new Map<string, any>();

// Create a new user testing session
router.post('/sessions', (req, res) => {
  try {
    const { roomId, participants } = req.body;
    
    const sessionId = `test_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const session = {
      sessionId,
      roomId,
      participants,
      startTime: new Date().toISOString(),
      endTime: null,
      duration: null,
      rounds: [],
      feedback: null,
      metrics: {
        totalRounds: 0,
        completedRounds: 0,
        averageResponseTime: 0,
        mediaSyncAccuracy: 0,
        errorCount: 0,
        disconnections: 0,
      },
    };
    
    userTestingSessions.set(sessionId, session);
    
    console.log('User testing session created:', sessionId);
    
    res.json({
      message: 'User testing session created successfully',
      sessionId,
      session,
    });
  } catch (error) {
    console.error('Error creating user testing session:', error);
    res.status(500).json({ error: 'Failed to create user testing session' });
  }
});

// Get user testing session
router.get('/sessions/:sessionId', (req, res) => {
  try {
    const { sessionId } = req.params;
    
    const session = userTestingSessions.get(sessionId);
    
    if (!session) {
      return res.status(404).json({ error: 'User testing session not found' });
    }
    
    res.json(session);
  } catch (error) {
    console.error('Error getting user testing session:', error);
    res.status(500).json({ error: 'Failed to get user testing session' });
  }
});

// Update user testing session
router.put('/sessions/:sessionId', (req, res) => {
  try {
    const { sessionId } = req.params;
    const updates = req.body;
    
    const session = userTestingSessions.get(sessionId);
    
    if (!session) {
      return res.status(404).json({ error: 'User testing session not found' });
    }
    
    // Update session with new data
    const updatedSession = { ...session, ...updates };
    
    // Calculate duration if end time is set
    if (updates.endTime && !session.endTime) {
      const startTime = new Date(session.startTime);
      const endTime = new Date(updates.endTime);
      updatedSession.duration = endTime.getTime() - startTime.getTime();
    }
    
    userTestingSessions.set(sessionId, updatedSession);
    
    res.json({
      message: 'User testing session updated successfully',
      session: updatedSession,
    });
  } catch (error) {
    console.error('Error updating user testing session:', error);
    res.status(500).json({ error: 'Failed to update user testing session' });
  }
});

// Add round to user testing session
router.post('/sessions/:sessionId/rounds', (req, res) => {
  try {
    const { sessionId } = req.params;
    const { roundId, roundType, questions } = req.body;
    
    const session = userTestingSessions.get(sessionId);
    
    if (!session) {
      return res.status(404).json({ error: 'User testing session not found' });
    }
    
    const round = {
      roundId,
      roundType,
      startTime: new Date().toISOString(),
      endTime: null,
      duration: null,
      questions: questions || [],
    };
    
    session.rounds.push(round);
    session.metrics.totalRounds++;
    
    userTestingSessions.set(sessionId, session);
    
    res.json({
      message: 'Round added to user testing session',
      round,
    });
  } catch (error) {
    console.error('Error adding round to user testing session:', error);
    res.status(500).json({ error: 'Failed to add round to user testing session' });
  }
});

// Complete round in user testing session
router.put('/sessions/:sessionId/rounds/:roundId/complete', (req, res) => {
  try {
    const { sessionId, roundId } = req.params;
    const { userAnswers, responseTime, mediaSyncAccuracy } = req.body;
    
    const session = userTestingSessions.get(sessionId);
    
    if (!session) {
      return res.status(404).json({ error: 'User testing session not found' });
    }
    
    const round = session.rounds.find((r: any) => r.roundId === roundId);
    
    if (!round) {
      return res.status(404).json({ error: 'Round not found' });
    }
    
    // Update round completion
    round.endTime = new Date().toISOString();
    round.duration = new Date(round.endTime).getTime() - new Date(round.startTime).getTime();
    
    // Update user answers
    if (userAnswers) {
      round.questions.forEach((question: any) => {
        question.userAnswers = userAnswers[question.questionId] || {};
      });
    }
    
    // Update session metrics
    session.metrics.completedRounds++;
    
    if (responseTime) {
      const totalResponseTime = session.metrics.averageResponseTime * (session.metrics.completedRounds - 1) + responseTime;
      session.metrics.averageResponseTime = totalResponseTime / session.metrics.completedRounds;
    }
    
    if (mediaSyncAccuracy !== undefined) {
      const totalSyncAccuracy = session.metrics.mediaSyncAccuracy * (session.metrics.completedRounds - 1) + mediaSyncAccuracy;
      session.metrics.mediaSyncAccuracy = totalSyncAccuracy / session.metrics.completedRounds;
    }
    
    userTestingSessions.set(sessionId, session);
    
    res.json({
      message: 'Round completed successfully',
      round,
      metrics: session.metrics,
    });
  } catch (error) {
    console.error('Error completing round:', error);
    res.status(500).json({ error: 'Failed to complete round' });
  }
});

// Submit feedback for user testing session
router.post('/sessions/:sessionId/feedback', (req, res) => {
  try {
    const { sessionId } = req.params;
    const feedback = req.body;
    
    const session = userTestingSessions.get(sessionId);
    
    if (!session) {
      return res.status(404).json({ error: 'User testing session not found' });
    }
    
    // Validate feedback data
    const validatedFeedback = {
      overallSatisfaction: feedback.overallSatisfaction,
      difficulty: feedback.difficulty,
      balance: feedback.balance,
      uiUsability: feedback.uiUsability,
      mediaQuality: feedback.mediaQuality,
      synchronization: feedback.synchronization,
      comments: feedback.comments || '',
      suggestions: feedback.suggestions || '',
      bugs: feedback.bugs || [],
    };
    
    session.feedback = validatedFeedback;
    userTestingSessions.set(sessionId, session);
    
    console.log('Feedback submitted for session:', sessionId, validatedFeedback);
    
    res.json({
      message: 'Feedback submitted successfully',
      feedback: validatedFeedback,
    });
  } catch (error) {
    console.error('Error submitting feedback:', error);
    res.status(500).json({ error: 'Failed to submit feedback' });
  }
});

// Get all user testing sessions
router.get('/sessions', (req, res) => {
  try {
    const { status, startDate, endDate } = req.query;
    
    let sessions = Array.from(userTestingSessions.values());
    
    // Filter by status
    if (status === 'completed') {
      sessions = sessions.filter(s => s.endTime !== null);
    } else if (status === 'active') {
      sessions = sessions.filter(s => s.endTime === null);
    }
    
    // Filter by date range
    if (startDate) {
      sessions = sessions.filter(s => new Date(s.startTime) >= new Date(startDate as string));
    }
    
    if (endDate) {
      sessions = sessions.filter(s => new Date(s.startTime) <= new Date(endDate as string));
    }
    
    res.json({
      sessions,
      total: sessions.length,
      completed: sessions.filter(s => s.endTime !== null).length,
      active: sessions.filter(s => s.endTime === null).length,
    });
  } catch (error) {
    console.error('Error getting user testing sessions:', error);
    res.status(500).json({ error: 'Failed to get user testing sessions' });
  }
});

// Get user testing analytics
router.get('/analytics', (req, res) => {
  try {
    const sessions = Array.from(userTestingSessions.values());
    const completedSessions = sessions.filter(s => s.endTime !== null);
    
    if (completedSessions.length === 0) {
      return res.json({
        totalSessions: 0,
        completedSessions: 0,
        averageDuration: 0,
        averageSatisfaction: 0,
        averageDifficulty: 0,
        averageBalance: 0,
        averageUIUsability: 0,
        averageMediaQuality: 0,
        averageSynchronization: 0,
        commonBugs: [],
        suggestions: [],
      });
    }
    
    // Calculate analytics
    const totalDuration = completedSessions.reduce((sum, s) => sum + (s.duration || 0), 0);
    const averageDuration = totalDuration / completedSessions.length;
    
    const feedbackSessions = completedSessions.filter(s => s.feedback);
    
    const averageSatisfaction = feedbackSessions.length > 0 
      ? feedbackSessions.reduce((sum, s) => sum + s.feedback.overallSatisfaction, 0) / feedbackSessions.length 
      : 0;
    
    const averageDifficulty = feedbackSessions.length > 0 
      ? feedbackSessions.reduce((sum, s) => sum + s.feedback.difficulty, 0) / feedbackSessions.length 
      : 0;
    
    const averageBalance = feedbackSessions.length > 0 
      ? feedbackSessions.reduce((sum, s) => sum + s.feedback.balance, 0) / feedbackSessions.length 
      : 0;
    
    const averageUIUsability = feedbackSessions.length > 0 
      ? feedbackSessions.reduce((sum, s) => sum + s.feedback.uiUsability, 0) / feedbackSessions.length 
      : 0;
    
    const averageMediaQuality = feedbackSessions.length > 0 
      ? feedbackSessions.reduce((sum, s) => sum + s.feedback.mediaQuality, 0) / feedbackSessions.length 
      : 0;
    
    const averageSynchronization = feedbackSessions.length > 0 
      ? feedbackSessions.reduce((sum, s) => sum + s.feedback.synchronization, 0) / feedbackSessions.length 
      : 0;
    
    // Collect common bugs and suggestions
    const allBugs = feedbackSessions.flatMap(s => s.feedback.bugs || []);
    const bugCounts = allBugs.reduce((acc, bug) => {
      acc[bug] = (acc[bug] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    const commonBugs = Object.entries(bugCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 10)
      .map(([bug, count]) => ({ bug, count }));
    
    const allSuggestions = feedbackSessions
      .map(s => s.feedback.suggestions)
      .filter(s => s && s.trim().length > 0);
    
    res.json({
      totalSessions: sessions.length,
      completedSessions: completedSessions.length,
      averageDuration: Math.round(averageDuration / 1000 / 60), // in minutes
      averageSatisfaction: Math.round(averageSatisfaction * 100) / 100,
      averageDifficulty: Math.round(averageDifficulty * 100) / 100,
      averageBalance: Math.round(averageBalance * 100) / 100,
      averageUIUsability: Math.round(averageUIUsability * 100) / 100,
      averageMediaQuality: Math.round(averageMediaQuality * 100) / 100,
      averageSynchronization: Math.round(averageSynchronization * 100) / 100,
      commonBugs,
      suggestions: allSuggestions,
    });
  } catch (error) {
    console.error('Error getting user testing analytics:', error);
    res.status(500).json({ error: 'Failed to get user testing analytics' });
  }
});

// Generate user testing report
router.get('/report', (req, res) => {
  try {
    const sessions = Array.from(userTestingSessions.values());
    const completedSessions = sessions.filter(s => s.endTime !== null);
    const feedbackSessions = completedSessions.filter(s => s.feedback);
    
    const report = {
      summary: {
        totalSessions: sessions.length,
        completedSessions: completedSessions.length,
        feedbackSessions: feedbackSessions.length,
        averageDuration: completedSessions.length > 0 
          ? Math.round(completedSessions.reduce((sum, s) => sum + (s.duration || 0), 0) / completedSessions.length / 1000 / 60)
          : 0,
      },
      feedback: feedbackSessions.length > 0 ? {
        averageSatisfaction: Math.round(feedbackSessions.reduce((sum, s) => sum + s.feedback.overallSatisfaction, 0) / feedbackSessions.length * 100) / 100,
        averageDifficulty: Math.round(feedbackSessions.reduce((sum, s) => sum + s.feedback.difficulty, 0) / feedbackSessions.length * 100) / 100,
        averageBalance: Math.round(feedbackSessions.reduce((sum, s) => sum + s.feedback.balance, 0) / feedbackSessions.length * 100) / 100,
        averageUIUsability: Math.round(feedbackSessions.reduce((sum, s) => sum + s.feedback.uiUsability, 0) / feedbackSessions.length * 100) / 100,
        averageMediaQuality: Math.round(feedbackSessions.reduce((sum, s) => sum + s.feedback.mediaQuality, 0) / feedbackSessions.length * 100) / 100,
        averageSynchronization: Math.round(feedbackSessions.reduce((sum, s) => sum + s.feedback.synchronization, 0) / feedbackSessions.length * 100) / 100,
      } : null,
      sessions: completedSessions.map(s => ({
        sessionId: s.sessionId,
        duration: Math.round((s.duration || 0) / 1000 / 60),
        rounds: s.rounds.length,
        completedRounds: s.metrics.completedRounds,
        feedback: s.feedback ? {
          satisfaction: s.feedback.overallSatisfaction,
          difficulty: s.feedback.difficulty,
          balance: s.feedback.balance,
          uiUsability: s.feedback.uiUsability,
          mediaQuality: s.feedback.mediaQuality,
          synchronization: s.feedback.synchronization,
        } : null,
      })),
      generatedAt: new Date().toISOString(),
    };
    
    res.json(report);
  } catch (error) {
    console.error('Error generating user testing report:', error);
    res.status(500).json({ error: 'Failed to generate user testing report' });
  }
});

export default router;
