import { z } from 'zod';

/**
 * Final Round Question Schema
 * Defines the structure for Final round questions with betting
 */
export const finalQuestionSchema = z.object({
  prompt: z.string().min(1).max(500).describe('The question prompt text'),
  questionType: z.enum(['blitz', 'factmyth', 'text']).describe('Type of question in final round'),
  
  // Blitz question properties
  options: z.array(z.string().min(1).max(200)).min(2).max(6).optional().describe('Answer options for blitz questions'),
  answerIndex: z.number().int().min(0).optional().describe('Index of correct answer for blitz questions'),
  
  // Fact/Myth question properties
  statement: z.string().min(1).max(500).optional().describe('Statement to evaluate as fact or myth'),
  isFact: z.boolean().optional().describe('Whether the statement is a fact (true) or myth (false)'),
  
  // Text question properties
  answer: z.string().min(1).max(200).optional().describe('Correct answer for text questions'),
  synonyms: z.array(z.string().min(1).max(200)).max(10).optional().describe('Acceptable synonyms for text answers'),
  
  // Common properties
  explanation: z.string().max(1000).optional().describe('Optional explanation of the correct answer'),
  category: z.string().optional().describe('Question category'),
  difficulty: z.number().min(1).max(5).optional().describe('Difficulty level from 1 (easy) to 5 (hard)'),
  tags: z.array(z.string()).optional().describe('Tags for categorization')
}).refine(
  (data) => {
    // Validate that required fields are present based on question type
    if (data.questionType === 'blitz') {
      return data.options && data.options.length >= 2 && typeof data.answerIndex === 'number';
    }
    if (data.questionType === 'factmyth') {
      return data.statement && typeof data.isFact === 'boolean';
    }
    if (data.questionType === 'text') {
      return data.answer && data.answer.length > 0;
    }
    return false;
  },
  {
    message: "Required fields must be present based on question type",
    path: ["questionType"]
  }
);

/**
 * Final Round Betting Phase Schema
 * Defines the structure for betting phase submissions
 */
export const finalBettingSchema = z.object({
  wager: z.number().int().min(1).describe('Amount of points to wager'),
  phase: z.literal('bet').describe('Phase identifier for betting'),
  clientTime: z.number().positive().optional().describe('Timestamp when bet was placed on client')
});

/**
 * Final Round Answer Phase Schema
 * Defines the structure for answer phase submissions
 */
export const finalAnswerSchema = z.object({
  wager: z.number().int().min(1).describe('Amount of points wagered (must match betting phase)'),
  phase: z.literal('answer').describe('Phase identifier for answering'),
  
  // Blitz answer fields
  optionIndex: z.number().int().min(0).optional().describe('Selected option index for blitz questions'),
  option: z.string().optional().describe('Selected option text for blitz questions'),
  
  // Fact/Myth answer fields
  value: z.boolean().optional().describe('Selected value for fact/myth questions'),
  choice: z.boolean().optional().describe('Alternative field for fact/myth choice'),
  
  // Text answer fields
  answer: z.string().min(1).max(200).optional().describe('Text answer for text questions'),
  text: z.string().min(1).max(200).optional().describe('Alternative field for text answer'),
  
  // Common fields
  clientTime: z.number().positive().optional().describe('Timestamp when answer was submitted on client'),
  responseTime: z.number().positive().optional().describe('Time taken to answer in milliseconds'),
  confidence: z.number().min(1).max(5).optional().describe('Confidence level from 1 (not sure) to 5 (very sure)')
}).refine(
  (data) => {
    // Validate that appropriate answer fields are present based on question type
    // This will be validated against the question type in the scoring logic
    return true;
  },
  {
    message: "Answer fields must be appropriate for the question type",
    path: ["phase"]
  }
);

/**
 * Final Round Submission Schema
 * Union of betting and answer phase schemas
 */
export const finalSubmissionSchema = z.union([
  finalBettingSchema,
  finalAnswerSchema
]);

/**
 * Final Round Configuration Schema
 * Defines the configuration for a Final round
 */
