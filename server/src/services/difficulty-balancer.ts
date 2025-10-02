import { Question, RoundType, Locale } from '@prisma/client';
import { prisma } from '../prisma.js';

export interface DifficultyDistribution {
  easy: number;      // 1-3
  medium: number;    // 4-7
  hard: number;      // 8-10
}

export interface PackBalance {
  packId: string;
  packName: string;
  currentDistribution: DifficultyDistribution;
  targetDistribution: DifficultyDistribution;
  isBalanced: boolean;
  recommendations: string[];
  questionsToAdjust: Array<{
    questionId: string;
    currentDifficulty: number;
    suggestedDifficulty: number;
    reason: string;
  }>;
}

export interface BalanceStrategy {
  name: string;
  description: string;
  targetDistribution: DifficultyDistribution;
  priority: 'easy' | 'medium' | 'hard' | 'balanced';
}

export class DifficultyBalancer {
  private static readonly DEFAULT_TARGET: DifficultyDistribution = {
    easy: 30,    // 30% easy questions
    medium: 50,  // 50% medium questions
    hard: 20     // 20% hard questions
  };
  
  private static readonly STRATEGIES: BalanceStrategy[] = [
    {
      name: 'balanced',
      description: 'Balanced distribution for general use',
      targetDistribution: { easy: 30, medium: 50, hard: 20 },
      priority: 'balanced'
    },
    {
      name: 'beginner',
      description: 'More easy questions for beginners',
      targetDistribution: { easy: 50, medium: 40, hard: 10 },
      priority: 'easy'
    },
    {
      name: 'advanced',
      description: 'More hard questions for advanced players',
      targetDistribution: { easy: 10, medium: 40, hard: 50 },
      priority: 'hard'
    },
    {
      name: 'tournament',
      description: 'Tournament-style with medium-heavy distribution',
      targetDistribution: { easy: 20, medium: 60, hard: 20 },
      priority: 'medium'
    }
  ];
  
  /**
   * Analyze difficulty balance for a pack
   */
  async analyzePackBalance(packId: string, strategy: string = 'balanced'): Promise<PackBalance> {
    const questions = await prisma.question.findMany({
      where: { packId }
    });
    
    if (questions.length === 0) {
      throw new Error(`Pack ${packId} not found`);
    }
    
    const packName = questions[0].packName || 'Unknown Pack';
    const currentDistribution = this.calculateDistribution(questions);
    const targetDistribution = this.getTargetDistribution(strategy);
    const isBalanced = this.isDistributionBalanced(currentDistribution, targetDistribution);
    
    const recommendations = this.generateRecommendations(currentDistribution, targetDistribution);
    const questionsToAdjust = this.identifyQuestionsToAdjust(questions, targetDistribution);
    
    return {
      packId,
      packName,
      currentDistribution,
      targetDistribution,
      isBalanced,
      recommendations,
      questionsToAdjust
    };
  }
  
  /**
   * Auto-balance a pack by adjusting question difficulties
   */
  async autoBalancePack(
    packId: string, 
    strategy: string = 'balanced',
    dryRun: boolean = true
  ): Promise<{
    success: boolean;
    changes: Array<{
      questionId: string;
      oldDifficulty: number;
      newDifficulty: number;
      reason: string;
    }>;
    newDistribution: DifficultyDistribution;
    message: string;
  }> {
    try {
      const balance = await this.analyzePackBalance(packId, strategy);
      
      if (balance.isBalanced) {
        return {
          success: true,
          changes: [],
          newDistribution: balance.currentDistribution,
          message: 'Pack is already balanced'
        };
      }
      
      const changes: Array<{
        questionId: string;
        oldDifficulty: number;
        newDifficulty: number;
        reason: string;
      }> = [];
      
      if (!dryRun) {
        // Apply changes to database
        for (const adjustment of balance.questionsToAdjust) {
          await prisma.question.update({
            where: { id: adjustment.questionId },
            data: { difficulty: adjustment.suggestedDifficulty }
          });
          
          changes.push({
            questionId: adjustment.questionId,
            oldDifficulty: adjustment.currentDifficulty,
            newDifficulty: adjustment.suggestedDifficulty,
            reason: adjustment.reason
          });
        }
      } else {
        // Dry run - just prepare changes
        for (const adjustment of balance.questionsToAdjust) {
          changes.push({
            questionId: adjustment.questionId,
            oldDifficulty: adjustment.currentDifficulty,
            newDifficulty: adjustment.suggestedDifficulty,
            reason: adjustment.reason
          });
        }
      }
      
      // Calculate new distribution
      const questions = await prisma.question.findMany({
        where: { packId }
      });
      const newDistribution = this.calculateDistribution(questions);
      
      return {
        success: true,
        changes,
        newDistribution,
        message: dryRun 
          ? `Would make ${changes.length} adjustments to balance the pack`
          : `Successfully balanced pack with ${changes.length} adjustments`
      };
      
    } catch (error) {
      console.error('Auto-balance error:', error);
      return {
        success: false,
        changes: [],
        newDistribution: { easy: 0, medium: 0, hard: 0 },
        message: error instanceof Error ? error.message : 'Auto-balance failed'
      };
    }
  }
  
