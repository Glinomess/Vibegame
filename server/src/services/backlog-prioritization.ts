import { Redis } from 'ioredis';

interface BacklogItem {
  id: string;
  title: string;
  description: string;
  type: 'ux' | 'balance' | 'bug' | 'feature';
  category: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  impact: 'low' | 'medium' | 'high' | 'critical';
  effort: 'low' | 'medium' | 'high' | 'critical';
  votes: number;
  feedbackCount: number;
  userSatisfactionImpact: number;
  businessValue: number;
  technicalDebt: number;
  createdAt: string;
  updatedAt: string;
  status: 'new' | 'prioritized' | 'in_progress' | 'completed' | 'rejected';
  tags: string[];
  dependencies: string[];
  estimatedHours: number;
  actualHours?: number;
  assignedTo?: string;
  dueDate?: string;
  completionDate?: string;
}

interface PrioritizationCriteria {
  userSatisfactionWeight: number;
  businessValueWeight: number;
  technicalDebtWeight: number;
  effortWeight: number;
  feedbackWeight: number;
  votesWeight: number;
}

class BacklogPrioritizationService {
  private redis: Redis | null;
  private backlogItems: Map<string, BacklogItem> = new Map();
  private prioritizationCriteria: PrioritizationCriteria;
  private readonly BACKLOG_KEY = 'backlog:items';
  private readonly PRIORITIZATION_KEY = 'backlog:prioritization';

  constructor(redis: Redis | null) {
    this.redis = redis;
    this.prioritizationCriteria = {
      userSatisfactionWeight: 0.25,
      businessValueWeight: 0.20,
      technicalDebtWeight: 0.15,
      effortWeight: 0.15,
      feedbackWeight: 0.15,
      votesWeight: 0.10,
    };
  }

  async initialize(): Promise<void> {
    try {
      // Load backlog items from Redis
      const storedItems = await this.redis.get(this.BACKLOG_KEY);
      if (storedItems) {
        const items = JSON.parse(storedItems);
        items.forEach((item: BacklogItem) => {
          this.backlogItems.set(item.id, item);
        });
      }

      // Load prioritization criteria
      const storedCriteria = await this.redis.get(this.PRIORITIZATION_KEY);
      if (storedCriteria) {
        this.prioritizationCriteria = { ...this.prioritizationCriteria, ...JSON.parse(storedCriteria) };
      }

      console.log('Backlog prioritization service initialized');
    } catch (error) {
      console.error('Error initializing backlog prioritization service:', error);
    }
  }

