import { z } from 'zod';

/**
 * Common Link Question Schema
 * Defines the structure for Common Link questions
 */
export const commonLinkQuestionSchema = z.object({
  question: z.string().min(1).max(500).describe('The question text asking to find the common link'),
  items: z.array(z.object({
    type: z.enum(['text', 'image', 'audio']).describe('Type of item content'),
    value: z.string().min(1).max(1000).describe('The actual content (text, image URL, or audio URL)')
  })).min(2).max(8).describe('Array of items to find common link between'),
  answer: z.string().min(1).max(200).describe('The correct common link answer'),
  synonyms: z.array(z.string().min(1).max(100)).optional().describe('Array of acceptable synonyms for the answer'),
  hint: z.string().optional().describe('Optional hint that can be revealed for -5 points'),
  category: z.string().optional().describe('Category of the question (e.g., "animals", "colors", "professions")'),
  difficulty: z.number().min(1).max(5).optional().describe('Difficulty level from 1 (easy) to 5 (hard)'),
  tags: z.array(z.string()).optional().describe('Tags for categorization and search')
});

/**
 * Common Link Answer Schema
 * Defines the structure for submitted answers
 */
export const commonLinkAnswerSchema = z.object({
  answer: z.string().min(1).max(200).describe('The submitted answer text'),
  clientTime: z.number().positive().describe('Timestamp when answer was submitted on client'),
  responseTime: z.number().positive().optional().describe('Time taken to answer in milliseconds'),
  confidence: z.number().min(1).max(5).optional().describe('Confidence level from 1 (not sure) to 5 (very sure)'),
  usedHint: z.boolean().optional().describe('Whether hint was used (affects scoring: -5 points)')
});

/**
 * Common Link Round Configuration Schema
 * Defines the configuration for a Common Link round
 */
export const commonLinkRoundConfigSchema = z.object({
  durationMs: z.number().min(10000).max(300000).describe('Round duration in milliseconds (10s to 5min)'),
  questionId: z.string().uuid().optional().describe('ID of a specific question to use'),
  category: z.string().optional().describe('Filter questions by category'),
  difficulty: z.number().min(1).max(5).optional().describe('Filter questions by difficulty'),
  allowHints: z.boolean().default(true).describe('Whether hints are allowed in this round'),
  scoring: z.object({
    baseScore: z.number().min(0).default(15).describe('Base score for correct answer'),
    hintPenalty: z.number().min(0).max(15).default(5).describe('Penalty for using hint'),
    timeBonus: z.boolean().default(false).describe('Whether to give time-based bonus'),
    timeBonusMultiplier: z.number().min(0).max(2).default(1).describe('Multiplier for time bonus')
  }).optional().describe('Scoring configuration')
});

/**
 * Common Link Scoring Result Schema
 * Defines the result of scoring an answer
 */
export const commonLinkScoringResultSchema = z.object({
  correct: z.boolean().describe('Whether the answer is correct'),
  scoreDelta: z.number().describe('Score change (positive for correct, negative for incorrect)'),
  baseScore: z.number().describe('Base score for the answer'),
  hintPenalty: z.number().describe('Penalty for using hint (if applicable)'),
  timeBonus: z.number().describe('Time-based bonus (if applicable)'),
  responseTime: z.number().describe('Time taken to answer in milliseconds'),
  explanation: z.string().optional().describe('Explanation of the scoring')
});

/**
 * Validation functions
 */
export function validateCommonLinkQuestion(question: unknown) {
  return commonLinkQuestionSchema.parse(question);
}

export function validateCommonLinkAnswer(answer: unknown) {
  return commonLinkAnswerSchema.parse(answer);
}

export function validateCommonLinkRoundConfig(config: unknown) {
  return commonLinkRoundConfigSchema.parse(config);
}

export function validateCommonLinkScoringResult(result: unknown) {
  return commonLinkScoringResultSchema.parse(result);
}

/**
 * Type exports
 */