  /**
   * Get available balance strategies
   */
  getStrategies(): BalanceStrategy[] {
    return DifficultyBalancer.STRATEGIES;
  }
  
  /**
   * Analyze balance across all packs
   */
  async analyzeAllPacks(): Promise<Array<{
    packId: string;
    packName: string;
    questionCount: number;
    distribution: DifficultyDistribution;
    isBalanced: boolean;
    score: number; // 0-100, higher is better
  }>> {
    const packs = await prisma.question.groupBy({
      by: ['packId'],
      _count: { id: true },
      where: { packId: { not: null } }
    });
    
    const results = [];
    
    for (const pack of packs) {
      if (!pack.packId) continue;
      
      const questions = await prisma.question.findMany({
        where: { packId: pack.packId }
      });
      
      const distribution = this.calculateDistribution(questions);
      const isBalanced = this.isDistributionBalanced(distribution, DifficultyBalancer.DEFAULT_TARGET);
      const score = this.calculateBalanceScore(distribution, DifficultyBalancer.DEFAULT_TARGET);
      
      results.push({
        packId: pack.packId,
        packName: questions[0]?.packName || 'Unknown Pack',
        questionCount: pack._count.id,
        distribution,
        isBalanced,
        score
      });
    }
    
    return results.sort((a, b) => b.score - a.score);
  }
  
  /**
   * Suggest questions to add/remove for better balance
   */
  async suggestPackImprovements(packId: string, strategy: string = 'balanced'): Promise<{
    suggestions: Array<{
      action: 'add' | 'remove' | 'adjust';
      difficulty: number;
      count: number;
      reason: string;
    }>;
    currentDistribution: DifficultyDistribution;
    targetDistribution: DifficultyDistribution;
  }> {
    const balance = await this.analyzePackBalance(packId, strategy);
    const suggestions = [];
    
    const { easy, medium, hard } = balance.currentDistribution;
    const { easy: targetEasy, medium: targetMedium, hard: targetHard } = balance.targetDistribution;
    
    const totalQuestions = easy + medium + hard;
    const targetEasyCount = Math.round((targetEasy / 100) * totalQuestions);
    const targetMediumCount = Math.round((targetMedium / 100) * totalQuestions);
    const targetHardCount = Math.round((targetHard / 100) * totalQuestions);
    
    // Suggest additions
    if (easy < targetEasyCount) {
      suggestions.push({
        action: 'add',
        difficulty: 2, // Easy difficulty
        count: targetEasyCount - easy,
        reason: `Need ${targetEasyCount - easy} more easy questions`
      });
    }
    
    if (medium < targetMediumCount) {
      suggestions.push({
        action: 'add',
        difficulty: 5, // Medium difficulty
        count: targetMediumCount - medium,
        reason: `Need ${targetMediumCount - medium} more medium questions`
      });
    }
    
    if (hard < targetHardCount) {
      suggestions.push({
        action: 'add',
        difficulty: 8, // Hard difficulty
        count: targetHardCount - hard,
        reason: `Need ${targetHardCount - hard} more hard questions`
      });
    }
    
    // Suggest removals (if over target)
    if (easy > targetEasyCount) {
      suggestions.push({
        action: 'remove',
        difficulty: 1,
        count: easy - targetEasyCount,
        reason: `Remove ${easy - targetEasyCount} easy questions`
      });
    }
    
    if (medium > targetMediumCount) {
      suggestions.push({
        action: 'remove',
        difficulty: 5,
        count: medium - targetMediumCount,
        reason: `Remove ${medium - targetMediumCount} medium questions`
      });
    }
    
    if (hard > targetHardCount) {
      suggestions.push({
        action: 'remove',
        difficulty: 8,
        count: hard - targetHardCount,
        reason: `Remove ${hard - targetHardCount} hard questions`
      });
    }
    
    return {
      suggestions,
      currentDistribution: balance.currentDistribution,
      targetDistribution: balance.targetDistribution
    };
  }
  
  /**
   * Calculate difficulty distribution for questions
   */
  private calculateDistribution(questions: Question[]): DifficultyDistribution {
    const total = questions.length;
    if (total === 0) {
      return { easy: 0, medium: 0, hard: 0 };
    }
    
    const easy = questions.filter(q => q.difficulty >= 1 && q.difficulty <= 3).length;
    const medium = questions.filter(q => q.difficulty >= 4 && q.difficulty <= 7).length;
    const hard = questions.filter(q => q.difficulty >= 8 && q.difficulty <= 10).length;
    
    return {
      easy: Math.round((easy / total) * 100),
      medium: Math.round((medium / total) * 100),
      hard: Math.round((hard / total) * 100)
    };
  }
  
