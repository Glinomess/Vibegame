import { z } from 'zod';
import { isAnswerCorrect } from './normalize.js';
import { 
  finalSubmissionSchema, 
  finalWagerValidationSchema,
  type FinalSubmission,
  type FinalScoringResult,
  type FinalError 
} from '../../schemas/final.js';

/**
 * Validates a wager amount against team score and betting rules
 */
export function validateWager(
  wager: number, 
  teamScore: number, 
  minPercentage: number = 0.1, 
  maxPercentage: number = 0.5
): { valid: boolean; error?: FinalError } {
  try {
    finalWagerValidationSchema.parse({
      wager,
      teamScore,
      minPercentage,
      maxPercentage
    });
    return { valid: true };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const minWager = Math.max(1, Math.round(teamScore * minPercentage));
      const maxWager = Math.round(teamScore * maxPercentage);
      
      if (wager < minWager) {
        return {
          valid: false,
          error: {
            code: 'WAGER_TOO_LOW',
            message: `Минимальная ставка: ${minWager} очков`,
            field: 'wager',
            details: { minWager, maxWager, teamScore }
          }
        };
      }
      
      if (wager > teamScore) {
        return {
          valid: false,
          error: {
            code: 'INSUFFICIENT_SCORE',
            message: `Недостаточно очков. Доступно: ${teamScore}`,
            field: 'wager',
            details: { minWager, maxWager, teamScore }
          }
        };
      }
      
      if (wager > maxWager) {
        return {
          valid: false,
          error: {
            code: 'WAGER_TOO_HIGH',
            message: `Максимальная ставка: ${maxWager} очков`,
            field: 'wager',
            details: { minWager, maxWager, teamScore }
          }
        };
      }
    }
    
    return {
      valid: false,
      error: {
        code: 'INVALID_WAGER_AMOUNT',
        message: 'Неверная сумма ставки',
        field: 'wager'
      }
    };
  }
}

/**
 * Validates a final round submission
 */
export function validateFinalSubmission(submission: unknown): { valid: boolean; data?: FinalSubmission; error?: FinalError } {
  try {
    const data = finalSubmissionSchema.parse(submission);
    return { valid: true, data };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        valid: false,
        error: {
          code: 'INVALID_ANSWER_FORMAT',
          message: 'Неверный формат ответа',
          field: 'submission',
          details: { zodErrors: error.errors }
        }
      };
    }
    
    return {
      valid: false,
      error: {
        code: 'INVALID_ANSWER_FORMAT',
        message: 'Неверный формат ответа',
        field: 'submission'
      }
    };
  }
}

/**
 * Determines if an answer is correct based on question type and payload
 */
function isAnswerCorrectForQuestionType(
  submission: FinalSubmission,
  questionType: string,
  payload: Record<string, unknown>
): boolean {
  if (submission.phase !== 'answer') {
    return false;
  }

  switch (questionType) {
    case 'blitz': {
      const options = Array.isArray(payload.options) ? payload.options.map(String) : [];
      const answerIndex = Number(payload.answerIndex ?? 0);
      const submittedIndex = Number((submission as any).optionIndex ?? -1);
      return submittedIndex === answerIndex && submittedIndex >= 0 && submittedIndex < options.length;
    }
    
    case 'factmyth': {
      const isFact = Boolean(payload.isFact ?? true);
      const choice = (submission as any).value ?? (submission as any).choice;
      return typeof choice === 'boolean' && choice === isFact;
    }
    
    case 'text': {
      const correctAnswer = String(payload.answer ?? '');
      const synonyms = Array.isArray(payload.synonyms) ? payload.synonyms.map(String) : [];
      const userAnswer = String((submission as any).answer ?? (submission as any).text ?? '');
      
      return isAnswerCorrect(userAnswer, correctAnswer, synonyms);
    }
    
    default:
      return false;
  }
}

/**
 * Scores a final round submission
 */
