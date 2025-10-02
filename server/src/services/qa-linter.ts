import { Question, QuestionStatus } from '@prisma/client';
import { prisma } from '../prisma.js';

export interface QAIssue {
  type: 'duplicate' | 'bad_link' | 'locale_mismatch' | 'difficulty_imbalance' | 'missing_content' | 'invalid_payload';
  severity: 'error' | 'warning' | 'info';
  message: string;
  field?: string;
  suggestion?: string;
}

export interface QAResult {
  questionId: string;
  issues: QAIssue[];
  score: number; // 0-100, higher is better
  passed: boolean;
}

export interface PackQAResult {
  packId: string;
  packName: string;
  totalQuestions: number;
  passedQuestions: number;
  failedQuestions: number;
  averageScore: number;
  issues: QAIssue[];
  difficultyBalance: {
    easy: number;
    medium: number;
    hard: number;
  };
  recommendations: string[];
}

export class QALinter {
  /**
   * Analyze a single question for QA issues
   */
  async analyzeQuestion(question: Question): Promise<QAResult> {
    const issues: QAIssue[] = [];
    
    // Check for duplicates
    const duplicateIssues = await this.checkDuplicates(question);
    issues.push(...duplicateIssues);
    
    // Check for bad links
    const linkIssues = this.checkBadLinks(question);
    issues.push(...linkIssues);
    
    // Check for locale mismatch
    const localeIssues = this.checkLocaleMismatch(question);
    issues.push(...localeIssues);
    
    // Check for missing content
    const contentIssues = this.checkMissingContent(question);
    issues.push(...contentIssues);
    
    // Check for invalid payload
    const payloadIssues = this.checkInvalidPayload(question);
    issues.push(...payloadIssues);
    
    // Calculate score
    const score = this.calculateScore(issues);
    const passed = score >= 70 && !issues.some(issue => issue.severity === 'error');
    
    return {
      questionId: question.id,
      issues,
      score,
      passed
    };
  }
  
  /**
   * Analyze a pack of questions
   */
  async analyzePack(packId: string): Promise<PackQAResult> {
    const questions = await prisma.question.findMany({
      where: { packId }
    });
    
    if (questions.length === 0) {
      throw new Error(`Pack ${packId} not found`);
    }
    
    const packName = questions[0].packName || 'Unknown Pack';
    const results = await Promise.all(
      questions.map(q => this.analyzeQuestion(q))
    );
    
    const passedQuestions = results.filter(r => r.passed).length;
    const failedQuestions = results.length - passedQuestions;
    const averageScore = results.reduce((sum, r) => sum + r.score, 0) / results.length;
    
    // Collect all issues
    const allIssues = results.flatMap(r => r.issues);
    
    // Analyze difficulty balance
    const difficultyBalance = this.analyzeDifficultyBalance(questions);
    
    // Generate recommendations
    const recommendations = this.generateRecommendations(results, difficultyBalance);
    
    return {
      packId,
      packName,
      totalQuestions: questions.length,
      passedQuestions,
      failedQuestions,
      averageScore,
      issues: allIssues,
      difficultyBalance,
      recommendations
    };
  }
  
  /**
   * Check for duplicate questions
   */
  private async checkDuplicates(question: Question): Promise<QAIssue[]> {
    const issues: QAIssue[] = [];
    
    // Check for exact duplicates based on payload content
    const payloadHash = this.hashPayload(question.payload);
    const duplicates = await prisma.question.findMany({
      where: {
        id: { not: question.id },
        type: question.type,
        locale: question.locale,
        // We'll need to add a payloadHash field for efficient duplicate detection
      }
    });
    
    // For now, do a simple text-based duplicate check
    const questionText = this.extractQuestionText(question);
    const similarQuestions = await prisma.question.findMany({
      where: {
        id: { not: question.id },
        type: question.type,
        locale: question.locale,
      }
    });
    
    for (const similar of similarQuestions) {
      const similarText = this.extractQuestionText(similar);
      const similarity = this.calculateSimilarity(questionText, similarText);
      
      if (similarity > 0.8) {
        issues.push({
          type: 'duplicate',
          severity: 'warning',
          message: `Potential duplicate question found (${Math.round(similarity * 100)}% similarity)`,
          suggestion: 'Review and merge or differentiate the questions'
        });
      }
    }
    
    return issues;
  }
  
