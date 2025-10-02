import { z } from 'zod';
import { RoundType, Locale } from '@prisma/client';

// Base question schema
export const questionBaseSchema = z.object({
  type: z.nativeEnum(RoundType),
  locale: z.nativeEnum(Locale),
  category: z.string().min(1).max(100),
  difficulty: z.number().int().min(0).max(10).optional().default(0),
  payload: z.record(z.any()),
  source: z.string().max(200).optional(),
  tags: z.array(z.string().max(50)).max(10).optional().default([])
});

// Blitz question payload schema
export const blitzPayloadSchema = z.object({
  prompt: z.string().min(1).max(500),
  options: z.array(z.string().max(200)).min(2).max(6),
  answerIndex: z.number().int().min(0),
  answer: z.string().max(200).optional(),
  explanation: z.string().max(1000).optional(),
  clipId: z.string().max(100).optional()
});

// Fact/Myth question payload schema
export const factMythPayloadSchema = z.object({
  statement: z.string().min(1).max(500),
  isFact: z.boolean(),
  explanation: z.string().max(1000).optional(),
  factLabel: z.string().max(50).default('Fact'),
  mythLabel: z.string().max(50).default('Myth'),
  clipId: z.string().max(100).optional()
});

// Timeline question payload schema
export const timelinePayloadSchema = z.object({
  prompt: z.string().max(500).optional().default(''),
  items: z.array(z.object({
    id: z.string().max(50).optional(),
    label: z.string().min(1).max(200),
    year: z.number().int().min(-3000).max(3000),
    description: z.string().max(500).optional()
  })).min(2).max(10),
  clipId: z.string().max(100).optional()
});

// Odd One Out question payload schema
export const oddOneOutPayloadSchema = z.object({
  prompt: z.string().max(500).default('Найдите лишнее слово:'),
  items: z.array(z.string().min(1).max(200)).min(3).max(8),
  oddIndex: z.number().int().min(0),
  explanation: z.string().max(1000).optional(),
  clipId: z.string().max(100).optional()
});

// Common Link question payload schema
export const commonLinkPayloadSchema = z.object({
  prompt: z.string().max(500).default('Найдите общую связь между элементами:'),
  items: z.array(z.string().min(1).max(200)).min(2).max(8),
  answer: z.string().min(1).max(200),
  synonyms: z.array(z.string().min(1).max(200)).max(10).optional(),
  hint: z.string().max(500).optional(),
  explanation: z.string().max(1000).optional(),
  clipId: z.string().max(100).optional()
});

// GeoMap question payload schema
export const geoMapPayloadSchema = z.object({
  prompt: z.string().max(500).default('Найдите указанное место на карте:'),
  answer: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180)
  }),
  toleranceKm: z.number().min(0.1).max(10000).default(100),
  explanation: z.string().max(1000).optional(),
  clipId: z.string().max(100).optional()
});

// Final question payload schema
export const finalPayloadSchema = z.object({
  prompt: z.string().max(500).default('Финал: сделайте ставку и ответьте на вопрос'),
  questionType: z.enum(['blitz', 'factmyth', 'text']).default('blitz'),
  // Blitz question properties
  options: z.array(z.string().max(200)).min(2).max(6).optional(),
  answerIndex: z.number().int().min(0).optional(),
  // Fact/Myth question properties
  statement: z.string().max(500).optional(),
  isFact: z.boolean().optional(),
  // Text question properties
  answer: z.string().max(200).optional(),
  synonyms: z.array(z.string().max(200)).max(10).optional(),
  explanation: z.string().max(1000).optional(),
  clipId: z.string().max(100).optional()
});

// Melody question payload schema
export const melodyPayloadSchema = z.object({
  prompt: z.string().min(1).max(500),
  clipId: z.string().min(1).max(100),
  answer: z.string().min(1).max(200),
  explanation: z.string().max(1000).optional()
});

// Scene question payload schema
export const scenePayloadSchema = z.object({
  prompt: z.string().min(1).max(500),
  stillId: z.string().min(1).max(100),
  answer: z.string().min(1).max(200),
  explanation: z.string().max(1000).optional()
});

