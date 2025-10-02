import { z } from 'zod';

/**
 * Base Question Schema
 * Defines the common structure for all question types
 */
export const QuestionBase = z.object({
  id: z.string().uuid().describe('Unique identifier for the question'),
  type: z.enum([
    'BLITZ',
    'FACT_MYTH', 
    'TIMELINE',
    'ODD_ONE_OUT',
    'COMMON_LINK',
    'GEOMAP',
    'FINAL',
    'MELODY',
    'SCENE'
  ]).describe('Type of the question'),
  locale: z.enum(['ru', 'en']).describe('Locale of the question'),
  category: z.string().min(1).max(100).optional().describe('Category of the question'),
  difficulty: z.number().int().min(1).max(3).optional().describe('Difficulty level (1=easy, 2=medium, 3=hard)'),
  payload: z.any().describe('Type-specific payload data'),
  source: z.string().max(200).optional().describe('Source of the question'),
  tags: z.array(z.string().max(50)).max(10).optional().default([]).describe('Tags for categorization')
});

/**
 * BLITZ Question Payload Schema
 * Multiple choice questions with time pressure
 */
export const BlitzPayloadSchema = z.object({
  prompt: z.object({
    ru: z.string().min(1).max(500).optional(),
    en: z.string().min(1).max(500).optional()
  }).refine(data => data.ru || data.en, {
    message: "At least one language prompt must be provided"
  }).describe('Question prompt in multiple languages'),
  
  options: z.object({
    ru: z.array(z.string().min(1).max(200)).min(2).max(6),
    en: z.array(z.string().min(1).max(200)).min(2).max(6)
  }).describe('Answer options in multiple languages'),
  
  answerIndex: z.number().int().min(0).describe('Index of the correct answer'),
  explanation: z.object({
    ru: z.string().max(1000).optional(),
    en: z.string().max(1000).optional()
  }).optional().describe('Explanation of the correct answer'),
  
  clipId: z.string().max(100).optional().describe('Optional audio/video clip ID'),
  timeLimit: z.number().int().min(5000).max(60000).optional().default(15000).describe('Time limit in milliseconds')
}).refine(data => data.answerIndex < data.options.ru.length && data.answerIndex < data.options.en.length, {
  message: "Answer index must be within the range of available options",
  path: ["answerIndex"]
});

/**
 * FACT_MYTH Question Payload Schema
 * True/false questions about factual statements
 */
export const FactMythPayloadSchema = z.object({
  statement: z.object({
    ru: z.string().min(1).max(500).optional(),
    en: z.string().min(1).max(500).optional()
  }).refine(data => data.ru || data.en, {
    message: "At least one language statement must be provided"
  }).describe('Statement to evaluate as fact or myth'),
  
  isFact: z.boolean().describe('Whether the statement is a fact (true) or myth (false)'),
  
  explanation: z.object({
    ru: z.string().max(1000).optional(),
    en: z.string().max(1000).optional()
  }).optional().describe('Explanation of why it is fact or myth'),
  
  factLabel: z.object({
    ru: z.string().max(50).optional().default('Факт'),
    en: z.string().max(50).optional().default('Fact')
  }).optional().describe('Labels for fact/myth buttons'),
  
  mythLabel: z.object({
    ru: z.string().max(50).optional().default('Миф'),
    en: z.string().max(50).optional().default('Myth')
  }).optional().describe('Labels for fact/myth buttons'),
  
  clipId: z.string().max(100).optional().describe('Optional audio/video clip ID'),
  timeLimit: z.number().int().min(10000).max(120000).optional().default(30000).describe('Time limit in milliseconds')
});

/**
 * TIMELINE Question Payload Schema
 * Questions about chronological ordering
 */
