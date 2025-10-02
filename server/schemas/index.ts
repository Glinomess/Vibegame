/**
 * Schema Exports
 * Central export file for all validation schemas
 */

// Pack schemas
export {
  PackSchema,
  PackSummarySchema,
  PackImportSchema,
  PackValidationResultSchema,
  validatePack,
  validatePackSummary,
  validatePackImport,
  createPackSummary,
  validatePackConfig,
  hasRequiredMedia,
  type Pack,
  type PackSummary,
  type PackImport,
  type PackValidationResult
} from './pack.schema';

// Question schemas
export {
  QuestionBase,
  BlitzPayloadSchema,
  FactMythPayloadSchema,
  TimelinePayloadSchema,
  OddOneOutPayloadSchema,
  CommonLinkPayloadSchema,
  GeoMapPayloadSchema,
  FinalPayloadSchema,
  MelodyPayloadSchema,
  ScenePayloadSchema,
  QuestionPayloadSchema,
  QuestionSchema,
  QuestionImportSchema,
  QuestionValidationResultSchema,
  validateQuestion,
  validateQuestionImport,
  validateBlitzPayload,
  validateFactMythPayload,
  validateTimelinePayload,
  validateOddOneOutPayload,
  validateCommonLinkPayload,
  validateGeoMapPayload,
  validateFinalPayload,
  validateMelodyPayload,
  validateScenePayload,
  hasPlaceholderMedia,
  getMediaRequirements,
  validateQuestionPayload,
  type QuestionBase as QuestionBaseType,
  type BlitzPayload,
  type FactMythPayload,
  type TimelinePayload,
  type OddOneOutPayload,
  type CommonLinkPayload,
  type GeoMapPayload,
  type FinalPayload,
  type MelodyPayload,
  type ScenePayload,
  type QuestionPayload,
  type Question,
  type QuestionImport,
  type QuestionValidationResult
} from './question.schema';

// Examples
export {
  demonstrateValidation,
  createQuestionExample,
  handleValidationErrors,
  blitzQuestionExample,
  geoMapQuestionExample,
  oddOneOutQuestionExample,
  melodyQuestionExample,
  sceneQuestionExample,
  packExample
} from './examples';

// Re-export Zod for convenience
export { z } from 'zod';