export type CommonLinkQuestion = z.infer<typeof commonLinkQuestionSchema>;
export type CommonLinkAnswer = z.infer<typeof commonLinkAnswerSchema>;
export type CommonLinkRoundConfig = z.infer<typeof commonLinkRoundConfigSchema>;
export type CommonLinkScoringResult = z.infer<typeof commonLinkScoringResultSchema>;

/**
 * Example questions for testing
 */
export const exampleCommonLinkQuestions: CommonLinkQuestion[] = [
  {
    question: "What do these have in common?",
    items: [
      { type: 'text', value: 'Apple' },
      { type: 'text', value: 'Banana' },
      { type: 'text', value: 'Orange' },
      { type: 'text', value: 'Grape' }
    ],
    answer: "Fruits",
    synonyms: ["fruit", "фрукты", "плоды"],
    hint: "They grow on trees and are sweet",
    category: "food",
    difficulty: 1,
    tags: ["fruits", "food", "nature"]
  },
  {
    question: "Find the common link:",
    items: [
      { type: 'text', value: 'Red' },
      { type: 'text', value: 'Blue' },
      { type: 'text', value: 'Green' },
      { type: 'text', value: 'Yellow' }
    ],
    answer: "Colors",
    synonyms: ["color", "цвета", "краски", "оттенки"],
    hint: "They are visual properties of light",
    category: "colors",
    difficulty: 1,
    tags: ["colors", "visual", "art"]
  },
  {
    question: "What connects these?",
    items: [
      { type: 'text', value: 'Doctor' },
      { type: 'text', value: 'Teacher' },
      { type: 'text', value: 'Engineer' },
      { type: 'text', value: 'Lawyer' }
    ],
    answer: "Professions",
    synonyms: ["profession", "career", "job", "occupation", "профессии", "специальности"],
    hint: "They are all ways people earn a living",
    category: "professions",
    difficulty: 2,
    tags: ["professions", "work", "careers"]
  },
  {
    question: "Common link between:",
    items: [
      { type: 'text', value: 'Dog' },
      { type: 'text', value: 'Cat' },
      { type: 'text', value: 'Bird' },
      { type: 'text', value: 'Fish' }
    ],
    answer: "Pets",
    synonyms: ["pet", "domestic animals", "домашние животные", "питомцы"],
    hint: "People keep them at home for companionship",
    category: "animals",
    difficulty: 1,
    tags: ["animals", "pets", "domestic"]
  },
  {
    question: "What's the connection?",
    items: [
      { type: 'text', value: 'Piano' },
      { type: 'text', value: 'Guitar' },
      { type: 'text', value: 'Violin' },
      { type: 'text', value: 'Drums' }
    ],
    answer: "Musical instruments",
    synonyms: ["instruments", "музыкальные инструменты", "инструменты"],
    hint: "They are used to create music",
    category: "music",
    difficulty: 2,
    tags: ["music", "instruments", "art"]
  }
];

/**
 * Helper functions
 */
export function createCommonLinkQuestion(overrides: Partial<CommonLinkQuestion> = {}): CommonLinkQuestion {
  const defaultQuestion: CommonLinkQuestion = {
    question: "What do these have in common?",
    items: [
      { type: 'text', value: 'Item 1' },
      { type: 'text', value: 'Item 2' },
      { type: 'text', value: 'Item 3' }
    ],
    answer: "Common link",
    synonyms: [],
    category: "general",
    difficulty: 1
  };
  
  return { ...defaultQuestion, ...overrides };
}

export function isCommonLinkQuestionValid(question: unknown): question is CommonLinkQuestion {
  try {
    commonLinkQuestionSchema.parse(question);
    return true;
  } catch {
    return false;
  }
}

export function isCommonLinkAnswerValid(answer: unknown): answer is CommonLinkAnswer {
  try {
    commonLinkAnswerSchema.parse(answer);
    return true;
  } catch {
    return false;
  }
}

/**
 * Scoring constants
 */
export const COMMON_LINK_SCORING = {
  BASE_SCORE: 15,
  HINT_PENALTY: 5,
  MAX_SCORE_WITH_HINT: 10
} as const;
