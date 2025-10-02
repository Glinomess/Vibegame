import { Question, QuestionStatus } from '@prisma/client';
import { prisma } from '../prisma.js';
import { QALinter, QAResult, PackQAResult } from './qa-linter.js';
import { QuestionValidationService, ValidationResult } from './question-validation.js';

export interface ModerationAction {
  questionId: string;
  action: 'approve' | 'reject' | 'archive' | 'request_changes';
  moderatorId: string;
  comment?: string;
  qaIssues?: string[];
}

export interface ModerationResult {
  success: boolean;
  question: Question | null;
  qaResult?: QAResult;
  validationResult?: ValidationResult;
  message: string;
}

export interface PackModerationResult {
  packId: string;
  packName: string;
  totalQuestions: number;
  approvedQuestions: number;
  rejectedQuestions: number;
  draftQuestions: number;
  archivedQuestions: number;
  qaResult: PackQAResult;
  canApprovePack: boolean;
  recommendations: string[];
}

export class ModerationService {
  private qaLinter: QALinter;
  
  constructor() {
    this.qaLinter = new QALinter();
  }
  
  /**
   * Moderate a single question
   */
  async moderateQuestion(action: ModerationAction): Promise<ModerationResult> {
    try {
      const question = await prisma.question.findUnique({
        where: { id: action.questionId }
      });
      
      if (!question) {
        return {
          success: false,
          question: null,
          message: 'Question not found'
        };
      }
      
      // Run validation before moderation (especially for approval)
      const validationResult = await QuestionValidationService.validateForApproval(question);
      
      // If trying to approve but validation fails, prevent approval
      if (action.action === 'approve' && !validationResult.isValid) {
        const errorMessages = validationResult.errors
          .filter(e => e.severity === 'error')
          .map(e => e.message);
        
        return {
          success: false,
          question,
          validationResult,
          message: `Cannot approve question due to validation errors: ${errorMessages.join(', ')}`
        };
      }
      
      // Run QA analysis before moderation
      const qaResult = await this.qaLinter.analyzeQuestion(question);
      
      // Update question status
      const updatedQuestion = await prisma.question.update({
        where: { id: action.questionId },
        data: {
          status: this.mapActionToStatus(action.action),
          moderatedBy: action.moderatorId,
          moderatedAt: new Date(),
          qaIssues: action.qaIssues || qaResult.issues.map(issue => issue.message)
        }
      });
      
      return {
        success: true,
        question: updatedQuestion,
        qaResult,
        validationResult,
        message: `Question ${action.action}d successfully`
      };
      
    } catch (error) {
      console.error('Moderation error:', error);
      return {
        success: false,
        question: null,
        message: error instanceof Error ? error.message : 'Moderation failed'
      };
    }
  }
  
  /**
   * Moderate multiple questions in a pack
   */
  async moderatePack(packId: string, moderatorId: string, action: 'approve' | 'reject' | 'archive'): Promise<PackModerationResult> {
    try {
      const questions = await prisma.question.findMany({
        where: { packId }
      });
      
      if (questions.length === 0) {
        throw new Error(`Pack ${packId} not found`);
      }
      
      const packName = questions[0].packName || 'Unknown Pack';
      
      // Run QA analysis on the entire pack
      const qaResult = await this.qaLinter.analyzePack(packId);
      
      // Update all questions in the pack
      const status = this.mapActionToStatus(action);
      await prisma.question.updateMany({
        where: { packId },
        data: {
          status,
          moderatedBy: moderatorId,
          moderatedAt: new Date(),
          qaIssues: qaResult.issues.map(issue => issue.message)
        }
      });
      
      // Get updated counts
      const updatedQuestions = await prisma.question.findMany({
        where: { packId }
      });
      
      const counts = this.calculateStatusCounts(updatedQuestions);
      
      // Generate recommendations
      const recommendations = this.generatePackRecommendations(qaResult, counts);
      
      return {
        packId,
        packName,
        totalQuestions: questions.length,
        ...counts,
        qaResult,
        canApprovePack: qaResult.averageScore >= 80 && qaResult.passedQuestions >= questions.length * 0.8,
        recommendations
      };
      
    } catch (error) {
      console.error('Pack moderation error:', error);
      throw error;
    }
  }
  