export const finalRoundConfigSchema = z.object({
  durationMs: z.number().min(10000).max(300000).describe('Round duration in milliseconds (10s to 5min)'),
  questionId: z.string().uuid().optional().describe('ID of a specific question to use'),
  category: z.string().optional().describe('Filter questions by category'),
  difficulty: z.number().min(1).max(5).optional().describe('Filter questions by difficulty'),
  betting: z.object({
    minPercentage: z.number().min(0.01).max(0.5).default(0.1).describe('Minimum bet percentage of current score (10%)'),
    maxPercentage: z.number().min(0.1).max(1.0).default(0.5).describe('Maximum bet percentage of current score (50%)'),
    allowZero: z.boolean().default(false).describe('Whether to allow zero bets (not recommended)')
  }).optional().describe('Betting configuration'),
  scoring: z.object({
    correctMultiplier: z.number().min(1).max(2).default(1).describe('Multiplier for correct answers (1x wager)'),
    incorrectMultiplier: z.number().min(0).max(1).default(1).describe('Multiplier for incorrect answers (1x wager loss)'),
    timeBonus: z.boolean().default(false).describe('Whether to give time-based bonus (disabled for final)')
  }).optional().describe('Scoring configuration')
});

/**
 * Final Round Validation Schema
 * Validates wager amounts against team score
 */
export const finalWagerValidationSchema = z.object({
  wager: z.number().int().min(1),
  teamScore: z.number().int().min(0),
  minPercentage: z.number().min(0.01).max(0.5).default(0.1),
  maxPercentage: z.number().min(0.1).max(1.0).default(0.5)
}).refine(
  (data) => {
    const minWager = Math.max(1, Math.round(data.teamScore * data.minPercentage));
    const maxWager = Math.round(data.teamScore * data.maxPercentage);
    
    return data.wager >= minWager && data.wager <= maxWager && data.wager <= data.teamScore;
  },
  {
    message: "Wager amount must be within valid range and not exceed team score",
    path: ["wager"]
  }
);

/**
 * Final Round Scoring Result Schema
 * Defines the result of scoring a final round submission
 */
export const finalScoringResultSchema = z.object({
  correct: z.boolean().describe('Whether the answer was correct'),
  scoreDelta: z.number().int().describe('Score change (+wager for correct, -wager for incorrect)'),
  wager: z.number().int().min(0).describe('Amount that was wagered'),
  phase: z.enum(['bet', 'answer']).describe('Phase of the submission'),
  questionType: z.enum(['blitz', 'factmyth', 'text']).optional().describe('Type of question answered'),
  explanation: z.string().optional().describe('Explanation of the scoring result')
});

/**
 * Final Round Error Schema
 * Defines error messages for final round validation
 */
export const finalErrorSchema = z.object({
  code: z.enum([
    'INVALID_WAGER_AMOUNT',
    'WAGER_TOO_LOW',
    'WAGER_TOO_HIGH',
    'INSUFFICIENT_SCORE',
    'INVALID_ANSWER_FORMAT',
    'MISSING_ANSWER_FIELDS',
    'INVALID_QUESTION_TYPE',
    'ROUND_NOT_ACTIVE',
    'BETTING_PHASE_COMPLETE'
  ]).describe('Error code for the validation failure'),
  message: z.string().describe('Human-readable error message'),
  field: z.string().optional().describe('Field that caused the error'),
  details: z.record(z.unknown()).optional().describe('Additional error details')
});

// Type exports for TypeScript usage
export type FinalQuestion = z.infer<typeof finalQuestionSchema>;
export type FinalBetting = z.infer<typeof finalBettingSchema>;
export type FinalAnswer = z.infer<typeof finalAnswerSchema>;
export type FinalSubmission = z.infer<typeof finalSubmissionSchema>;
export type FinalRoundConfig = z.infer<typeof finalRoundConfigSchema>;
export type FinalWagerValidation = z.infer<typeof finalWagerValidationSchema>;
export type FinalScoringResult = z.infer<typeof finalScoringResultSchema>;
export type FinalError = z.infer<typeof finalErrorSchema>;