export const TimelinePayloadSchema = z.object({
  prompt: z.object({
    ru: z.string().max(500).optional(),
    en: z.string().max(500).optional()
  }).optional().describe('Optional prompt for the timeline question'),
  
  items: z.array(z.object({
    id: z.string().max(50).optional(),
    label: z.object({
      ru: z.string().min(1).max(200),
      en: z.string().min(1).max(200)
    }).describe('Item label in multiple languages'),
    year: z.number().int().min(-3000).max(3000).describe('Year of the event'),
    description: z.object({
      ru: z.string().max(500).optional(),
      en: z.string().max(500).optional()
    }).optional().describe('Optional description of the event')
  })).min(2).max(10).describe('Timeline items to be ordered'),
  
  clipId: z.string().max(100).optional().describe('Optional audio/video clip ID'),
  timeLimit: z.number().int().min(30000).max(300000).optional().default(120000).describe('Time limit in milliseconds')
});

/**
 * ODD_ONE_OUT Question Payload Schema
 * Find the item that doesn't belong
 */
export const OddOneOutPayloadSchema = z.object({
  prompt: z.object({
    ru: z.string().max(500).optional().default('Найдите лишнее слово:'),
    en: z.string().max(500).optional().default('Find the odd one out:')
  }).optional().describe('Question prompt'),
  
  options: z.object({
    ru: z.array(z.string().min(1).max(200)).min(3).max(8),
    en: z.array(z.string().min(1).max(200)).min(3).max(8)
  }).describe('Options in multiple languages'),
  
  oddIndex: z.number().int().min(0).describe('Index of the odd one out'),
  explanation: z.object({
    ru: z.string().max(1000).optional(),
    en: z.string().max(1000).optional()
  }).optional().describe('Explanation of why the item is odd'),
  
  clipId: z.string().max(100).optional().describe('Optional audio/video clip ID'),
  timeLimit: z.number().int().min(15000).max(120000).optional().default(45000).describe('Time limit in milliseconds')
});

/**
 * COMMON_LINK Question Payload Schema
 * Find what connects the given items
 */
export const CommonLinkPayloadSchema = z.object({
  prompt: z.object({
    ru: z.string().max(500).optional().default('Найдите общую связь между элементами:'),
    en: z.string().max(500).optional().default('Find the common link between these items:')
  }).optional().describe('Question prompt'),
  
  options: z.object({
    ru: z.array(z.string().min(1).max(200)).min(2).max(8),
    en: z.array(z.string().min(1).max(200)).min(2).max(8)
  }).describe('Items to find common link between'),
  
  answer: z.object({
    ru: z.string().min(1).max(200),
    en: z.string().min(1).max(200)
  }).describe('Correct answer in multiple languages'),
  
  synonyms: z.object({
    ru: z.array(z.string().min(1).max(200)).max(10).optional(),
    en: z.array(z.string().min(1).max(200)).max(10).optional()
  }).optional().describe('Acceptable synonyms for the answer'),
  
  hint: z.object({
    ru: z.string().max(500).optional(),
    en: z.string().max(500).optional()
  }).optional().describe('Optional hint that can be revealed for penalty'),
  
  explanation: z.object({
    ru: z.string().max(1000).optional(),
    en: z.string().max(1000).optional()
  }).optional().describe('Explanation of the common link'),
  
  clipId: z.string().max(100).optional().describe('Optional audio/video clip ID'),
  timeLimit: z.number().int().min(20000).max(180000).optional().default(60000).describe('Time limit in milliseconds')
});

/**
 * GEOMAP Question Payload Schema
 * Questions about geographical locations
 */
export const GeoMapPayloadSchema = z.object({
  prompt: z.object({
    ru: z.string().max(500).optional(),
    en: z.string().max(500).optional()
  }).refine(data => data.ru || data.en, {
    message: "At least one language prompt must be provided"
  }).describe('Question prompt about the location'),
  
  answer: z.object({
    lat: z.number().min(-90).max(90).describe('Latitude of the correct location'),
    lng: z.number().min(-180).max(180).describe('Longitude of the correct location')
  }).describe('Correct geographical coordinates'),
  
  toleranceKm: z.number().min(0.1).max(10000).default(100).describe('Tolerance radius in kilometers'),
  
  explanation: z.object({
    ru: z.string().max(1000).optional(),
    en: z.string().max(1000).optional()
  }).optional().describe('Explanation about the location'),
  
  clipId: z.string().max(100).optional().describe('Optional audio/video clip ID'),
  timeLimit: z.number().int().min(30000).max(300000).optional().default(120000).describe('Time limit in milliseconds')
});