  /**
   * Get moderation dashboard data
   */
  async getModerationDashboard(): Promise<{
    totalQuestions: number;
    draftQuestions: number;
    approvedQuestions: number;
    archivedQuestions: number;
    pendingReview: number;
    recentActivity: any[];
    qualityMetrics: {
      averageScore: number;
      errorRate: number;
      duplicateRate: number;
    };
  }> {
    const [
      totalQuestions,
      draftQuestions,
      approvedQuestions,
      archivedQuestions,
      recentActivity
    ] = await Promise.all([
      prisma.question.count(),
      prisma.question.count({ where: { status: 'DRAFT' } }),
      prisma.question.count({ where: { status: 'APPROVED' } }),
      prisma.question.count({ where: { status: 'ARCHIVED' } }),
      prisma.question.findMany({
        where: { moderatedAt: { not: null } },
        orderBy: { moderatedAt: 'desc' },
        take: 10,
        select: {
          id: true,
          type: true,
          category: true,
          status: true,
          moderatedBy: true,
          moderatedAt: true,
          packName: true
        }
      })
    ]);
    
    // Calculate quality metrics
    const allQuestions = await prisma.question.findMany({
      select: { id: true, qaIssues: true }
    });
    
    const qualityMetrics = this.calculateQualityMetrics(allQuestions);
    
    return {
      totalQuestions,
      draftQuestions,
      approvedQuestions,
      archivedQuestions,
      pendingReview: draftQuestions,
      recentActivity,
      qualityMetrics
    };
  }
  