  /**
   * Check if distribution is balanced within tolerance
   */
  private isDistributionBalanced(
    current: DifficultyDistribution, 
    target: DifficultyDistribution,
    tolerance: number = 10
  ): boolean {
    return (
      Math.abs(current.easy - target.easy) <= tolerance &&
      Math.abs(current.medium - target.medium) <= tolerance &&
      Math.abs(current.hard - target.hard) <= tolerance
    );
  }
  
  /**
   * Calculate balance score (0-100)
   */
  private calculateBalanceScore(
    current: DifficultyDistribution,
    target: DifficultyDistribution
  ): number {
    const easyDiff = Math.abs(current.easy - target.easy);
    const mediumDiff = Math.abs(current.medium - target.medium);
    const hardDiff = Math.abs(current.hard - target.hard);
    
    const totalDiff = easyDiff + mediumDiff + hardDiff;
    const maxDiff = 200; // Maximum possible difference
    
    return Math.max(0, 100 - (totalDiff / maxDiff) * 100);
  }
  
  /**
   * Generate balance recommendations
   */
  private generateRecommendations(
    current: DifficultyDistribution,
    target: DifficultyDistribution
  ): string[] {
    const recommendations: string[] = [];
    
    if (current.easy < target.easy - 10) {
      recommendations.push(`Add more easy questions (current: ${current.easy}%, target: ${target.easy}%)`);
    }
    
    if (current.easy > target.easy + 10) {
      recommendations.push(`Reduce easy questions (current: ${current.easy}%, target: ${target.easy}%)`);
    }
    
    if (current.medium < target.medium - 10) {
      recommendations.push(`Add more medium questions (current: ${current.medium}%, target: ${target.medium}%)`);
    }
    
    if (current.medium > target.medium + 10) {
      recommendations.push(`Reduce medium questions (current: ${current.medium}%, target: ${target.medium}%)`);
    }
    
    if (current.hard < target.hard - 10) {
      recommendations.push(`Add more hard questions (current: ${current.hard}%, target: ${target.hard}%)`);
    }
    
    if (current.hard > target.hard + 10) {
      recommendations.push(`Reduce hard questions (current: ${current.hard}%, target: ${target.hard}%)`);
    }
    
    if (recommendations.length === 0) {
      recommendations.push('Pack is well balanced!');
    }
    
    return recommendations;
  }
  
  /**
   * Identify questions that need difficulty adjustment
   */
  private identifyQuestionsToAdjust(
    questions: Question[],
    target: DifficultyDistribution
  ): Array<{
    questionId: string;
    currentDifficulty: number;
    suggestedDifficulty: number;
    reason: string;
  }> {
    const adjustments = [];
    const total = questions.length;
    
    const targetEasyCount = Math.round((target.easy / 100) * total);
    const targetMediumCount = Math.round((target.medium / 100) * total);
    const targetHardCount = Math.round((target.hard / 100) * total);
    
    const easyQuestions = questions.filter(q => q.difficulty >= 1 && q.difficulty <= 3);
    const mediumQuestions = questions.filter(q => q.difficulty >= 4 && q.difficulty <= 7);
    const hardQuestions = questions.filter(q => q.difficulty >= 8 && q.difficulty <= 10);
    
    // Adjust easy questions
    if (easyQuestions.length > targetEasyCount) {
      const excess = easyQuestions.length - targetEasyCount;
      const toMoveToMedium = easyQuestions
        .sort((a, b) => b.difficulty - a.difficulty)
        .slice(0, excess);
      
      for (const question of toMoveToMedium) {
        adjustments.push({
          questionId: question.id,
          currentDifficulty: question.difficulty,
          suggestedDifficulty: 5,
          reason: 'Move to medium to balance distribution'
        });
      }
    }
    
    // Adjust medium questions
    if (mediumQuestions.length > targetMediumCount) {
      const excess = mediumQuestions.length - targetMediumCount;
      const toMoveToHard = mediumQuestions
        .sort((a, b) => b.difficulty - a.difficulty)
        .slice(0, Math.min(excess, targetHardCount - hardQuestions.length));
      
      for (const question of toMoveToHard) {
        adjustments.push({
          questionId: question.id,
          currentDifficulty: question.difficulty,
          suggestedDifficulty: 8,
          reason: 'Move to hard to balance distribution'
        });
      }
    }
    
    // Adjust hard questions
    if (hardQuestions.length > targetHardCount) {
      const excess = hardQuestions.length - targetHardCount;
      const toMoveToMedium = hardQuestions
        .sort((a, b) => a.difficulty - b.difficulty)
        .slice(0, excess);
      
      for (const question of toMoveToMedium) {
        adjustments.push({
          questionId: question.id,
          currentDifficulty: question.difficulty,
          suggestedDifficulty: 5,
          reason: 'Move to medium to balance distribution'
        });
      }
    }
    
    return adjustments;
  }
  
  /**
   * Get target distribution for strategy
   */
  private getTargetDistribution(strategy: string): DifficultyDistribution {
    const strategyConfig = DifficultyBalancer.STRATEGIES.find(s => s.name === strategy);
    return strategyConfig?.targetDistribution || DifficultyBalancer.DEFAULT_TARGET;
  }
}
