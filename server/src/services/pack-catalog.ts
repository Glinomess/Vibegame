import { PrismaClient, PackCatalog, PackStatus, ValidationType, ValidationStatus, Locale } from '@prisma/client';
import { QALinter } from './qa-linter';

const prisma = new PrismaClient();

export interface PackCatalogItem {
  id: string;
  packId: string;
  name: string;
  description?: string;
  version: string;
  locale: Locale;
  category: string;
  difficulty: number;
  tags: string[];
  status: PackStatus;
  metadata?: any;
  questionCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface PackValidationResult {
  packId: string;
  validationType: ValidationType;
  status: ValidationStatus;
  issues: string[];
  score?: number;
  details?: any;
  validatedAt: Date;
}

export interface PackMetrics {
  period: string;
  date: Date;
  totalPacks: number;
  validatedPacks: number;
  criticalErrors: number;
  warnings: number;
  avgValidationTime?: number;
}

export interface PackSearchFilters {
  locale?: Locale;
  category?: string;
  difficulty?: number;
  tags?: string[];
  status?: PackStatus;
  search?: string;
}

export class PackCatalogService {
  private qaLinter: QALinter;

  constructor() {
    this.qaLinter = new QALinter();
  }

  /**
   * Create a new pack in the catalog
   */
  async createPack(packData: {
    packId: string;
    name: string;
    description?: string;
    version?: string;
    locale: Locale;
    category: string;
    difficulty: number;
    tags: string[];
    metadata?: any;
  }): Promise<PackCatalogItem> {
    const pack = await prisma.packCatalog.create({
      data: {
        packId: packData.packId,
        name: packData.name,
        description: packData.description,
        version: packData.version || '1.0.0',
        locale: packData.locale,
        category: packData.category,
        difficulty: packData.difficulty,
        tags: packData.tags,
        metadata: packData.metadata,
        status: PackStatus.DRAFT
      },
      include: {
        questions: true
      }
    });

    return {
      ...pack,
      questionCount: pack.questions.length
    };
  }

  /**
   * Get packs with filtering and pagination
   */
  async getPacks(
    filters: PackSearchFilters = {},
    page: number = 1,
    limit: number = 20
  ): Promise<{ packs: PackCatalogItem[]; total: number; pages: number }> {
    const where: any = {};

    if (filters.locale) where.locale = filters.locale;
    if (filters.category) where.category = filters.category;
    if (filters.difficulty !== undefined) where.difficulty = filters.difficulty;
    if (filters.status) where.status = filters.status;
    if (filters.tags && filters.tags.length > 0) {
      where.tags = { hasSome: filters.tags };
    }
    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
        { packId: { contains: filters.search, mode: 'insensitive' } }
      ];
    }

    const [packs, total] = await Promise.all([
      prisma.packCatalog.findMany({
        where,
        include: {
          questions: true
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit
      }),
      prisma.packCatalog.count({ where })
    ]);

    const packItems: PackCatalogItem[] = packs.map(pack => ({
      ...pack,
      questionCount: pack.questions.length
    }));

    return {
      packs: packItems,
      total,
      pages: Math.ceil(total / limit)
    };
  }

  /**
   * Get pack by ID
   */
  async getPackById(packId: string): Promise<PackCatalogItem | null> {
    const pack = await prisma.packCatalog.findUnique({
      where: { packId },
      include: {
        questions: true,
        validations: {
          orderBy: { validatedAt: 'desc' }
        }
      }
    });

    if (!pack) return null;

    return {
      ...pack,
      questionCount: pack.questions.length
    };
  }

  /**
   * Update pack status
   */
  async updatePackStatus(packId: string, status: PackStatus): Promise<PackCatalogItem | null> {
    const pack = await prisma.packCatalog.update({
      where: { packId },
      data: { status },
      include: {
        questions: true
      }
    });

    return {
      ...pack,
      questionCount: pack.questions.length
    };
  }