  async addBacklogItem(item: Omit<BacklogItem, 'id' | 'createdAt' | 'updatedAt' | 'status'>): Promise<string> {
    try {
      const id = `backlog_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      const backlogItem: BacklogItem = {
        ...item,
        id,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        status: 'new',
        votes: 0,
        feedbackCount: 0,
        userSatisfactionImpact: 0,
        businessValue: 0,
        technicalDebt: 0,
        tags: item.tags || [],
        dependencies: item.dependencies || [],
        estimatedHours: item.estimatedHours || 0,
      };

      this.backlogItems.set(id, backlogItem);
      await this.saveBacklogItems();

      console.log('Backlog item added:', id, item.title);
      return id;
    } catch (error) {
      console.error('Error adding backlog item:', error);
      throw error;
    }
  }

  async updateBacklogItem(id: string, updates: Partial<BacklogItem>): Promise<void> {
    try {
      const item = this.backlogItems.get(id);
      if (!item) {
        throw new Error('Backlog item not found');
      }

      const updatedItem = {
        ...item,
        ...updates,
        updatedAt: new Date().toISOString(),
      };

      this.backlogItems.set(id, updatedItem);
      await this.saveBacklogItems();

      console.log('Backlog item updated:', id);
    } catch (error) {
      console.error('Error updating backlog item:', error);
      throw error;
    }
  }

  async getBacklogItem(id: string): Promise<BacklogItem | null> {
    return this.backlogItems.get(id) || null;
  }

  async getAllBacklogItems(filters?: {
    type?: string;
    priority?: string;
    status?: string;
    category?: string;
  }): Promise<BacklogItem[]> {
    let items = Array.from(this.backlogItems.values());

    if (filters) {
      if (filters.type) {
        items = items.filter(item => item.type === filters.type);
      }
      if (filters.priority) {
        items = items.filter(item => item.priority === filters.priority);
      }
      if (filters.status) {
        items = items.filter(item => item.status === filters.status);
      }
      if (filters.category) {
        items = items.filter(item => item.category === filters.category);
      }
    }

    return items;
  }

  async calculatePriorityScore(item: BacklogItem): Promise<number> {
    // Normalize values to 0-1 scale
    const normalizeValue = (value: number, max: number) => Math.min(value / max, 1);
    
    // Impact scoring (higher is better)
    const impactScore = this.getImpactScore(item.impact);
    
    // Effort scoring (lower is better, so we invert)
    const effortScore = 1 - this.getEffortScore(item.effort);
    
    // User satisfaction impact (0-1 scale)
    const userSatisfactionScore = normalizeValue(item.userSatisfactionImpact, 5);
    
    // Business value (0-1 scale)
    const businessValueScore = normalizeValue(item.businessValue, 5);
    
    // Technical debt (0-1 scale)
    const technicalDebtScore = normalizeValue(item.technicalDebt, 5);
    
    // Feedback count (normalized)
    const feedbackScore = normalizeValue(item.feedbackCount, 100);
    
    // Votes (normalized)
    const votesScore = normalizeValue(item.votes, 50);

    // Calculate weighted priority score
    const priorityScore = 
      (impactScore * 0.3) +
      (effortScore * this.prioritizationCriteria.effortWeight) +
      (userSatisfactionScore * this.prioritizationCriteria.userSatisfactionWeight) +
      (businessValueScore * this.prioritizationCriteria.businessValueWeight) +
      (technicalDebtScore * this.prioritizationCriteria.technicalDebtWeight) +
      (feedbackScore * this.prioritizationCriteria.feedbackWeight) +
      (votesScore * this.prioritizationCriteria.votesWeight);

    return Math.round(priorityScore * 100) / 100;
  }

  private getImpactScore(impact: string): number {
    switch (impact) {
      case 'critical': return 1.0;
      case 'high': return 0.8;
      case 'medium': return 0.6;
      case 'low': return 0.4;
      default: return 0.5;
    }
  }

  private getEffortScore(effort: string): number {
    switch (effort) {
      case 'low': return 0.2;
      case 'medium': return 0.5;
      case 'high': return 0.8;
      case 'critical': return 1.0;
      default: return 0.5;
    }
  }

  async prioritizeBacklog(): Promise<BacklogItem[]> {
    try {
      const items = Array.from(this.backlogItems.values());
      
      // Calculate priority scores for all items
      const itemsWithScores = await Promise.all(
        items.map(async (item) => ({
          ...item,
          priorityScore: await this.calculatePriorityScore(item),
        }))
      );

      // Sort by priority score (highest first)
      const prioritizedItems = itemsWithScores.sort((a, b) => b.priorityScore - a.priorityScore);

      // Update status for top items
      prioritizedItems.forEach((item, index) => {
        if (index < 10) {
          item.status = 'prioritized';
        }
      });

      // Save updated items
      prioritizedItems.forEach(item => {
        this.backlogItems.set(item.id, item);
      });
      
      await this.saveBacklogItems();

      console.log('Backlog prioritized, top 10 items marked as prioritized');
      return prioritizedItems;
    } catch (error) {
      console.error('Error prioritizing backlog:', error);
      throw error;
    }
  }

  async getTopPrioritizedItems(limit: number = 10): Promise<BacklogItem[]> {
    const items = Array.from(this.backlogItems.values())
      .filter(item => item.status === 'prioritized')
      .sort((a, b) => {
        // Sort by priority score if available, otherwise by creation date
        if (a.priorityScore && b.priorityScore) {
          return b.priorityScore - a.priorityScore;
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      })
      .slice(0, limit);

    return items;
  }

  async getBacklogAnalytics(): Promise<any> {
    const items = Array.from(this.backlogItems.values());
    
    const total = items.length;
    const byType = items.reduce((acc, item) => {
      acc[item.type] = (acc[item.type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    const byPriority = items.reduce((acc, item) => {
      acc[item.priority] = (acc[item.priority] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    const byStatus = items.reduce((acc, item) => {
      acc[item.status] = (acc[item.status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    const byCategory = items.reduce((acc, item) => {
      acc[item.category] = (acc[item.category] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    const averageEffort = items.reduce((sum, item) => sum + this.getEffortScore(item.effort), 0) / total;
    const averageImpact = items.reduce((sum, item) => sum + this.getImpactScore(item.impact), 0) / total;
    
    const totalEstimatedHours = items.reduce((sum, item) => sum + item.estimatedHours, 0);
    const completedHours = items
      .filter(item => item.status === 'completed')
      .reduce((sum, item) => sum + (item.actualHours || 0), 0);
    
    const completionRate = totalEstimatedHours > 0 ? (completedHours / totalEstimatedHours) * 100 : 0;
    
    return {
      total,
      byType,
      byPriority,
      byStatus,
      byCategory,
      averageEffort: Math.round(averageEffort * 100) / 100,
      averageImpact: Math.round(averageImpact * 100) / 100,
      totalEstimatedHours,
      completedHours,
      completionRate: Math.round(completionRate * 100) / 100,
    };
  }

  async updatePrioritizationCriteria(criteria: Partial<PrioritizationCriteria>): Promise<void> {
    try {
      this.prioritizationCriteria = { ...this.prioritizationCriteria, ...criteria };
      
      await this.redis.set(this.PRIORITIZATION_KEY, JSON.stringify(this.prioritizationCriteria));
      
      console.log('Prioritization criteria updated');
    } catch (error) {
      console.error('Error updating prioritization criteria:', error);
      throw error;
    }
  }

  async getPrioritizationCriteria(): Promise<PrioritizationCriteria> {
    return { ...this.prioritizationCriteria };
  }

  async voteOnItem(itemId: string, vote: number): Promise<void> {
    try {
      const item = this.backlogItems.get(itemId);
      if (!item) {
        throw new Error('Backlog item not found');
      }

      item.votes = (item.votes || 0) + vote;
      this.backlogItems.set(itemId, item);
      await this.saveBacklogItems();

      console.log('Vote recorded for item:', itemId, 'votes:', item.votes);
    } catch (error) {
      console.error('Error voting on item:', error);
      throw error;
    }
  }

  async addFeedbackToItem(itemId: string, feedbackId: string): Promise<void> {
    try {
      const item = this.backlogItems.get(itemId);
      if (!item) {
        throw new Error('Backlog item not found');
      }

      item.feedbackCount = (item.feedbackCount || 0) + 1;
      this.backlogItems.set(itemId, item);
      await this.saveBacklogItems();

      console.log('Feedback added to item:', itemId, 'feedback count:', item.feedbackCount);
    } catch (error) {
      console.error('Error adding feedback to item:', error);
      throw error;
    }
  }

  async generateBacklogReport(): Promise<any> {
    const items = Array.from(this.backlogItems.values());
    const topItems = await this.getTopPrioritizedItems(10);
    const analytics = await this.getBacklogAnalytics();
    
    return {
      summary: {
        totalItems: items.length,
        prioritizedItems: topItems.length,
        completedItems: items.filter(item => item.status === 'completed').length,
        inProgressItems: items.filter(item => item.status === 'in_progress').length,
      },
      topPrioritizedItems: topItems.map(item => ({
        id: item.id,
        title: item.title,
        type: item.type,
        priority: item.priority,
        impact: item.impact,
        effort: item.effort,
        votes: item.votes,
        feedbackCount: item.feedbackCount,
        estimatedHours: item.estimatedHours,
        priorityScore: item.priorityScore,
      })),
      analytics,
      generatedAt: new Date().toISOString(),
    };
  }

  private async saveBacklogItems(): Promise<void> {
    try {
      const items = Array.from(this.backlogItems.values());
      await this.redis.set(this.BACKLOG_KEY, JSON.stringify(items));
    } catch (error) {
      console.error('Error saving backlog items:', error);
      throw error;
    }
  }

  async exportBacklog(format: 'json' | 'csv' = 'json'): Promise<string> {
    const items = Array.from(this.backlogItems.values());
    
    if (format === 'csv') {
      const csvHeader = 'ID,Title,Type,Category,Priority,Impact,Effort,Votes,Feedback Count,Status,Estimated Hours,Created At\n';
      const csvRows = items.map(item => [
        item.id,
        `"${item.title.replace(/"/g, '""')}"`,
        item.type,
        item.category,
        item.priority,
        item.impact,
        item.effort,
        item.votes,
        item.feedbackCount,
        item.status,
        item.estimatedHours,
        item.createdAt,
      ].join(',')).join('\n');
      
      return csvHeader + csvRows;
    }
    
    return JSON.stringify(items, null, 2);
  }
}

export default BacklogPrioritizationService;
