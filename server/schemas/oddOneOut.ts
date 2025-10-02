import { z } from 'zod';

/**
 * Odd One Out Question Schema
 * Defines the structure for Odd One Out questions
 */
export const oddOneOutQuestionSchema = z.object({
  question: z.string().min(1).max(500).describe('The question text asking to find the odd one out'),
  options: z.array(z.object({
    type: z.enum(['text', 'image', 'audio']).describe('Type of option content'),
    value: z.string().min(1).max(1000).describe('The actual content (text, image URL, or audio URL)'),
    isCorrect: z.boolean().describe('Whether this option is the correct (odd one out) answer')
  })).min(2).max(8).describe('Array of options, exactly one should be correct'),
  explanation: z.string().optional().describe('Optional explanation of why the correct answer is odd'),
  category: z.string().optional().describe('Category of the question (e.g., "animals", "colors", "shapes")'),
  difficulty: z.number().min(1).max(5).optional().describe('Difficulty level from 1 (easy) to 5 (hard)'),
  tags: z.array(z.string()).optional().describe('Tags for categorization and search')
}).refine(
  (data) => data.options.filter(opt => opt.isCorrect).length === 1,
  {
    message: "Exactly one option must be marked as correct",
    path: ["options"]
  }
);

/**
 * Odd One Out Answer Schema
 * Defines the structure for submitted answers
 */
export const oddOneOutAnswerSchema = z.object({
  selectedOption: z.number().min(0).max(7).describe('Index of the selected option (0-based)'),
  clientTime: z.number().positive().describe('Timestamp when answer was submitted on client'),
  responseTime: z.number().positive().optional().describe('Time taken to answer in milliseconds'),
  confidence: z.number().min(1).max(5).optional().describe('Confidence level from 1 (not sure) to 5 (very sure)'),
  explanation: z.string().optional().describe('Optional explanation for the choice (for +5 bonus)'),
  explained: z.boolean().optional().describe('Whether explanation was provided (alternative to explanation field)')
});

/**
 * Odd One Out Round Configuration Schema
 * Defines the configuration for an Odd One Out round
 */
export const oddOneOutRoundConfigSchema = z.object({
  durationMs: z.number().min(5000).max(300000).describe('Round duration in milliseconds (5s to 5min)'),
  questionId: z.string().uuid().optional().describe('ID of a specific question to use'),
  category: z.string().optional().describe('Filter questions by category'),
  difficulty: z.number().min(1).max(5).optional().describe('Filter questions by difficulty'),
  scoring: z.object({
    baseScore: z.number().min(0).default(100).describe('Base score for correct answer'),
    timeBonus: z.boolean().default(true).describe('Whether to give time-based bonus'),
    timeBonusMultiplier: z.number().min(0).max(2).default(1).describe('Multiplier for time bonus'),
    penalty: z.number().min(0).max(100).default(0).describe('Penalty for incorrect answer')
  }).optional().describe('Scoring configuration')
});

/**
 * Odd One Out Scoring Result Schema
 * Defines the result of scoring an answer
 */
export const oddOneOutScoringResultSchema = z.object({
  correct: z.boolean().describe('Whether the answer is correct'),
  scoreDelta: z.number().describe('Score change (positive for correct, negative for incorrect)'),
  baseScore: z.number().describe('Base score for the answer'),
  timeBonus: z.number().describe('Time-based bonus (if applicable)'),
  penalty: z.number().describe('Penalty applied (if any)'),
  responseTime: z.number().describe('Time taken to answer in milliseconds'),
  explanation: z.string().optional().describe('Explanation of the scoring')
});

/**
 * Validation functions
 */
export function validateOddOneOutQuestion(question: unknown) {
  return oddOneOutQuestionSchema.parse(question);
}

export function validateOddOneOutAnswer(answer: unknown) {
  return oddOneOutAnswerSchema.parse(answer);
}

export function validateOddOneOutRoundConfig(config: unknown) {
  return oddOneOutRoundConfigSchema.parse(config);
}

export function validateOddOneOutScoringResult(result: unknown) {
  return oddOneOutScoringResultSchema.parse(result);
}

/**
 * Type exports
 */
export type OddOneOutQuestion = z.infer<typeof oddOneOutQuestionSchema>;
export type OddOneOutAnswer = z.infer<typeof oddOneOutAnswerSchema>;
export type OddOneOutRoundConfig = z.infer<typeof oddOneOutRoundConfigSchema>;
export type OddOneOutScoringResult = z.infer<typeof oddOneOutScoringResultSchema>;

/**
 * Example questions for testing
 */
export const exampleOddOneOutQuestions: OddOneOutQuestion[] = [
  {
    question: "Which one doesn't belong?",
    options: [
      { type: 'text', value: 'Apple', isCorrect: false },
      { type: 'text', value: 'Banana', isCorrect: false },
      { type: 'text', value: 'Carrot', isCorrect: true },
      { type: 'text', value: 'Orange', isCorrect: false }
    ],
    explanation: "Carrot is a vegetable, while the others are fruits.",
    category: "food",
    difficulty: 1,
    tags: ["fruits", "vegetables", "food"]
  },
  {
    question: "Find the odd one out:",
    options: [
      { type: 'text', value: 'Red', isCorrect: false },
      { type: 'text', value: 'Blue', isCorrect: false },
      { type: 'text', value: 'Green', isCorrect: false },
      { type: 'text', value: 'Apple', isCorrect: true }
    ],
    explanation: "Apple is a fruit, while the others are colors.",
    category: "colors",
    difficulty: 1,
    tags: ["colors", "fruits"]
  },
  {
    question: "Which shape is different?",
    options: [
      { type: 'text', value: 'Circle', isCorrect: false },
      { type: 'text', value: 'Square', isCorrect: false },
      { type: 'text', value: 'Triangle', isCorrect: false },
      { type: 'text', value: 'Water', isCorrect: true }
    ],
    explanation: "Water is a liquid, while the others are geometric shapes.",
    category: "shapes",
    difficulty: 2,
    tags: ["shapes", "liquids"]
  }
];

/**
 * Helper functions
 */
export function createOddOneOutQuestion(overrides: Partial<OddOneOutQuestion> = {}): OddOneOutQuestion {
  const defaultQuestion: OddOneOutQuestion = {
    question: "Which one doesn't belong?",
    options: [
      { type: 'text', value: 'Option 1', isCorrect: false },
      { type: 'text', value: 'Option 2', isCorrect: false },
      { type: 'text', value: 'Option 3', isCorrect: true },
      { type: 'text', value: 'Option 4', isCorrect: false }
    ],
    category: "general",
    difficulty: 1
  };
  
  return { ...defaultQuestion, ...overrides };
}

export function isOddOneOutQuestionValid(question: unknown): question is OddOneOutQuestion {
  try {
    oddOneOutQuestionSchema.parse(question);
    return true;
  } catch {
    return false;
  }
}

export function isOddOneOutAnswerValid(answer: unknown): answer is OddOneOutAnswer {
  try {
    oddOneOutAnswerSchema.parse(answer);
    return true;
  } catch {
    return false;
  }
}