/**
 * FINAL Question Payload Schema
 * Final round questions with betting mechanics
 */
export const FinalPayloadSchema = z.object({
  prompt: z.object({
    ru: z.string().max(500).optional(),
    en: z.string().max(500).optional()
  }).refine(data => data.ru || data.en, {
    message: "At least one language prompt must be provided"
  }).describe('Question prompt for the final round'),
  
  questionType: z.enum(['blitz', 'factmyth', 'text']).describe('Type of question within the final round'),
  
  // Blitz question properties
  options: z.object({
    ru: z.array(z.string().max(200)).min(2).max(6).optional(),
    en: z.array(z.string().max(200)).min(2).max(6).optional()
  }).optional().describe('Answer options for blitz questions'),
  
  answerIndex: z.number().int().min(0).optional().describe('Index of correct answer for blitz questions'),
  
  // Fact/Myth question properties
  statement: z.object({
    ru: z.string().max(500).optional(),
    en: z.string().max(500).optional()
  }).optional().describe('Statement to evaluate as fact or myth'),
  
  isFact: z.boolean().optional().describe('Whether the statement is a fact (true) or myth (false)'),
  
  // Text question properties
  answer: z.object({
    ru: z.string().max(200).optional(),
    en: z.string().max(200).optional()
  }).optional().describe('Correct answer for text questions'),
  
  synonyms: z.object({
    ru: z.array(z.string().max(200)).max(10).optional(),
    en: z.array(z.string().max(200)).max(10).optional()
  }).optional().describe('Acceptable synonyms for text answers'),
  
  explanation: z.object({
    ru: z.string().max(1000).optional(),
    en: z.string().max(1000).optional()
  }).optional().describe('Explanation of the correct answer'),
  
  clipId: z.string().max(100).optional().describe('Optional audio/video clip ID'),
  timeLimit: z.number().int().min(60000).max(600000).optional().default(300000).describe('Time limit in milliseconds'),
  
  // Betting configuration
  betting: z.object({
    minPercentage: z.number().min(0.01).max(0.5).default(0.1).describe('Minimum bet percentage of current score'),
    maxPercentage: z.number().min(0.1).max(1.0).default(0.5).describe('Maximum bet percentage of current score'),
    allowZero: z.boolean().default(false).describe('Whether to allow zero bets')
  }).optional().describe('Betting configuration')
});

/**
 * MELODY Question Payload Schema
 * Questions about music/melody recognition
 * Note: clipId is required but can be a placeholder that needs replacement in admin
 */
export const MelodyPayloadSchema = z.object({
  prompt: z.object({
    ru: z.string().min(1).max(500).optional(),
    en: z.string().min(1).max(500).optional()
  }).refine(data => data.ru || data.en, {
    message: "At least one language prompt must be provided"
  }).describe('Question prompt about the melody'),
  
  clipId: z.string().min(1).max(100).describe('Audio clip ID (can be placeholder)'),
  
  answer: z.object({
    ru: z.string().min(1).max(200),
    en: z.string().min(1).max(200)
  }).describe('Correct answer in multiple languages'),
  
  synonyms: z.object({
    ru: z.array(z.string().max(200)).max(10).optional(),
    en: z.array(z.string().max(200)).max(10).optional()
  }).optional().describe('Acceptable synonyms for the answer'),
  
  explanation: z.object({
    ru: z.string().max(1000).optional(),
    en: z.string().max(1000).optional()
  }).optional().describe('Explanation about the melody'),
  
  timeLimit: z.number().int().min(20000).max(120000).optional().default(60000).describe('Time limit in milliseconds'),
  
  // Media validation flags
  isPlaceholder: z.boolean().optional().describe('Whether clipId is a placeholder that needs replacement'),
  requiresReplacement: z.boolean().optional().describe('Whether this media needs to be replaced in admin')
});

