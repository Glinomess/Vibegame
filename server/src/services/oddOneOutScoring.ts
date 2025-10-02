import { 
  OddOneOutQuestion, 
  OddOneOutAnswer, 
  OddOneOutScoringResult,
  oddOneOutQuestionSchema,
  oddOneOutAnswerSchema,
  oddOneOutScoringResultSchema
} from '../../schemas/oddOneOut.js';

/**
 * Odd One Out Scoring Service
 * Handles scoring logic for Odd One Out rounds
 */

// Scoring constants
const DEFAULT_BASE_SCORE = 100;
const DEFAULT_TIME_BONUS_MAX = 50;
const DEFAULT_PENALTY = 0;
const DEFAULT_TIME_BONUS_MULTIPLIER = 1;

/**
 * Calculate time-based bonus for quick answers
 */
function calculateTimeBonus(
  responseTime: number, 
  totalTime: number, 
  multiplier: number = 1
): number {
  if (totalTime <= 0 || responseTime < 0) return 0;
  
  const timeRatio = Math.max(0, 1 - (responseTime / totalTime));
  return Math.round(timeRatio * DEFAULT_TIME_BONUS_MAX * multiplier);
}

/**
 * Calculate confidence bonus for high-confidence correct answers
 */
function calculateConfidenceBonus(
  isCorrect: boolean, 
  confidence: number
): number {
  if (!isCorrect || confidence < 4) return 0;
  
  // Bonus for high confidence (4-5): 10-20 points
  return (confidence - 3) * 10;
}

/**
 * Calculate difficulty multiplier
 */
function calculateDifficultyMultiplier(difficulty: number): number {
  // Easy (1): 0.8x, Medium (3): 1.0x, Hard (5): 1.3x
  return 0.8 + (difficulty - 1) * 0.125;
}

/**
 * Validate question structure
 */
function validateQuestion(question: unknown): OddOneOutQuestion {
  try {
    return oddOneOutQuestionSchema.parse(question);
  } catch (error) {
    throw new Error(`Invalid question structure: ${error}`);
  }
}

/**
 * Validate answer structure
 */
function validateAnswer(answer: unknown): OddOneOutAnswer {
  try {
    return oddOneOutAnswerSchema.parse(answer);
  } catch (error) {
    throw new Error(`Invalid answer structure: ${error}`);
  }
}

/**
 * Score an Odd One Out answer
 */
export function scoreOddOneOutAnswer(
  question: unknown,
  answer: unknown,
  options: {
    baseScore?: number;
    timeBonusEnabled?: boolean;
    timeBonusMultiplier?: number;
    penalty?: number;
    totalTime?: number;
  } = {}
): OddOneOutScoringResult {
  // Validate inputs with error handling
  let validatedQuestion: OddOneOutQuestion;
  let validatedAnswer: OddOneOutAnswer;
  
  try {
    validatedQuestion = validateQuestion(question);
  } catch (error) {
    // Return a default result for invalid questions
    return {
      correct: false,
      scoreDelta: 0,
      baseScore: 0,
      timeBonus: 0,
      confidenceBonus: 0,
      penalty: 0,
      responseTime: 0,
      explanation: 'Invalid question structure'
    };
  }
  
  try {
    validatedAnswer = validateAnswer(answer);
  } catch (error) {
    // Return a default result for invalid answers
    return {
      correct: false,
      scoreDelta: 0,
      baseScore: 0,
      timeBonus: 0,
      confidenceBonus: 0,
      penalty: 0,
      responseTime: 0,
      explanation: 'Invalid answer structure'
    };
  }
  
  // Extract configuration
  const baseScore = options.baseScore ?? 
    Math.round(DEFAULT_BASE_SCORE * calculateDifficultyMultiplier(validatedQuestion.difficulty ?? 3));
  
  const timeBonusEnabled = options.timeBonusEnabled ?? true;
  const timeBonusMultiplier = options.timeBonusMultiplier ?? DEFAULT_TIME_BONUS_MULTIPLIER;
  const penalty = options.penalty ?? DEFAULT_PENALTY;
  const totalTime = options.totalTime ?? 30000; // Default 30 seconds
  
  // Calculate response time
  const responseTime = validatedAnswer.responseTime ?? 
    (Date.now() - validatedAnswer.clientTime);
  
  // Find correct answer
  const correctIndex = validatedQuestion.options.findIndex(option => option.isCorrect);
  const isCorrect = validatedAnswer.selectedOption === correctIndex && correctIndex >= 0;
  
  // Calculate time bonus
  const timeBonus = isCorrect && timeBonusEnabled ? 
    calculateTimeBonus(responseTime, totalTime, timeBonusMultiplier) : 0;
  
  // Calculate confidence bonus
  const confidenceBonus = validatedAnswer.confidence ? 
    calculateConfidenceBonus(isCorrect, validatedAnswer.confidence) : 0;
  
  // Calculate final score
  const scoreDelta = isCorrect ? 
    baseScore + timeBonus + confidenceBonus : 
    -penalty;
  
  // Create explanation
  const explanation = createExplanation(
    isCorrect,
    validatedQuestion,
    validatedAnswer,
    {
      baseScore,
      timeBonus,
      confidenceBonus,
      penalty,
      responseTime
    }
  );
  
  const result: OddOneOutScoringResult = {
    correct: isCorrect,
    scoreDelta,
    baseScore,
    timeBonus,
    penalty: isCorrect ? 0 : penalty,
    responseTime,
    explanation
  };
  
  // Validate result
  try {
    return oddOneOutScoringResultSchema.parse(result);
  } catch (error) {
    throw new Error(`Invalid scoring result: ${error}`);
  }
}