  /**
   * Validate a pack with comprehensive checks
   */
  async validatePack(packId: string, validatorId?: string): Promise<PackValidationResult[]> {
    const pack = await this.getPackById(packId);
    if (!pack) {
      throw new Error('Pack not found');
    }

    const validationResults: PackValidationResult[] = [];
    const startTime = Date.now();

    // 1. Duplicate Check
    const duplicateResult = await this.checkDuplicates(packId);
    validationResults.push(duplicateResult);

    // 2. Asset Validation
    const assetResult = await this.validateAssets(packId);
    validationResults.push(assetResult);

    // 3. Locale Validation
    const localeResult = await this.validateLocale(packId);
    validationResults.push(localeResult);

    // 4. Structure Validation
    const structureResult = await this.validateStructure(packId);
    validationResults.push(structureResult);

    // 5. Content Validation
    const contentResult = await this.validateContent(packId);
    validationResults.push(contentResult);

    // 6. Security Check
    const securityResult = await this.checkSecurity(packId);
    validationResults.push(securityResult);

    // 7. Performance Check
    const performanceResult = await this.checkPerformance(packId);
    validationResults.push(performanceResult);

    // Save validation results to database
    for (const result of validationResults) {
      await prisma.packValidation.create({
        data: {
          packId,
          type: result.validationType,
          status: result.status,
          issues: result.issues,
          score: result.score,
          details: result.details,
          validatedBy: validatorId,
          validatedAt: result.validatedAt
        }
      });
    }

    // Update pack status based on validation results
    const hasCriticalErrors = validationResults.some(r => 
      r.status === ValidationStatus.FAILED && 
      (r.validationType === ValidationType.SECURITY_CHECK || 
       r.validationType === ValidationType.STRUCTURE_VALIDATION)
    );

    const newStatus = hasCriticalErrors ? PackStatus.REJECTED : PackStatus.APPROVED;
    await this.updatePackStatus(packId, newStatus);

    // Update metrics
    const validationTime = (Date.now() - startTime) / 1000;
    await this.updateMetrics('daily', new Date(), {
      validatedPacks: 1,
      criticalErrors: validationResults.filter(r => r.status === ValidationStatus.FAILED).length,
      warnings: validationResults.filter(r => r.status === ValidationStatus.WARNING).length,
      avgValidationTime: validationTime
    });

    return validationResults;
  }

  /**
   * Check for duplicate questions in the pack
   */
  private async checkDuplicates(packId: string): Promise<PackValidationResult> {
    const pack = await this.getPackById(packId);
    if (!pack) {
      return {
        packId,
        validationType: ValidationType.DUPLICATE_CHECK,
        status: ValidationStatus.FAILED,
        issues: ['Pack not found'],
        validatedAt: new Date()
      };
    }

    const issues: string[] = [];
    const questions = pack.questions || [];

    // Check for duplicate questions within the pack
    const questionTexts = new Set<string>();
    for (const question of questions) {
      const text = this.extractQuestionText(question);
      if (questionTexts.has(text)) {
        issues.push(`Duplicate question found: ${text.substring(0, 50)}...`);
      } else {
        questionTexts.add(text);
      }
    }

    // Check for duplicates across all packs
    const allQuestions = await prisma.question.findMany({
      where: {
        packId: { not: packId }
      }
    });

    for (const question of questions) {
      const text = this.extractQuestionText(question);
      const duplicate = allQuestions.find(q => this.extractQuestionText(q) === text);
      if (duplicate) {
        issues.push(`Question duplicates existing question in pack ${duplicate.packId}: ${text.substring(0, 50)}...`);
      }
    }

    const status = issues.length === 0 ? ValidationStatus.PASSED : 
                  issues.length <= 2 ? ValidationStatus.WARNING : ValidationStatus.FAILED;

    return {
      packId,
      validationType: ValidationType.DUPLICATE_CHECK,
      status,
      issues,
      score: issues.length === 0 ? 100 : Math.max(0, 100 - issues.length * 20),
      validatedAt: new Date()
    };
  }

