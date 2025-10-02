import { z } from 'zod';
import { prisma } from '../prisma.js';
import { Question, QuestionType } from '@prisma/client';

export interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
}

export interface ValidationError {
  field: string;
  message: string;
  severity: 'error' | 'warning';
  code: string;
}

export interface ValidationWarning {
  field: string;
  message: string;
  code: string;
}

export class QuestionValidationService {
  /**
   * Validate a question for approval readiness
   * Implements requirements 3.3: Validations/warnings
   */
  static async validateForApproval(question: Question): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    // 1. Check for placeholder identifiers in MELODY/SCENE questions
    const placeholderValidation = this.validatePlaceholderMedia(question);
    errors.push(...placeholderValidation.errors);
    warnings.push(...placeholderValidation.warnings);

    // 2. Validate clipDurationMs for MELODY/SCENE questions
    const durationValidation = this.validateClipDuration(question);
    errors.push(...durationValidation.errors);
    warnings.push(...durationValidation.warnings);

    // 3. Validate MediaAsset.meta license/metadata
    const licenseValidation = await this.validateMediaLicense(question);
    errors.push(...licenseValidation.errors);
    warnings.push(...licenseValidation.warnings);

    return {
      isValid: errors.filter(e => e.severity === 'error').length === 0,
      errors,
      warnings
    };
  }

  /**
   * 3.3.1: Validate placeholder identifiers for MELODY/SCENE questions
   * Do not allow approval if placeholder identifiers remain
   */
  private static validatePlaceholderMedia(question: Question): { errors: ValidationError[]; warnings: ValidationWarning[] } {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    if (question.type === 'MELODY' || question.type === 'SCENE') {
      const payload = question.payload as any;
      
      // Check for placeholder flags
      if (payload.isPlaceholder === true || payload.requiresReplacement === true) {
        errors.push({
          field: 'payload.isPlaceholder',
          message: `Cannot approve ${question.type} question with placeholder media. Please replace placeholder media before approval.`,
          severity: 'error',
          code: 'PLACEHOLDER_MEDIA_NOT_REPLACED'
        });
      }

      // Check for placeholder-like identifiers in media IDs
      const mediaId = question.type === 'MELODY' ? payload.clipId : payload.stillId;
      if (mediaId && this.isPlaceholderIdentifier(mediaId)) {
        errors.push({
          field: question.type === 'MELODY' ? 'payload.clipId' : 'payload.stillId',
          message: `Cannot approve ${question.type} question with placeholder identifier: ${mediaId}`,
          severity: 'error',
          code: 'PLACEHOLDER_IDENTIFIER_DETECTED'
        });
      }
    }

    return { errors, warnings };
  }

  /**
   * 3.3.2: Validate clipDurationMs is within acceptable limits
   * MELODY: 2-7 seconds, SCENE: 3-8 seconds
   */
  private static validateClipDuration(question: Question): { errors: ValidationError[]; warnings: ValidationWarning[] } {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    if (question.type === 'MELODY' || question.type === 'SCENE') {
      const payload = question.payload as any;
      const clipDurationMs = payload.clipDurationMs;

      if (clipDurationMs !== undefined && clipDurationMs !== null) {
        const durationSeconds = clipDurationMs / 1000;
        
        if (question.type === 'MELODY') {
          if (durationSeconds < 2 || durationSeconds > 7) {
            errors.push({
              field: 'payload.clipDurationMs',
              message: `MELODY question clip duration must be between 2-7 seconds (current: ${durationSeconds.toFixed(1)}s)`,
              severity: 'error',
              code: 'INVALID_MELODY_DURATION'
            });
          }
        } else if (question.type === 'SCENE') {
          if (durationSeconds < 3 || durationSeconds > 8) {
            errors.push({
              field: 'payload.clipDurationMs',
              message: `SCENE question clip duration must be between 3-8 seconds (current: ${durationSeconds.toFixed(1)}s)`,
              severity: 'error',
              code: 'INVALID_SCENE_DURATION'
            });
          }
        }
      } else {
        warnings.push({
          field: 'payload.clipDurationMs',
          message: `${question.type} question missing clipDurationMs. Consider adding duration for better user experience.`,
          code: 'MISSING_CLIP_DURATION'
        });
      }
    }

    return { errors, warnings };
  }

  /**
   * 3.3.3: Validate MediaAsset.meta license/metadata
   * Ensure proper license information is present
   */
  private static async validateMediaLicense(question: Question): Promise<{ errors: ValidationError[]; warnings: ValidationWarning[] }> {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    if (question.type === 'MELODY' || question.type === 'SCENE') {
      const payload = question.payload as any;
      const mediaId = question.type === 'MELODY' ? payload.clipId : payload.stillId;

      if (mediaId && !this.isPlaceholderIdentifier(mediaId)) {
        try {
          const mediaAsset = await prisma.mediaAsset.findUnique({
            where: { id: mediaId },
            select: { meta: true, type: true }
          });

          if (!mediaAsset) {
            errors.push({
              field: question.type === 'MELODY' ? 'payload.clipId' : 'payload.stillId',
              message: `Media asset not found: ${mediaId}`,
              severity: 'error',
              code: 'MEDIA_ASSET_NOT_FOUND'
            });
          } else {
            const meta = mediaAsset.meta as any;
            
            // Check for required license information
            if (!meta || !meta.license) {
              errors.push({
                field: 'mediaAsset.meta.license',
                message: `Media asset ${mediaId} missing license information in metadata`,
                severity: 'error',
                code: 'MISSING_LICENSE_INFO'
              });
            } else {
              // Validate license compliance
              const licenseValidation = this.validateLicenseCompliance(meta);
              if (!licenseValidation.compliant) {
                errors.push({
                  field: 'mediaAsset.meta.license',
                  message: `Media asset ${mediaId} has invalid license: ${licenseValidation.issues.join(', ')}`,
                  severity: 'error',
                  code: 'INVALID_LICENSE'
                });
              }

              // Check for commercial use permissions
              if (meta.commercialUse === false) {
                warnings.push({
                  field: 'mediaAsset.meta.commercialUse',
                  message: `Media asset ${mediaId} is not licensed for commercial use`,
                  code: 'NON_COMMERCIAL_LICENSE'
                });
              }

              // Check for attribution requirements
              if (meta.license && meta.license.includes('CC-BY') && !meta.attribution) {
                warnings.push({
                  field: 'mediaAsset.meta.attribution',
                  message: `Media asset ${mediaId} requires attribution but none provided`,
                  code: 'MISSING_ATTRIBUTION'
                });
              }
            }
          }
        } catch (error) {
          errors.push({
            field: 'mediaAsset.meta',
            message: `Failed to validate media asset ${mediaId}: ${error instanceof Error ? error.message : 'Unknown error'}`,
            severity: 'error',
            code: 'MEDIA_VALIDATION_ERROR'
          });
        }
      }
    }

    return { errors, warnings };
  }

  /**
   * Check if a media ID is a placeholder identifier
   */
  private static isPlaceholderIdentifier(mediaId: string): boolean {
    const placeholderPatterns = [
      /^placeholder-/i,
      /^temp-/i,
      /^draft-/i,
      /^sample-/i,
      /^example-/i,
      /^test-/i,
      /^mock-/i,
      /^fake-/i,
      /^demo-/i,
      /^tbd/i,
      /^todo/i,
      /^xxx/i,
      /^yyy/i,
      /^zzz/i
    ];

    return placeholderPatterns.some(pattern => pattern.test(mediaId));
  }

  /**
   * Validate license compliance
   */
  private static validateLicenseCompliance(meta: any): { compliant: boolean; issues: string[] } {
    const issues: string[] = [];

    if (!meta.license) {
      issues.push('No license specified');
    } else {
      const validLicenses = [
        'CC0', 'CC-BY', 'CC-BY-SA', 'CC-BY-NC', 'CC-BY-NC-SA',
        'CC-BY-ND', 'CC-BY-NC-ND', 'Public Domain', 'Fair Use',
        'All Rights Reserved', 'Unknown', 'Custom'
      ];

      if (!validLicenses.includes(meta.license)) {
        issues.push(`Invalid license type: ${meta.license}`);
      }
    }

    if (!meta.title) {
      issues.push('Missing title');
    }

    if (!meta.author) {
      issues.push('Missing author information');
    }

    if (!meta.source) {
      issues.push('Missing source information');
    }

    return {
      compliant: issues.length === 0,
      issues
    };
  }

  /**
   * Validate multiple questions for approval
   */
  static async validateQuestionsForApproval(questions: Question[]): Promise<{
    validQuestions: Question[];
    invalidQuestions: Array<{ question: Question; validation: ValidationResult }>;
    summary: {
      total: number;
      valid: number;
      invalid: number;
      errors: number;
      warnings: number;
    };
  }> {
    const validQuestions: Question[] = [];
    const invalidQuestions: Array<{ question: Question; validation: ValidationResult }> = [];

    let totalErrors = 0;
    let totalWarnings = 0;

    for (const question of questions) {
      const validation = await this.validateForApproval(question);
      
      if (validation.isValid) {
        validQuestions.push(question);
      } else {
        invalidQuestions.push({ question, validation });
        totalErrors += validation.errors.filter(e => e.severity === 'error').length;
        totalWarnings += validation.warnings.length;
      }
    }

    return {
      validQuestions,
      invalidQuestions,
      summary: {
        total: questions.length,
        valid: validQuestions.length,
        invalid: invalidQuestions.length,
        errors: totalErrors,
        warnings: totalWarnings
      }
    };
  }

  /**
   * Get validation summary for a pack
   */
  static async validatePackForApproval(packId: string): Promise<{
    packId: string;
    validation: ValidationResult;
    questionValidations: Array<{ questionId: string; validation: ValidationResult }>;
  }> {
    const questions = await prisma.question.findMany({
      where: { packId },
      include: { mediaAssets: true }
    });

    const questionValidations = await Promise.all(
      questions.map(async (question) => ({
        questionId: question.id,
        validation: await this.validateForApproval(question)
      }))
    );

    const allErrors = questionValidations.flatMap(qv => qv.validation.errors);
    const allWarnings = questionValidations.flatMap(qv => qv.validation.warnings);

    const packValidation: ValidationResult = {
      isValid: allErrors.filter(e => e.severity === 'error').length === 0,
      errors: allErrors,
      warnings: allWarnings
    };

    return {
      packId,
      validation: packValidation,
      questionValidations
    };
  }
}