export function scoreFinalSubmission(
  submission: FinalSubmission,
  questionType: string,
  payload: Record<string, unknown>,
  teamScore: number,
  minPercentage: number = 0.1,
  maxPercentage: number = 0.5
): FinalScoringResult {
  // Validate wager amount
  const wagerValidation = validateWager(submission.wager, teamScore, minPercentage, maxPercentage);
  if (!wagerValidation.valid) {
    throw new Error(wagerValidation.error?.message || 'Invalid wager amount');
  }

  // Handle betting phase
  if (submission.phase === 'bet') {
    return {
      correct: true,
      scoreDelta: 0,
      wager: submission.wager,
      phase: 'bet',
      explanation: 'Ставка принята, ожидается ответ на вопрос'
    };
  }

  // Handle answer phase
  if (submission.phase === 'answer') {
    const correct = isAnswerCorrectForQuestionType(submission, questionType, payload);
    const scoreDelta = correct ? submission.wager : -submission.wager;
    
    return {
      correct,
      scoreDelta,
      wager: submission.wager,
      phase: 'answer',
      questionType: questionType as 'blitz' | 'factmyth' | 'text',
      explanation: correct 
        ? `Правильный ответ! Получено +${submission.wager} очков`
        : `Неправильный ответ. Потеряно ${submission.wager} очков`
    };
  }

  // Fallback for invalid phase
  return {
    correct: false,
    scoreDelta: 0,
    wager: submission.wager,
    phase: submission.phase,
    explanation: 'Неверная фаза раунда'
  };
}

/**
 * Validates that all required answer fields are present for the question type
 */
export function validateAnswerFields(
  submission: FinalSubmission,
  questionType: string
): { valid: boolean; error?: FinalError } {
  if (submission.phase !== 'answer') {
    return { valid: true };
  }

  switch (questionType) {
    case 'blitz': {
      const hasOptionIndex = typeof (submission as any).optionIndex === 'number';
      const hasOption = typeof (submission as any).option === 'string';
      
      if (!hasOptionIndex && !hasOption) {
        return {
          valid: false,
          error: {
            code: 'MISSING_ANSWER_FIELDS',
            message: 'Необходимо выбрать вариант ответа',
            field: 'optionIndex'
          }
        };
      }
      break;
    }
    
    case 'factmyth': {
      const hasValue = typeof (submission as any).value === 'boolean';
      const hasChoice = typeof (submission as any).choice === 'boolean';
      
      if (!hasValue && !hasChoice) {
        return {
          valid: false,
          error: {
            code: 'MISSING_ANSWER_FIELDS',
            message: 'Необходимо выбрать "Факт" или "Миф"',
            field: 'value'
          }
        };
      }
      break;
    }
    
    case 'text': {
      const hasAnswer = typeof (submission as any).answer === 'string' && (submission as any).answer.trim().length > 0;
      const hasText = typeof (submission as any).text === 'string' && (submission as any).text.trim().length > 0;
      
      if (!hasAnswer && !hasText) {
        return {
          valid: false,
          error: {
            code: 'MISSING_ANSWER_FIELDS',
            message: 'Необходимо ввести текстовый ответ',
            field: 'answer'
          }
        };
      }
      break;
    }
    
    default: {
      return {
        valid: false,
        error: {
          code: 'INVALID_QUESTION_TYPE',
          message: `Неподдерживаемый тип вопроса: ${questionType}`,
          field: 'questionType'
        }
      };
    }
  }

  return { valid: true };
}

/**
 * Comprehensive final round validation and scoring
 */
export function processFinalSubmission(
  submission: unknown,
  questionType: string,
  payload: Record<string, unknown>,
  teamScore: number,
  minPercentage: number = 0.1,
  maxPercentage: number = 0.5
): { success: boolean; result?: FinalScoringResult; error?: FinalError } {
  // Validate submission format
  const submissionValidation = validateFinalSubmission(submission);
  if (!submissionValidation.valid) {
    return { success: false, error: submissionValidation.error };
  }

  const finalSubmission = submissionValidation.data!;

  // Validate answer fields
  const fieldValidation = validateAnswerFields(finalSubmission, questionType);
  if (!fieldValidation.valid) {
    return { success: false, error: fieldValidation.error };
  }

  try {
    // Score the submission
    const result = scoreFinalSubmission(
      finalSubmission,
      questionType,
      payload,
      teamScore,
      minPercentage,
      maxPercentage
    );

    return { success: true, result };
  } catch (error) {
    return {
      success: false,
      error: {
        code: 'INVALID_WAGER_AMOUNT',
        message: error instanceof Error ? error.message : 'Ошибка при обработке ставки',
        field: 'wager'
      }
    };
  }
}