  /**
   * Validate assets in the pack
   */
  private async validateAssets(packId: string): Promise<PackValidationResult> {
    const pack = await this.getPackById(packId);
    if (!pack) {
      return {
        packId,
        validationType: ValidationType.ASSET_VALIDATION,
        status: ValidationStatus.FAILED,
        issues: ['Pack not found'],
        validatedAt: new Date()
      };
    }

    const issues: string[] = [];
    const questions = pack.questions || [];

    for (const question of questions) {
      const payload = question.payload as any;
      
      // Check for broken image URLs
      if (payload.imageUrl) {
        try {
          const response = await fetch(payload.imageUrl, { method: 'HEAD' });
          if (!response.ok) {
            issues.push(`Broken image URL in question ${question.id}: ${payload.imageUrl}`);
          }
        } catch (error) {
          issues.push(`Invalid image URL in question ${question.id}: ${payload.imageUrl}`);
        }
      }

      // Check for broken audio URLs
      if (payload.audioUrl) {
        try {
          const response = await fetch(payload.audioUrl, { method: 'HEAD' });
          if (!response.ok) {
            issues.push(`Broken audio URL in question ${question.id}: ${payload.audioUrl}`);
          }
        } catch (error) {
          issues.push(`Invalid audio URL in question ${question.id}: ${payload.audioUrl}`);
        }
      }

      // Check for broken video URLs
      if (payload.videoUrl) {
        try {
          const response = await fetch(payload.videoUrl, { method: 'HEAD' });
          if (!response.ok) {
            issues.push(`Broken video URL in question ${question.id}: ${payload.videoUrl}`);
          }
        } catch (error) {
          issues.push(`Invalid video URL in question ${question.id}: ${payload.videoUrl}`);
        }
      }
    }

    const status = issues.length === 0 ? ValidationStatus.PASSED : 
                  issues.length <= 3 ? ValidationStatus.WARNING : ValidationStatus.FAILED;

    return {
      packId,
      validationType: ValidationType.ASSET_VALIDATION,
      status,
      issues,
      score: issues.length === 0 ? 100 : Math.max(0, 100 - issues.length * 15),
      validatedAt: new Date()
    };
  }

  /**
   * Validate locale consistency
   */
  private async validateLocale(packId: string): Promise<PackValidationResult> {
    const pack = await this.getPackById(packId);
    if (!pack) {
      return {
        packId,
        validationType: ValidationType.LOCALE_VALIDATION,
        status: ValidationStatus.FAILED,
        issues: ['Pack not found'],
        validatedAt: new Date()
      };
    }

    const issues: string[] = [];
    const questions = pack.questions || [];

    for (const question of questions) {
      if (question.locale !== pack.locale) {
        issues.push(`Question ${question.id} has locale ${question.locale} but pack locale is ${pack.locale}`);
      }

      // Check if content matches declared locale
      const payload = question.payload as any;
      if (payload.prompt && !this.isTextInLocale(payload.prompt, pack.locale)) {
        issues.push(`Question ${question.id} prompt doesn't match pack locale ${pack.locale}`);
      }
    }

    const status = issues.length === 0 ? ValidationStatus.PASSED : ValidationStatus.FAILED;

    return {
      packId,
      validationType: ValidationType.LOCALE_VALIDATION,
      status,
      issues,
      score: issues.length === 0 ? 100 : 0,
      validatedAt: new Date()
    };
  }

