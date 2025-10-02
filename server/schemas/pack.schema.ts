import { z } from 'zod';

/**
 * Pack Schema - Root validation schema for question packs
 * Defines the structure for complete question packs with metadata and questions
 */
export const PackSchema = z.object({
  id: z.string().uuid().describe('Unique identifier for the pack'),
  name: z.string().min(1).max(200).describe('Display name of the pack'),
  description: z.string().max(1000).optional().describe('Optional description of the pack'),
  locale: z.enum(['ru', 'en']).describe('Primary locale of the pack'),
  version: z.string().regex(/^\d+\.\d+\.\d+$/).describe('Semantic version of the pack (e.g., "1.0.0")'),
  
  // Metadata
  author: z.string().min(1).max(100).optional().describe('Author of the pack'),
  category: z.string().min(1).max(50).optional().describe('Category of the pack'),
  tags: z.array(z.string().max(50)).max(20).optional().default([]).describe('Tags for categorization'),
  difficulty: z.number().int().min(1).max(3).optional().describe('Overall difficulty level (1=easy, 2=medium, 3=hard)'),
  
  // Content structure
  questions: z.array(z.lazy(() => QuestionSchema)).min(1).max(100).describe('Array of questions in the pack'),
  
  // Configuration
  config: z.object({
    rounds: z.array(z.object({
      type: z.enum(['BLITZ', 'FACT_MYTH', 'TIMELINE', 'ODD_ONE_OUT', 'COMMON_LINK', 'GEOMAP', 'FINAL', 'MELODY', 'SCENE']),
      count: z.number().int().min(1).max(20).describe('Number of questions of this type'),
      order: z.number().int().min(0).optional().describe('Order of this round type')
    })).min(1).describe('Round configuration'),
    
    scoring: z.object({
      baseScore: z.number().int().min(1).max(100).default(10).describe('Base score per question'),
      timeBonus: z.boolean().default(true).describe('Whether to give time-based bonuses'),
      difficultyMultiplier: z.boolean().default(true).describe('Whether to apply difficulty multipliers')
    }).optional().describe('Scoring configuration'),
    
    timing: z.object({
      blitzDuration: z.number().int().min(5000).max(60000).default(15000).describe('Blitz round duration in ms'),
      factMythDuration: z.number().int().min(10000).max(120000).default(30000).describe('Fact/Myth round duration in ms'),
      timelineDuration: z.number().int().min(30000).max(300000).default(120000).describe('Timeline round duration in ms'),
      oddOneOutDuration: z.number().int().min(15000).max(120000).default(45000).describe('Odd One Out round duration in ms'),
      commonLinkDuration: z.number().int().min(20000).max(180000).default(60000).describe('Common Link round duration in ms'),
      geomapDuration: z.number().int().min(30000).max(300000).default(120000).describe('GeoMap round duration in ms'),
      finalDuration: z.number().int().min(60000).max(600000).default(300000).describe('Final round duration in ms'),
      melodyDuration: z.number().int().min(20000).max(120000).default(60000).describe('Melody round duration in ms'),
      sceneDuration: z.number().int().min(20000).max(120000).default(60000).describe('Scene round duration in ms')
    }).optional().describe('Timing configuration for each round type')
  }).describe('Pack configuration'),
  
  // Media requirements
  media: z.object({
    required: z.array(z.string()).optional().describe('Required media IDs (clipId, stillId)'),
    optional: z.array(z.string()).optional().describe('Optional media IDs'),
    placeholders: z.array(z.string()).optional().describe('Placeholder media IDs that need replacement')
  }).optional().describe('Media requirements and dependencies'),
  
  // Validation and quality
  validation: z.object({
    lastValidated: z.date().optional().describe('Last validation timestamp'),
    isValid: z.boolean().optional().describe('Current validation status'),
    errors: z.array(z.string()).optional().describe('Validation errors if any'),
    warnings: z.array(z.string()).optional().describe('Validation warnings if any')
  }).optional().describe('Pack validation status'),
  
  // Timestamps
  createdAt: z.date().optional().describe('Creation timestamp'),
  updatedAt: z.date().optional().describe('Last update timestamp'),
  publishedAt: z.date().optional().describe('Publication timestamp')
});

/**
 * Pack Summary Schema - Lightweight version for listings
 */
