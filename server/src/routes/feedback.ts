import { Router } from 'express';
import { z } from 'zod';

const router: Router = Router();

// Feedback schema
const FeedbackSchema = z.object({
  sessionId: z.string().optional(),
  roomId: z.string().optional(),
  userId: z.string().optional(),
  type: z.enum(['ux', 'balance', 'bug', 'feature', 'general']),
  category: z.string(),
  priority: z.enum(['low', 'medium', 'high', 'critical']),
  title: z.string().min(5).max(200),
  description: z.string().min(10).max(2000),
  rating: z.number().min(1).max(5).optional(),
  tags: z.array(z.string()).optional(),
  screenshots: z.array(z.string()).optional(),
  stepsToReproduce: z.string().optional(),
  expectedBehavior: z.string().optional(),
  actualBehavior: z.string().optional(),
  deviceInfo: z.object({
    userAgent: z.string().optional(),
    screenResolution: z.string().optional(),
    browser: z.string().optional(),
    os: z.string().optional(),
  }).optional(),
  gameContext: z.object({
    roundType: z.string().optional(),
    roundNumber: z.number().optional(),
    teamId: z.string().optional(),
    playerRole: z.string().optional(),
  }).optional(),
  isCanary: z.boolean().default(false),
});

// Feedback response schema
const FeedbackResponseSchema = z.object({
  feedbackId: z.string(),
  status: z.enum(['new', 'acknowledged', 'in_progress', 'resolved', 'closed']),
  assignedTo: z.string().optional(),
  response: z.string().optional(),
  resolution: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

// In-memory storage for feedback
const feedbackStore = new Map<string, any>();
const feedbackResponses = new Map<string, any>();

// Submit feedback
router.post('/', (req, res) => {
  try {
    const feedbackData = FeedbackSchema.parse(req.body);
    
    const feedbackId = `feedback_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const feedback = {
      ...feedbackData,
      feedbackId,
      status: 'new',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      votes: 0,
      comments: [],
    };
    
    feedbackStore.set(feedbackId, feedback);
    
    console.log('Feedback submitted:', feedbackId, feedback.type, feedback.priority);
    
    res.json({
      message: 'Feedback submitted successfully',
      feedbackId,
      feedback,
    });
  } catch (error) {
    console.error('Error submitting feedback:', error);
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: 'Invalid feedback data',
        details: error.errors,
      });
    }
    res.status(500).json({ error: 'Failed to submit feedback' });
  }
});

// Get feedback by ID
router.get('/:feedbackId', (req, res) => {
  try {
    const { feedbackId } = req.params;
    
    const feedback = feedbackStore.get(feedbackId);
    
    if (!feedback) {
      return res.status(404).json({ error: 'Feedback not found' });
    }
    
    const response = feedbackResponses.get(feedbackId);
    
    res.json({
      feedback,
      response: response || null,
    });
  } catch (error) {
    console.error('Error getting feedback:', error);
    res.status(500).json({ error: 'Failed to get feedback' });
  }
});

// Get all feedback with filters
router.get('/', (req, res) => {
  try {
    const { 
      type, 
      priority, 
      status, 
      category, 
      isCanary, 
      startDate, 
      endDate,
      limit = 50,
      offset = 0 
    } = req.query;
    
    let feedbacks = Array.from(feedbackStore.values());
    
    // Apply filters
    if (type) {
      feedbacks = feedbacks.filter(f => f.type === type);
    }
    
    if (priority) {
      feedbacks = feedbacks.filter(f => f.priority === priority);
    }
    
    if (status) {
      feedbacks = feedbacks.filter(f => f.status === status);
    }
    
    if (category) {
      feedbacks = feedbacks.filter(f => f.category === category);
    }
    
    if (isCanary !== undefined) {
      feedbacks = feedbacks.filter(f => f.isCanary === (isCanary === 'true'));
    }
    
    if (startDate) {
      feedbacks = feedbacks.filter(f => new Date(f.createdAt) >= new Date(startDate as string));
    }
    
    if (endDate) {
      feedbacks = feedbacks.filter(f => new Date(f.createdAt) <= new Date(endDate as string));
    }
    
    // Sort by creation date (newest first)
    feedbacks.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    
    // Apply pagination
    const total = feedbacks.length;
    const paginatedFeedbacks = feedbacks.slice(
      parseInt(offset as string), 
      parseInt(offset as string) + parseInt(limit as string)
    );
    
    res.json({
      feedbacks: paginatedFeedbacks,
      total,
      limit: parseInt(limit as string),
      offset: parseInt(offset as string),
    });
  } catch (error) {
    console.error('Error getting feedback:', error);
    res.status(500).json({ error: 'Failed to get feedback' });
  }
});

// Update feedback status
router.put('/:feedbackId/status', (req, res) => {
  try {
    const { feedbackId } = req.params;
    const { status, assignedTo, response } = req.body;
    
    const feedback = feedbackStore.get(feedbackId);
    
    if (!feedback) {
      return res.status(404).json({ error: 'Feedback not found' });
    }
    
    // Update feedback
    feedback.status = status;
    feedback.updatedAt = new Date().toISOString();
    
    if (assignedTo) {
      feedback.assignedTo = assignedTo;
    }
    
    feedbackStore.set(feedbackId, feedback);
    
    // Create or update response
    if (response) {
      const feedbackResponse = {
        feedbackId,
        status,
        assignedTo,
        response,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      
      feedbackResponses.set(feedbackId, feedbackResponse);
    }
    
    res.json({
      message: 'Feedback status updated successfully',
      feedback,
    });
  } catch (error) {
    console.error('Error updating feedback status:', error);
    res.status(500).json({ error: 'Failed to update feedback status' });
  }
});

// Vote on feedback
router.post('/:feedbackId/vote', (req, res) => {
  try {
    const { feedbackId } = req.params;
    const { vote } = req.body; // 1 for upvote, -1 for downvote
    
    const feedback = feedbackStore.get(feedbackId);
    
    if (!feedback) {
      return res.status(404).json({ error: 'Feedback not found' });
    }
    
    feedback.votes = (feedback.votes || 0) + vote;
    feedbackStore.set(feedbackId, feedback);
    
    res.json({
      message: 'Vote recorded successfully',
      votes: feedback.votes,
    });
  } catch (error) {
    console.error('Error voting on feedback:', error);
    res.status(500).json({ error: 'Failed to vote on feedback' });
  }
});

// Add comment to feedback
router.post('/:feedbackId/comments', (req, res) => {
  try {
    const { feedbackId } = req.params;
    const { comment, author } = req.body;
    
    const feedback = feedbackStore.get(feedbackId);
    
    if (!feedback) {
      return res.status(404).json({ error: 'Feedback not found' });
    }
    
    const commentData = {
      id: `comment_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      comment,
      author,
      createdAt: new Date().toISOString(),
    };
    
    feedback.comments = feedback.comments || [];
    feedback.comments.push(commentData);
    feedbackStore.set(feedbackId, feedback);
    
    res.json({
      message: 'Comment added successfully',
      comment: commentData,
    });
  } catch (error) {
    console.error('Error adding comment:', error);
    res.status(500).json({ error: 'Failed to add comment' });
  }
});

// Get feedback analytics
router.get('/analytics/summary', (req, res) => {
  try {
    const feedbacks = Array.from(feedbackStore.values());
    
    const total = feedbacks.length;
    const byType = feedbacks.reduce((acc, f) => {
      acc[f.type] = (acc[f.type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    const byPriority = feedbacks.reduce((acc, f) => {
      acc[f.priority] = (acc[f.priority] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    const byStatus = feedbacks.reduce((acc, f) => {
      acc[f.status] = (acc[f.status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    const byCategory = feedbacks.reduce((acc, f) => {
      acc[f.category] = (acc[f.category] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    const canaryVsProduction = {
      canary: feedbacks.filter(f => f.isCanary).length,
      production: feedbacks.filter(f => !f.isCanary).length,
    };
    
    const averageRating = feedbacks
      .filter(f => f.rating)
      .reduce((sum, f) => sum + f.rating, 0) / feedbacks.filter(f => f.rating).length || 0;
    
    const topTags = feedbacks
      .flatMap(f => f.tags || [])
      .reduce((acc, tag) => {
        acc[tag] = (acc[tag] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);
    
    const topTagsArray = Object.entries(topTags)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 10)
      .map(([tag, count]) => ({ tag, count }));
    
    res.json({
      total,
      byType,
      byPriority,
      byStatus,
      byCategory,
      canaryVsProduction,
      averageRating: Math.round(averageRating * 100) / 100,
      topTags: topTagsArray,
    });
  } catch (error) {
    console.error('Error getting feedback analytics:', error);
    res.status(500).json({ error: 'Failed to get feedback analytics' });
  }
});

// Get top feedback by votes
router.get('/top/votes', (req, res) => {
  try {
    const { limit = 10 } = req.query;
    
    const feedbacks = Array.from(feedbackStore.values())
      .sort((a, b) => (b.votes || 0) - (a.votes || 0))
      .slice(0, parseInt(limit as string));
    
    res.json({
      feedbacks,
      total: feedbacks.length,
    });
  } catch (error) {
    console.error('Error getting top feedback:', error);
    res.status(500).json({ error: 'Failed to get top feedback' });
  }
});

// Get feedback by category
router.get('/category/:category', (req, res) => {
  try {
    const { category } = req.params;
    const { limit = 20 } = req.query;
    
    const feedbacks = Array.from(feedbackStore.values())
      .filter(f => f.category === category)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, parseInt(limit as string));
    
    res.json({
      category,
      feedbacks,
      total: feedbacks.length,
    });
  } catch (error) {
    console.error('Error getting feedback by category:', error);
    res.status(500).json({ error: 'Failed to get feedback by category' });
  }
});

// Search feedback
router.get('/search', (req, res) => {
  try {
    const { q, type, priority, limit = 20 } = req.query;
    
    if (!q) {
      return res.status(400).json({ error: 'Search query is required' });
    }
    
    let feedbacks = Array.from(feedbackStore.values());
    
    // Filter by type and priority if provided
    if (type) {
      feedbacks = feedbacks.filter(f => f.type === type);
    }
    
    if (priority) {
      feedbacks = feedbacks.filter(f => f.priority === priority);
    }
    
    // Search in title and description
    const searchTerm = (q as string).toLowerCase();
    feedbacks = feedbacks.filter(f => 
      f.title.toLowerCase().includes(searchTerm) ||
      f.description.toLowerCase().includes(searchTerm) ||
      (f.tags && f.tags.some((tag: string) => tag.toLowerCase().includes(searchTerm)))
    );
    
    // Sort by relevance (votes + recency)
    feedbacks.sort((a, b) => {
      const aScore = (a.votes || 0) + (new Date(a.createdAt).getTime() / 1000000);
      const bScore = (b.votes || 0) + (new Date(b.createdAt).getTime() / 1000000);
      return bScore - aScore;
    });
    
    feedbacks = feedbacks.slice(0, parseInt(limit as string));
    
    res.json({
      query: q,
      feedbacks,
      total: feedbacks.length,
    });
  } catch (error) {
    console.error('Error searching feedback:', error);
    res.status(500).json({ error: 'Failed to search feedback' });
  }
});

// Export feedback data
router.get('/export/csv', (req, res) => {
  try {
    const { type, startDate, endDate } = req.query;
    
    let feedbacks = Array.from(feedbackStore.values());
    
    // Apply filters
    if (type) {
      feedbacks = feedbacks.filter(f => f.type === type);
    }
    
    if (startDate) {
      feedbacks = feedbacks.filter(f => new Date(f.createdAt) >= new Date(startDate as string));
    }
    
    if (endDate) {
      feedbacks = feedbacks.filter(f => new Date(f.createdAt) <= new Date(endDate as string));
    }
    
    // Convert to CSV
    const csvHeader = 'ID,Type,Category,Priority,Title,Description,Rating,Votes,Status,Created At,Is Canary,Tags\n';
    const csvRows = feedbacks.map(f => [
      f.feedbackId,
      f.type,
      f.category,
      f.priority,
      `"${f.title.replace(/"/g, '""')}"`,
      `"${f.description.replace(/"/g, '""')}"`,
      f.rating || '',
      f.votes || 0,
      f.status,
      f.createdAt,
      f.isCanary ? 'Yes' : 'No',
      (f.tags || []).join(';'),
    ].join(',')).join('\n');
    
    const csv = csvHeader + csvRows;
    
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=feedback_export.csv');
    res.send(csv);
  } catch (error) {
    console.error('Error exporting feedback:', error);
    res.status(500).json({ error: 'Failed to export feedback' });
  }
});

export default router;