/**
 * SCENE Question Payload Schema
 * Questions about movie/TV scene recognition
 * Note: stillId is required but can be a placeholder that needs replacement in admin
 */
export const ScenePayloadSchema = z.object({
  prompt: z.object({
    ru: z.string().min(1).max(500).optional(),
    en: z.string().min(1).max(500).optional()
  }).refine(data => data.ru || data.en, {
    message: "At least one language prompt must be provided"
  }).describe('Question prompt about the scene'),
  
  stillId: z.string().min(1).max(100).describe('Image still ID (can be placeholder)'),
  
  answer: z.object({
    ru: z.string().min(1).max(200),
    en: z.string().min(1).max(200)
  }).describe('Correct answer in multiple languages'),
  
  synonyms: z.object({
    ru: z.array(z.string().max(200)).max(10).optional(),
    en: z.array(z.string().max(200)).max(10).optional()
  }).optional().describe('Acceptable synonyms for the answer'),
  
  explanation: z.object({
    ru: z.string().max(1000).optional(),
    en: z.string().max(1000).optional()
  }).optional().describe('Explanation about the scene'),
  
  timeLimit: z.number().int().min(20000).max(120000).optional().default(60000).describe('Time limit in milliseconds'),
  
  // Media validation flags
  isPlaceholder: z.boolean().optional().describe('Whether stillId is a placeholder that needs replacement'),
  requiresReplacement: z.boolean().optional().describe('Whether this media needs to be replaced in admin')
});

/**
 * Union of all payload schemas
 */
export const QuestionPayloadSchema = z.union([
  BlitzPayloadSchema,
  FactMythPayloadSchema,
  TimelinePayloadSchema,
  OddOneOutPayloadSchema,
  CommonLinkPayloadSchema,
  GeoMapPayloadSchema,
  FinalPayloadSchema,
  MelodyPayloadSchema,
  ScenePayloadSchema
]);

/**
 * Complete Question Schema
 * Combines base schema with payload validation
 */
export const QuestionSchema = QuestionBase.extend({
  payload: QuestionPayloadSchema
});

/**
 * Question Import Schema
 * For importing questions from external sources
 */
export const QuestionImportSchema = z.object({
  type: z.string().refine((val) => 
    ['BLITZ', 'FACT_MYTH', 'TIMELINE', 'ODD_ONE_OUT', 'COMMON_LINK', 'GEOMAP', 'FINAL', 'MELODY', 'SCENE'].includes(val),
    { message: "Invalid question type" }
  ),
  locale: z.string().refine((val) => ['ru', 'en'].includes(val), {
    message: "Invalid locale"
  }),
  category: z.string().min(1).max(100).optional(),
  difficulty: z.union([z.string(), z.number()]).transform((val) => {
    const num = typeof val === 'string' ? parseInt(val) : val;
    return isNaN(num) ? 1 : Math.max(1, Math.min(3, num));
  }).optional().default(1),
  payload: z.union([z.string(), z.record(z.any())]).transform((val) => {
    if (typeof val === 'string') {
      try {
        return JSON.parse(val);
      } catch {
        return {};
      }
    }
    return val;
  }),
  source: z.string().max(200).optional(),
  tags: z.union([z.string(), z.array(z.string())]).transform((val) => {
    if (typeof val === 'string') {
      return val.split(';').filter(tag => tag.trim()).map(tag => tag.trim());
    }
    return val || [];
  }).optional().default([])
});

/**
 * Question Validation Result Schema
 */
export const QuestionValidationResultSchema = z.object({
  isValid: z.boolean().describe('Whether the question is valid'),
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
  mediaRequirements: z.object({
    clipId: z.string().optional().describe('Required audio/video clip ID'),
    stillId: z.string().optional().describe('Required image still ID'),
    isPlaceholder: z.boolean().optional().describe('Whether media IDs are placeholders'),
    requiresReplacement: z.boolean().optional().describe('Whether media needs replacement')
  }).optional().describe('Media requirements')
});