  /**
   * Get questions by status with filtering
   */
  async getQuestionsByStatus(
    status: QuestionStatus,
    filters: {
      type?: string;
      locale?: string;
      category?: string;
      packId?: string;
      limit?: number;
      offset?: number;
    } = {}
  ): Promise<{
    questions: Question[];
    total: number;
    hasMore: boolean;
  }> {
    const where: any = { status };
    
    if (filters.type) where.type = filters.type;
    if (filters.locale) where.locale = filters.locale;
    if (filters.category) where.category = { equals: filters.category, mode: 'insensitive' };
    if (filters.packId) where.packId = filters.packId;
    
    const [questions, total] = await Promise.all([
      prisma.question.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: filters.limit || 50,
        skip: filters.offset || 0
      }),
      prisma.question.count({ where })
    ]);
    
    return {
      questions,
      total,
      hasMore: (filters.offset || 0) + questions.length < total
    };
  }
  
  /**
   * Bulk moderate questions
   */
  async bulkModerate(
    questionIds: string[],
    action: 'approve' | 'reject' | 'archive',
    moderatorId: string,
    comment?: string
  ): Promise<{
    success: boolean;
    processed: number;
    failed: number;
    errors: string[];
  }> {
    const errors: string[] = [];
    let processed = 0;
    
    for (const questionId of questionIds) {
      try {
        const result = await this.moderateQuestion({
          questionId,
          action,
          moderatorId,
          comment
        });
        
        if (result.success) {
          processed++;
        } else {
          errors.push(`Question ${questionId}: ${result.message}`);
        }
      } catch (error) {
        errors.push(`Question ${questionId}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }
    
    return {
      success: errors.length === 0,
      processed,
      failed: errors.length,
      errors
    };
  }
  
  /**
   * Get validation details for a question
   */
  async getQuestionValidation(questionId: string): Promise<ValidationResult | null> {
    try {
      const question = await prisma.question.findUnique({
        where: { id: questionId }
      });
      
      if (!question) {
        return null;
      }
      
      return await QuestionValidationService.validateForApproval(question);
    } catch (error) {
      console.error('Get question validation error:', error);
      return null;
    }
  }

  /**
   * Get validation details for a pack
   */
  async getPackValidation(packId: string): Promise<{
    packId: string;
    validation: ValidationResult;
    questionValidations: Array<{ questionId: string; validation: ValidationResult }>;
  } | null> {
    try {
      return await QuestionValidationService.validatePackForApproval(packId);
    } catch (error) {
      console.error('Get pack validation error:', error);
      return null;
    }
  }

  /**
   * Get pack statistics
   */
  async getPackStatistics(packId: string): Promise<PackModerationResult | null> {
    try {
      const questions = await prisma.question.findMany({
        where: { packId }
      });
      
      if (questions.length === 0) {
        return null;
      }
      
      const packName = questions[0].packName || 'Unknown Pack';
      const qaResult = await this.qaLinter.analyzePack(packId);
      const counts = this.calculateStatusCounts(questions);
      const recommendations = this.generatePackRecommendations(qaResult, counts);
      
      return {
        packId,
        packName,
        totalQuestions: questions.length,
        ...counts,
        qaResult,
        canApprovePack: qaResult.averageScore >= 80 && qaResult.passedQuestions >= questions.length * 0.8,
        recommendations
      };
    } catch (error) {
      console.error('Get pack statistics error:', error);
      return null;
    }
  }
  
  /**
   * Map action to status
   */
  private mapActionToStatus(action: string): QuestionStatus {
    switch (action) {
      case 'approve':
        return 'APPROVED';
      case 'reject':
        return 'DRAFT';
      case 'archive':
        return 'ARCHIVED';
      case 'request_changes':
        return 'DRAFT';
      default:
        return 'DRAFT';
    }
  }
  
  /**
   * Calculate status counts
   */
  private calculateStatusCounts(questions: Question[]): {
    approvedQuestions: number;
    rejectedQuestions: number;
    draftQuestions: number;
    archivedQuestions: number;
  } {
    return {
      approvedQuestions: questions.filter(q => q.status === 'APPROVED').length,
      rejectedQuestions: questions.filter(q => q.status === 'DRAFT').length,
      draftQuestions: questions.filter(q => q.status === 'DRAFT').length,
      archivedQuestions: questions.filter(q => q.status === 'ARCHIVED').length
    };
  }
  
  /**
   * Generate pack recommendations
   */
  private generatePackRecommendations(qaResult: PackQAResult, counts: any): string[] {
    const recommendations: string[] = [];
    
    // Quality recommendations
    if (qaResult.averageScore < 80) {
      recommendations.push('Pack quality score is below 80%. Review and improve questions.');
    }
    
    if (qaResult.passedQuestions < qaResult.totalQuestions * 0.8) {
      recommendations.push('Less than 80% of questions passed QA. Fix failing questions before approval.');
    }
    
    // Difficulty balance recommendations
    if (qaResult.difficultyBalance.easy < 20) {
      recommendations.push('Add more easy questions to improve difficulty balance.');
    }
    
    if (qaResult.difficultyBalance.hard > 50) {
      recommendations.push('Consider reducing hard questions to improve balance.');
    }
    
    // Status recommendations
    if (counts.draftQuestions > 0) {
      recommendations.push(`${counts.draftQuestions} questions are still in draft status.`);
    }
    
    return recommendations;
  }
  
  /**
   * Calculate quality metrics
   */
  private calculateQualityMetrics(questions: Array<{ id: string; qaIssues: string[] }>): {
    averageScore: number;
    errorRate: number;
    duplicateRate: number;
  } {
    const totalQuestions = questions.length;
    if (totalQuestions === 0) {
      return { averageScore: 0, errorRate: 0, duplicateRate: 0 };
    }
    
    let totalScore = 0;
    let errorCount = 0;
    let duplicateCount = 0;
    
    for (const question of questions) {
      // Calculate score based on QA issues
      const issueCount = question.qaIssues.length;
      const score = Math.max(0, 100 - (issueCount * 10));
      totalScore += score;
      
      if (issueCount > 0) {
        errorCount++;
      }
      
      // Check for duplicate issues
      const hasDuplicateIssue = question.qaIssues.some(issue => 
        issue.toLowerCase().includes('duplicate')
      );
      if (hasDuplicateIssue) {
        duplicateCount++;
      }
    }
    
    return {
      averageScore: Math.round(totalScore / totalQuestions),
      errorRate: Math.round((errorCount / totalQuestions) * 100),
      duplicateRate: Math.round((duplicateCount / totalQuestions) * 100)
    };
  }
}
