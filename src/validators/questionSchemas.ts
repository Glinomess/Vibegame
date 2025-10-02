import { z } from 'zod';

export const SupportedLocaleSchema = z.enum(['ru', 'en']);

export const LocalizedTextSchema = z
  .object({
    ru: z.string().min(1).optional(),
    en: z.string().min(1).optional(),
  })
  .refine((value) => Boolean(value.ru || value.en), {
    message: 'At least one locale must be provided',
  });

export const BlitzPayloadSchema = z.object({
  prompt: LocalizedTextSchema,
  options: z.array(z.string().min(1)).min(2).max(4).optional(),
  limitMs: z.number().int().min(5000).max(60000),
});

export const FactMythPayloadSchema = z.object({
  prompt: LocalizedTextSchema,
  explain: z.boolean().optional(),
  limitMs: z.number().int().min(5000).max(90000),
});

export const TimelinePayloadSchema = z.object({
  prompt: LocalizedTextSchema,
  steps: z.object({
    ru: z.array(z.string()).min(1).optional(),
    en: z.array(z.string()).min(1).optional(),
  }),
  limitMs: z.number().int().min(10000).max(120000),
});

export const OddOneOutPayloadSchema = z.object({
  prompt: LocalizedTextSchema,
  options: z.object({
    ru: z.array(z.string()).length(4).optional(),
    en: z.array(z.string()).length(4).optional(),
  }),
  limitMs: z.number().int().min(5000).max(90000),
  reasonRequired: z.boolean().optional(),
});

export const CommonLinkPayloadSchema = z.object({
  prompt: LocalizedTextSchema,
  items: z.object({
    ru: z.array(z.string()).min(3).max(4).optional(),
    en: z.array(z.string()).min(3).max(4).optional(),
  }),
  hint: LocalizedTextSchema.optional(),
  limitMs: z.number().int().min(5000).max(90000),
});

export const GeoMapPayloadSchema = z.object({
  prompt: LocalizedTextSchema,
  answer: z.object({ lat: z.number(), lng: z.number() }),
  toleranceKm: z.number().min(1).max(2000),
  limitMs: z.number().int().min(5000).max(120000),
});

export const FinalPayloadSchema = z.object({
  prompt: LocalizedTextSchema,
  minStakePct: z.number().min(10).max(100),
  maxStakePct: z.number().min(10).max(100),
  limitMs: z.number().int().min(10000).max(120000),
}).refine((value) => value.minStakePct <= value.maxStakePct, {
  message: 'minStakePct must be less than or equal to maxStakePct',
});

export const MelodyPayloadSchema = z.object({
  clipId: z.string(),
  checkMode: z.enum(['TITLE', 'ARTIST', 'TITLE_OR_ARTIST', 'FRANCHISE', 'YEAR']),
  clipDurationMs: z.number().int().min(2000).max(7000),
  prompt: LocalizedTextSchema.optional(),
});

export const ScenePayloadSchema = z
  .object({
    clipId: z.string().optional(),
    stillId: z.string().optional(),
    checkMode: z.enum(['TITLE', 'FRANCHISE', 'CHARACTER', 'SEASON_EP']),
    clipDurationMs: z.number().int().min(1000).max(15000).optional(),
    prompt: LocalizedTextSchema.optional(),
  })
  .refine((value) => Boolean(value.clipId || value.stillId), {
    message: 'Either clipId or stillId must be provided',
  });

export const QuestionBaseSchema = z.object({
  id: z.string(),
  type: z.enum([
    'BLITZ',
    'FACT_MYTH',
    'TIMELINE',
    'ODD_ONE_OUT',
    'COMMON_LINK',
    'GEOMAP',
    'FINAL',
    'MELODY',
    'SCENE',
  ]),
  locale: SupportedLocaleSchema.optional(),
  category: z.string().optional(),
  difficulty: z.number().int().min(1).max(3).optional(),
  payload: z.unknown(),
  source: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

export const QuestionPayloadMap = {
  BLITZ: BlitzPayloadSchema,
  FACT_MYTH: FactMythPayloadSchema,
  TIMELINE: TimelinePayloadSchema,
  ODD_ONE_OUT: OddOneOutPayloadSchema,
  COMMON_LINK: CommonLinkPayloadSchema,
  GEOMAP: GeoMapPayloadSchema,
  FINAL: FinalPayloadSchema,
  MELODY: MelodyPayloadSchema,
  SCENE: ScenePayloadSchema,
} as const;

export type QuestionType = keyof typeof QuestionPayloadMap;

export const QuestionSchema = QuestionBaseSchema.superRefine((question, ctx) => {
  const schema = QuestionPayloadMap[question.type as QuestionType];
  if (!schema) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Unsupported type ${question.type}` });
    return;
  }

  const parsed = schema.safeParse(question.payload);
  if (!parsed.success) {
    parsed.error.errors.forEach((issue) => {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: issue.message,
        path: ['payload', ...issue.path],
      });
    });
  }
});

export const PackSchema = z.object({
  id: z.string(),
  title: LocalizedTextSchema.optional(),
  locale: SupportedLocaleSchema.or(z.literal('mixed')).optional(),
  rounds: z.array(
    z.object({
      type: z.string(),
      questions: z.array(QuestionSchema),
    }),
  ),
  meta: z
    .object({
      version: z.number().optional(),
      categories: z.array(z.string()).optional(),
      notes: z.string().optional(),
    })
    .optional(),
});

export type LocalizedText = z.infer<typeof LocalizedTextSchema>;
export type BlitzPayload = z.infer<typeof BlitzPayloadSchema>;
export type FactMythPayload = z.infer<typeof FactMythPayloadSchema>;
export type TimelinePayload = z.infer<typeof TimelinePayloadSchema>;
export type OddOneOutPayload = z.infer<typeof OddOneOutPayloadSchema>;
export type CommonLinkPayload = z.infer<typeof CommonLinkPayloadSchema>;
export type GeoMapPayload = z.infer<typeof GeoMapPayloadSchema>;
export type FinalPayload = z.infer<typeof FinalPayloadSchema>;
export type MelodyPayload = z.infer<typeof MelodyPayloadSchema>;
export type ScenePayload = z.infer<typeof ScenePayloadSchema>;
export type Question = z.infer<typeof QuestionSchema>;
export type Pack = z.infer<typeof PackSchema>;