// Type exports
export type QuestionBase = z.infer<typeof QuestionBase>;
export type BlitzPayload = z.infer<typeof BlitzPayloadSchema>;
export type FactMythPayload = z.infer<typeof FactMythPayloadSchema>;
export type TimelinePayload = z.infer<typeof TimelinePayloadSchema>;
export type OddOneOutPayload = z.infer<typeof OddOneOutPayloadSchema>;
export type CommonLinkPayload = z.infer<typeof CommonLinkPayloadSchema>;
export type GeoMapPayload = z.infer<typeof GeoMapPayloadSchema>;
export type FinalPayload = z.infer<typeof FinalPayloadSchema>;
export type MelodyPayload = z.infer<typeof MelodyPayloadSchema>;
export type ScenePayload = z.infer<typeof ScenePayloadSchema>;
export type QuestionPayload = z.infer<typeof QuestionPayloadSchema>;
export type Question = z.infer<typeof QuestionSchema>;
export type QuestionImport = z.infer<typeof QuestionImportSchema>;
export type QuestionValidationResult = z.infer<typeof QuestionValidationResultSchema>;

// Validation functions
export const validateQuestion = (data: unknown) => QuestionSchema.safeParse(data);
export const validateQuestionImport = (data: unknown) => QuestionImportSchema.safeParse(data);
export const validateBlitzPayload = (data: unknown) => BlitzPayloadSchema.safeParse(data);
export const validateFactMythPayload = (data: unknown) => FactMythPayloadSchema.safeParse(data);
export const validateTimelinePayload = (data: unknown) => TimelinePayloadSchema.safeParse(data);
export const validateOddOneOutPayload = (data: unknown) => OddOneOutPayloadSchema.safeParse(data);
export const validateCommonLinkPayload = (data: unknown) => CommonLinkPayloadSchema.safeParse(data);
export const validateGeoMapPayload = (data: unknown) => GeoMapPayloadSchema.safeParse(data);
export const validateFinalPayload = (data: unknown) => FinalPayloadSchema.safeParse(data);
export const validateMelodyPayload = (data: unknown) => MelodyPayloadSchema.safeParse(data);
export const validateScenePayload = (data: unknown) => ScenePayloadSchema.safeParse(data);

/**
 * Helper function to check if question has placeholder media
 */
export function hasPlaceholderMedia(question: Question): boolean {
  if (question.type === 'MELODY') {
    const payload = question.payload as MelodyPayload;
    return payload.isPlaceholder === true || payload.requiresReplacement === true;
  }
  if (question.type === 'SCENE') {
    const payload = question.payload as ScenePayload;
    return payload.isPlaceholder === true || payload.requiresReplacement === true;
  }
  return false;
}

/**
 * Helper function to get media requirements for a question
 */
export function getMediaRequirements(question: Question): { clipId?: string; stillId?: string } {
  const payload = question.payload as any;
  return {
    clipId: payload.clipId,
    stillId: payload.stillId
  };
}

/**
 * Helper function to validate question type-specific payload
 */
export function validateQuestionPayload(type: string, payload: unknown) {
  switch (type) {
    case 'BLITZ':
      return validateBlitzPayload(payload);
    case 'FACT_MYTH':
      return validateFactMythPayload(payload);
    case 'TIMELINE':
      return validateTimelinePayload(payload);
    case 'ODD_ONE_OUT':
      return validateOddOneOutPayload(payload);
    case 'COMMON_LINK':
      return validateCommonLinkPayload(payload);
    case 'GEOMAP':
      return validateGeoMapPayload(payload);
    case 'FINAL':
      return validateFinalPayload(payload);
    case 'MELODY':
      return validateMelodyPayload(payload);
    case 'SCENE':
      return validateScenePayload(payload);
    default:
      return { success: false, error: new Error(`Unknown question type: ${type}`) };
  }
}