/**
 * Create explanation for scoring result
 */
function createExplanation(
  isCorrect: boolean,
  question: OddOneOutQuestion,
  answer: OddOneOutAnswer,
  scoring: {
    baseScore: number;
    timeBonus: number;
    confidenceBonus: number;
    penalty: number;
    responseTime: number;
  }
): string {
  const parts: string[] = [];
  
  if (isCorrect) {
    parts.push(`Correct! You selected the right answer.`);
    parts.push(`Base score: ${scoring.baseScore} points`);
    
    if (scoring.timeBonus > 0) {
      parts.push(`Time bonus: +${scoring.timeBonus} points (answered in ${Math.round(scoring.responseTime / 1000)}s)`);
    }
    
    if (scoring.confidenceBonus > 0) {
      parts.push(`Confidence bonus: +${scoring.confidenceBonus} points`);
    }
    
    if (question.explanation) {
      parts.push(`Explanation: ${question.explanation}`);
    }
  } else {
    parts.push(`Incorrect. The correct answer was option ${question.options.findIndex(opt => opt.isCorrect) + 1}.`);
    
    if (scoring.penalty > 0) {
      parts.push(`Penalty: -${scoring.penalty} points`);
    }
    
    if (question.explanation) {
      parts.push(`Explanation: ${question.explanation}`);
    }
  }
  
  return parts.join(' ');
}

/**
 * Batch score multiple answers
 */
export function scoreOddOneOutAnswers(
  questions: unknown[],
  answers: unknown[],
  options: {
    baseScore?: number;
    timeBonusEnabled?: boolean;
    timeBonusMultiplier?: number;
    penalty?: number;
    totalTime?: number;
  } = {}
): OddOneOutScoringResult[] {
  if (questions.length !== answers.length) {
    throw new Error('Number of questions must match number of answers');
  }
  
  return questions.map((question, index) => 
    scoreOddOneOutAnswer(question, answers[index], options)
  );
}

/**
 * Calculate statistics for a set of answers
 */
export function calculateOddOneOutStatistics(results: OddOneOutScoringResult[]) {
  const total = results.length;
  const correct = results.filter(r => r.correct).length;
  const accuracy = total > 0 ? correct / total : 0;
  
  const totalScore = results.reduce((sum, r) => sum + r.scoreDelta, 0);
  const averageScore = total > 0 ? totalScore / total : 0;
  
  const averageResponseTime = results.length > 0 ? 
    results.reduce((sum, r) => sum + r.responseTime, 0) / results.length : 0;
  
  const timeBonuses = results.filter(r => r.timeBonus > 0);
  const averageTimeBonus = timeBonuses.length > 0 ?
    Math.round((timeBonuses.reduce((sum, r) => sum + r.timeBonus, 0) / timeBonuses.length) * 100) / 100 : 0;
  
  return {
    total,
    correct,
    accuracy,
    totalScore,
    averageScore,
    averageResponseTime,
    averageTimeBonus,
    timeBonusCount: timeBonuses.length
  };
}

/**
 * Export types for external use
 */
export type {
  OddOneOutQuestion,
  OddOneOutAnswer,
  OddOneOutScoringResult
};