export const PackSummarySchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
  locale: z.enum(['ru', 'en']),
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  author: z.string().min(1).max(100).optional(),
  category: z.string().min(1).max(50).optional(),
  tags: z.array(z.string().max(50)).max(20).optional().default([]),
  difficulty: z.number().int().min(1).max(3).optional(),
  questionCount: z.number().int().min(1).max(100),
  isValid: z.boolean().optional(),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
  publishedAt: z.date().optional()
});

/**
 * Pack Import Schema - For importing packs from external sources
 */
export const PackImportSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
  locale: z.enum(['ru', 'en']),
  version: z.string().regex(/^\d+\.\d+\.\d+$/).optional().default('1.0.0'),
  author: z.string().min(1).max(100).optional(),
  category: z.string().min(1).max(50).optional(),
  tags: z.array(z.string().max(50)).max(20).optional().default([]),
  difficulty: z.number().int().min(1).max(3).optional(),
  questions: z.array(z.any()).min(1).max(100), // Will be validated against QuestionSchema
  config: z.any().optional(), // Will be validated against PackSchema.config
  source: z.string().max(200).optional().describe('Source of the import (file, API, etc.)')
});

/**
 * Pack Validation Result Schema
 */
export const PackValidationResultSchema = z.object({
  isValid: z.boolean().describe('Whether the pack is valid'),
  errors: z.array(z.object({
    path: z.string().describe('Path to the invalid field'),
    message: z.string().describe('Error message'),
    code: z.string().optional().describe('Error code')
  })).describe('Validation errors'),
  warnings: z.array(z.object({
    path: z.string().describe('Path to the field with warning'),
    message: z.string().describe('Warning message'),
    code: z.string().optional().describe('Warning code')
  })).describe('Validation warnings'),
  stats: z.object({
    totalQuestions: z.number().int().min(0),
    questionsByType: z.record(z.string(), z.number().int().min(0)),
    estimatedDuration: z.number().int().min(0).describe('Estimated total duration in milliseconds'),
    mediaRequirements: z.object({
      total: z.number().int().min(0),
      required: z.number().int().min(0),
      optional: z.number().int().min(0),
      placeholders: z.number().int().min(0)
    })
  }).describe('Pack statistics')
});

// Import the QuestionSchema (will be defined in question.schema.ts)
import { QuestionSchema } from './question.schema.js';

// Type exports
export type Pack = z.infer<typeof PackSchema>;
export type PackSummary = z.infer<typeof PackSummarySchema>;
export type PackImport = z.infer<typeof PackImportSchema>;
export type PackValidationResult = z.infer<typeof PackValidationResultSchema>;

// Validation functions
export const validatePack = (data: unknown) => PackSchema.safeParse(data);
export const validatePackSummary = (data: unknown) => PackSummarySchema.safeParse(data);
export const validatePackImport = (data: unknown) => PackImportSchema.safeParse(data);

/**
 * Helper function to create a pack summary from a full pack
 */
export function createPackSummary(pack: Pack): PackSummary {
  return {
    id: pack.id,
    name: pack.name,
    description: pack.description,
    locale: pack.locale,
    version: pack.version,
    author: pack.author,
    category: pack.category,
    tags: pack.tags,
    difficulty: pack.difficulty,
    questionCount: pack.questions.length,
    isValid: pack.validation?.isValid,
    createdAt: pack.createdAt,
    updatedAt: pack.updatedAt,
    publishedAt: pack.publishedAt
  };
}

/**
 * Helper function to validate pack configuration
 */
export function validatePackConfig(config: unknown) {
  return PackSchema.shape.config.safeParse(config);
}

/**
 * Helper function to check if pack has required media
 */
export function hasRequiredMedia(pack: Pack): boolean {
  if (!pack.media?.required || pack.media.required.length === 0) {
    return true;
  }
  
  // Check if all required media IDs are present in questions
  const mediaIds = new Set<string>();
  pack.questions.forEach(question => {
    if (question.payload && typeof question.payload === 'object') {
      const payload = question.payload as any;
      if (payload.clipId) mediaIds.add(payload.clipId);
      if (payload.stillId) mediaIds.add(payload.stillId);
    }
  });
  
  return pack.media.required.every(id => mediaIds.has(id));
}