  /**
   * Check for bad links in question content
   */
  private checkBadLinks(question: Question): QAIssue[] {
    const issues: QAIssue[] = [];
    const payload = question.payload as any;
    
    // Check for URLs in various fields
    const textFields = [
      payload.prompt,
      payload.statement,
      payload.explanation,
      payload.answer,
      ...(payload.options || [])
    ].filter(Boolean);
    
    for (const text of textFields) {
      const urls = this.extractUrls(text);
      for (const url of urls) {
        if (!this.isValidUrl(url)) {
          issues.push({
            type: 'bad_link',
            severity: 'error',
            message: `Invalid URL found: ${url}`,
            field: 'payload',
            suggestion: 'Fix or remove the invalid URL'
          });
        }
      }
    }
    
    return issues;
  }
  
  /**
   * Check for locale mismatch between question content and locale field
   */
  private checkLocaleMismatch(question: Question): QAIssue[] {
    const issues: QAIssue[] = [];
    const payload = question.payload as any;
    
    // Simple language detection based on common words
    const textFields = [
      payload.prompt,
      payload.statement,
      payload.explanation,
      payload.answer,
      ...(payload.options || [])
    ].filter(Boolean).join(' ');
    
    const detectedLocale = this.detectLanguage(textFields);
    
    if (detectedLocale && detectedLocale !== question.locale.toLowerCase()) {
      issues.push({
        type: 'locale_mismatch',
        severity: 'warning',
        message: `Content appears to be in ${detectedLocale} but locale is set to ${question.locale}`,
        suggestion: 'Verify the locale setting matches the content language'
      });
    }
    
    return issues;
  }
  
  /**
   * Check for missing required content
   */
  private checkMissingContent(question: Question): QAIssue[] {
    const issues: QAIssue[] = [];
    const payload = question.payload as any;
    
    // Check required fields based on question type
    switch (question.type) {
      case 'BLITZ':
        if (!payload.prompt) {
          issues.push({
            type: 'missing_content',
            severity: 'error',
            message: 'Missing required field: prompt',
            field: 'payload.prompt'
          });
        }
        if (!payload.options || payload.options.length < 2) {
          issues.push({
            type: 'missing_content',
            severity: 'error',
            message: 'Missing or insufficient options (minimum 2 required)',
            field: 'payload.options'
          });
        }
        break;
        
      case 'FACT_MYTH':
        if (!payload.statement) {
          issues.push({
            type: 'missing_content',
            severity: 'error',
            message: 'Missing required field: statement',
            field: 'payload.statement'
          });
        }
        if (typeof payload.isFact !== 'boolean') {
          issues.push({
            type: 'missing_content',
            severity: 'error',
            message: 'Missing required field: isFact (boolean)',
            field: 'payload.isFact'
          });
        }
        break;
        
      case 'TIMELINE':
        if (!payload.items || payload.items.length < 2) {
          issues.push({
            type: 'missing_content',
            severity: 'error',
            message: 'Missing or insufficient timeline items (minimum 2 required)',
            field: 'payload.items'
          });
        }
        break;
        
      case 'ODD_ONE_OUT':
        if (!payload.items || payload.items.length < 3) {
          issues.push({
            type: 'missing_content',
            severity: 'error',
            message: 'Missing or insufficient items (minimum 3 required)',
            field: 'payload.items'
          });
        }
        break;
        
      case 'COMMON_LINK':
        if (!payload.items || payload.items.length < 2) {
          issues.push({
            type: 'missing_content',
            severity: 'error',
            message: 'Missing or insufficient items (minimum 2 required)',
            field: 'payload.items'
          });
        }
        if (!payload.answer) {
          issues.push({
            type: 'missing_content',
            severity: 'error',
            message: 'Missing required field: answer',
            field: 'payload.answer'
          });
        }
        break;
        
      case 'GEOMAP':
        if (!payload.answer || !payload.answer.lat || !payload.answer.lng) {
          issues.push({
            type: 'missing_content',
            severity: 'error',
            message: 'Missing or invalid geographic coordinates',
            field: 'payload.answer'
          });
        }
        break;
    }
    
    return issues;
  }
  
  /**
   * Check for invalid payload structure
   */
  private checkInvalidPayload(question: Question): QAIssue[] {
    const issues: QAIssue[] = [];
    const payload = question.payload as any;
    
    // Check if payload is an object
    if (typeof payload !== 'object' || payload === null) {
      issues.push({
        type: 'invalid_payload',
        severity: 'error',
        message: 'Payload must be a valid object',
        field: 'payload'
      });
      return issues;
    }
    
    // Check for required fields based on type
    const requiredFields = this.getRequiredFields(question.type);
    for (const field of requiredFields) {
      if (!(field in payload)) {
        issues.push({
          type: 'invalid_payload',
          severity: 'error',
          message: `Missing required field: ${field}`,
          field: `payload.${field}`
        });
      }
    }
    
    return issues;
  }
  