// Complete question schema with payload validation
export const questionSchema = questionBaseSchema.extend({
  payload: z.union([
    blitzPayloadSchema,
    factMythPayloadSchema,
    timelinePayloadSchema,
    oddOneOutPayloadSchema,
    commonLinkPayloadSchema,
    geoMapPayloadSchema,
    finalPayloadSchema,
    melodyPayloadSchema,
    scenePayloadSchema
  ])
});

// Import validation schemas
export const importQuestionSchema = z.object({
  type: z.string().refine((val) => Object.values(RoundType).includes(val as RoundType), {
    message: "Invalid question type"
  }),
  locale: z.string().refine((val) => Object.values(Locale).includes(val as Locale), {
    message: "Invalid locale"
  }),
  category: z.string().min(1).max(100),
  difficulty: z.union([z.string(), z.number()]).transform((val) => {
    const num = typeof val === 'string' ? parseInt(val) : val;
    return isNaN(num) ? 0 : Math.max(0, Math.min(10, num));
  }).optional().default(0),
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

// CSV import schema
export const csvImportSchema = z.object({
  type: z.string(),
  locale: z.string(),
  category: z.string(),
  difficulty: z.string().optional(),
  payload: z.string(),
  source: z.string().optional(),
  tags: z.string().optional()
});

// Type definitions
export type QuestionBase = z.infer<typeof questionBaseSchema>;
export type BlitzPayload = z.infer<typeof blitzPayloadSchema>;
export type FactMythPayload = z.infer<typeof factMythPayloadSchema>;
export type TimelinePayload = z.infer<typeof timelinePayloadSchema>;
export type OddOneOutPayload = z.infer<typeof oddOneOutPayloadSchema>;
export type CommonLinkPayload = z.infer<typeof commonLinkPayloadSchema>;
export type GeoMapPayload = z.infer<typeof geoMapPayloadSchema>;
export type FinalPayload = z.infer<typeof finalPayloadSchema>;
export type MelodyPayload = z.infer<typeof melodyPayloadSchema>;
export type ScenePayload = z.infer<typeof scenePayloadSchema>;
export type Question = z.infer<typeof questionSchema>;
export type ImportQuestion = z.infer<typeof importQuestionSchema>;
export type CSVImportRow = z.infer<typeof csvImportSchema>;

// Validation functions
export const validateQuestion = (data: unknown) => {
  // First validate the base schema
  const baseResult = questionBaseSchema.safeParse(data);
  if (!baseResult.success) {
    return baseResult;
  }

  // Then validate payload based on question type
  let payloadSchema;
  switch (baseResult.data.type) {
    case 'BLITZ':
      payloadSchema = blitzPayloadSchema;
      break;
    case 'FACT_MYTH':
      payloadSchema = factMythPayloadSchema;
      break;
    case 'TIMELINE':
      payloadSchema = timelinePayloadSchema;
      break;
    case 'ODD_ONE_OUT':
      payloadSchema = oddOneOutPayloadSchema;
      break;
    case 'COMMON_LINK':
      payloadSchema = commonLinkPayloadSchema;
      break;
    case 'GEO_MAP':
      payloadSchema = geoMapPayloadSchema;
      break;
    case 'FINAL':
      payloadSchema = finalPayloadSchema;
      break;
    case 'MELODY':
      payloadSchema = melodyPayloadSchema;
      break;
    case 'SCENE':
      payloadSchema = scenePayloadSchema;
      break;
    default:
      return {
        success: false,
        error: {
          issues: [{
            code: 'custom' as const,
            message: `Unknown question type: ${baseResult.data.type}`,
            path: ['type']
          }]
        }
      };
  }

  const payloadResult = payloadSchema.safeParse(baseResult.data.payload);
  if (!payloadResult.success) {
    return {
      success: false,
      error: {
        issues: payloadResult.error.issues.map(issue => ({
          ...issue,
          path: ['payload', ...issue.path]
        }))
      }
    };
  }

  return {
    success: true,
    data: baseResult.data
  };
};
export const validateImportQuestion = (data: unknown) => importQuestionSchema.safeParse(data);
export const validateCSVRow = (data: unknown) => csvImportSchema.safeParse(data);