  /**
   * Validate pack structure
   */
  private async validateStructure(packId: string): Promise<PackValidationResult> {
    const pack = await this.getPackById(packId);
    if (!pack) {
      return {
        packId,
        validationType: ValidationType.STRUCTURE_VALIDATION,
        status: ValidationStatus.FAILED,
        issues: ['Pack not found'],
        validatedAt: new Date()
      };
    }

    const issues: string[] = [];
    const questions = pack.questions || [];

    // Check minimum questions
    if (questions.length < 5) {
      issues.push(`Pack has only ${questions.length} questions, minimum required is 5`);
    }

    // Check maximum questions
    if (questions.length > 100) {
      issues.push(`Pack has ${questions.length} questions, maximum allowed is 100`);
    }

    // Check question types distribution
    const typeCounts = questions.reduce((acc, q) => {
      acc[q.type] = (acc[q.type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const totalQuestions = questions.length;
    for (const [type, count] of Object.entries(typeCounts)) {
      const percentage = (count / totalQuestions) * 100;
      if (percentage > 80) {
        issues.push(`Question type ${type} represents ${percentage.toFixed(1)}% of pack, maximum allowed is 80%`);
      }
    }

    const status = issues.length === 0 ? ValidationStatus.PASSED : 
                  issues.length <= 2 ? ValidationStatus.WARNING : ValidationStatus.FAILED;

    return {
      packId,
      validationType: ValidationType.STRUCTURE_VALIDATION,
      status,
      issues,
      score: issues.length === 0 ? 100 : Math.max(0, 100 - issues.length * 25),
      validatedAt: new Date()
    };
  }

  /**
   * Validate content quality
   */
  private async validateContent(packId: string): Promise<PackValidationResult> {
    const pack = await this.getPackById(packId);
    if (!pack) {
      return {
        packId,
        validationType: ValidationType.CONTENT_VALIDATION,
        status: ValidationStatus.FAILED,
        issues: ['Pack not found'],
        validatedAt: new Date()
      };
    }

    const issues: string[] = [];
    const questions = pack.questions || [];

    for (const question of questions) {
      // Use existing QA linter
      const qaResult = await this.qaLinter.analyzeQuestion(question);
      if (!qaResult.passed) {
        issues.push(...qaResult.issues.map(issue => `Question ${question.id}: ${issue.message}`));
      }
    }

    const status = issues.length === 0 ? ValidationStatus.PASSED : 
                  issues.length <= 5 ? ValidationStatus.WARNING : ValidationStatus.FAILED;

    return {
      packId,
      validationType: ValidationType.CONTENT_VALIDATION,
      status,
      issues,
      score: issues.length === 0 ? 100 : Math.max(0, 100 - issues.length * 10),
      validatedAt: new Date()
    };
  }

  /**
   * Check for security issues
   */
  private async checkSecurity(packId: string): Promise<PackValidationResult> {
    const pack = await this.getPackById(packId);
    if (!pack) {
      return {
        packId,
        validationType: ValidationType.SECURITY_CHECK,
        status: ValidationStatus.FAILED,
        issues: ['Pack not found'],
        validatedAt: new Date()
      };
    }

    const issues: string[] = [];
    const questions = pack.questions || [];

    for (const question of questions) {
      const payload = question.payload as any;
      const text = JSON.stringify(payload).toLowerCase();

      // Check for potential XSS
      if (text.includes('<script>') || text.includes('javascript:')) {
        issues.push(`Potential XSS vulnerability in question ${question.id}`);
      }

      // Check for SQL injection patterns
      if (text.includes('union select') || text.includes('drop table')) {
        issues.push(`Potential SQL injection in question ${question.id}`);
      }

      // Check for suspicious URLs
      const urlRegex = /https?:\/\/[^\s]+/g;
      const urls = text.match(urlRegex) || [];
      for (const url of urls) {
        if (url.includes('localhost') || url.includes('127.0.0.1')) {
          issues.push(`Suspicious localhost URL in question ${question.id}: ${url}`);
        }
      }
    }

    const status = issues.length === 0 ? ValidationStatus.PASSED : ValidationStatus.FAILED;

    return {
      packId,
      validationType: ValidationType.SECURITY_CHECK,
      status,
      issues,
      score: issues.length === 0 ? 100 : 0,
      validatedAt: new Date()
    };
  }

  /**
   * Check performance characteristics
   */
  private async checkPerformance(packId: string): Promise<PackValidationResult> {
    const pack = await this.getPackById(packId);
    if (!pack) {
      return {
        packId,
        validationType: ValidationType.PERFORMANCE_CHECK,
        status: ValidationStatus.FAILED,
        issues: ['Pack not found'],
        validatedAt: new Date()
      };
    }

    const issues: string[] = [];
    const questions = pack.questions || [];

    // Check for large payloads
    for (const question of questions) {
      const payloadSize = JSON.stringify(question.payload).length;
      if (payloadSize > 10000) { // 10KB
        issues.push(`Question ${question.id} has large payload (${payloadSize} bytes)`);
      }
    }

    // Check for too many questions
    if (questions.length > 50) {
      issues.push(`Pack has ${questions.length} questions, may impact performance`);
    }

    const status = issues.length === 0 ? ValidationStatus.PASSED : 
                  issues.length <= 2 ? ValidationStatus.WARNING : ValidationStatus.FAILED;

    return {
      packId,
      validationType: ValidationType.PERFORMANCE_CHECK,
      status,
      issues,
      score: issues.length === 0 ? 100 : Math.max(0, 100 - issues.length * 20),
      validatedAt: new Date()
    };
  }

  /**
   * Get pack metrics
   */
  async getMetrics(period: string, startDate: Date, endDate: Date): Promise<PackMetrics[]> {
    return await prisma.packMetrics.findMany({
      where: {
        period,
        date: {
          gte: startDate,
          lte: endDate
        }
      },
      orderBy: { date: 'asc' }
    });
  }

  /**
   * Update pack metrics
   */
  private async updateMetrics(period: string, date: Date, updates: Partial<PackMetrics>): Promise<void> {
    const existing = await prisma.packMetrics.findUnique({
      where: {
        period_date: {
          period,
          date
        }
      }
    });

    if (existing) {
      await prisma.packMetrics.update({
        where: { id: existing.id },
        data: {
          totalPacks: existing.totalPacks + (updates.totalPacks || 0),
          validatedPacks: existing.validatedPacks + (updates.validatedPacks || 0),
          criticalErrors: existing.criticalErrors + (updates.criticalErrors || 0),
          warnings: existing.warnings + (updates.warnings || 0),
          avgValidationTime: updates.avgValidationTime || existing.avgValidationTime
        }
      });
    } else {
      await prisma.packMetrics.create({
        data: {
          period,
          date,
          totalPacks: updates.totalPacks || 0,
          validatedPacks: updates.validatedPacks || 0,
          criticalErrors: updates.criticalErrors || 0,
          warnings: updates.warnings || 0,
          avgValidationTime: updates.avgValidationTime
        }
      });
    }
  }

  /**
   * Extract question text for comparison
   */
  private extractQuestionText(question: any): string {
    const payload = question.payload;
    switch (question.type) {
      case 'BLITZ':
        return payload.prompt || '';
      case 'FACT_MYTH':
        return payload.statement || '';
      case 'TIMELINE':
        return payload.prompt || '';
      case 'ODD_ONE_OUT':
        return payload.prompt || '';
      case 'COMMON_LINK':
        return payload.prompt || '';
      case 'GEOMAP':
        return payload.prompt || '';
      default:
        return JSON.stringify(payload);
    }
  }

  /**
   * Check if text matches the specified locale
   */
  private isTextInLocale(text: string, locale: Locale): boolean {
    // Simple heuristic - in real implementation, use proper language detection
    if (locale === 'ru') {
      return /[а-яё]/i.test(text);
    } else if (locale === 'en') {
      return /[a-z]/i.test(text) && !/[а-яё]/i.test(text);
    }
    return true;
  }
}