  /**
   * Analyze difficulty balance in a pack
   */
  private analyzeDifficultyBalance(questions: Question[]): { easy: number; medium: number; hard: number } {
    const total = questions.length;
    const easy = questions.filter(q => q.difficulty <= 3).length;
    const medium = questions.filter(q => q.difficulty > 3 && q.difficulty <= 7).length;
    const hard = questions.filter(q => q.difficulty > 7).length;
    
    return {
      easy: Math.round((easy / total) * 100),
      medium: Math.round((medium / total) * 100),
      hard: Math.round((hard / total) * 100)
    };
  }
  
  /**
   * Generate recommendations based on analysis
   */
  private generateRecommendations(results: QAResult[], difficultyBalance: any): string[] {
    const recommendations: string[] = [];
    
    // Check difficulty balance
    if (difficultyBalance.easy < 20) {
      recommendations.push('Add more easy questions (difficulty 1-3) to improve balance');
    }
    if (difficultyBalance.hard > 50) {
      recommendations.push('Consider reducing the number of hard questions (difficulty 8-10)');
    }
    
    // Check error rate
    const errorRate = results.filter(r => !r.passed).length / results.length;
    if (errorRate > 0.3) {
      recommendations.push('High error rate detected. Review and fix failing questions');
    }
    
    // Check average score
    const avgScore = results.reduce((sum, r) => sum + r.score, 0) / results.length;
    if (avgScore < 80) {
      recommendations.push('Low average quality score. Improve question content and structure');
    }
    
    return recommendations;
  }
  
  /**
   * Calculate quality score based on issues
   */
  private calculateScore(issues: QAIssue[]): number {
    let score = 100;
    
    for (const issue of issues) {
      switch (issue.severity) {
        case 'error':
          score -= 20;
          break;
        case 'warning':
          score -= 10;
          break;
        case 'info':
          score -= 5;
          break;
      }
    }
    
    return Math.max(0, score);
  }
  
  /**
   * Extract question text for comparison
   */
  private extractQuestionText(question: Question): string {
    const payload = question.payload as any;
    const textFields = [
      payload.prompt,
      payload.statement,
      payload.answer,
      ...(payload.options || [])
    ].filter(Boolean);
    
    return textFields.join(' ').toLowerCase();
  }
  
  /**
   * Calculate text similarity using simple algorithm
   */
  private calculateSimilarity(text1: string, text2: string): number {
    const words1 = new Set(text1.split(/\s+/));
    const words2 = new Set(text2.split(/\s+/));
    
    const intersection = new Set([...words1].filter(x => words2.has(x)));
    const union = new Set([...words1, ...words2]);
    
    return intersection.size / union.size;
  }
  
  /**
   * Extract URLs from text
   */
  private extractUrls(text: string): string[] {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    return text.match(urlRegex) || [];
  }
  
  /**
   * Validate URL format
   */
  private isValidUrl(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }
  
  /**
   * Simple language detection
   */
  private detectLanguage(text: string): string | null {
    const russianWords = ['и', 'в', 'на', 'с', 'по', 'для', 'от', 'до', 'из', 'к', 'у', 'о', 'об', 'за', 'при'];
    const englishWords = ['the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'up', 'about'];
    
    const words = text.toLowerCase().split(/\s+/);
    const russianCount = words.filter(word => russianWords.includes(word)).length;
    const englishCount = words.filter(word => englishWords.includes(word)).length;
    
    if (russianCount > englishCount) return 'ru';
    if (englishCount > russianCount) return 'en';
    return null;
  }
  
  /**
   * Get required fields for question type
   */
  private getRequiredFields(type: string): string[] {
    switch (type) {
      case 'BLITZ':
        return ['prompt', 'options', 'answerIndex'];
      case 'FACT_MYTH':
        return ['statement', 'isFact'];
      case 'TIMELINE':
        return ['items'];
      case 'ODD_ONE_OUT':
        return ['items', 'oddIndex'];
      case 'COMMON_LINK':
        return ['items', 'answer'];
      case 'GEOMAP':
        return ['answer'];
      case 'FINAL':
        return ['prompt'];
      case 'MELODY':
        return ['clipId', 'answer'];
      case 'SCENE':
        return ['stillId', 'answer'];
      default:
        return [];
    }
  }
  
  /**
   * Hash payload for duplicate detection
   */
  private hashPayload(payload: any): string {
    return JSON.stringify(payload, Object.keys(payload).sort());
  }
}
