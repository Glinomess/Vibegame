import { describe, it, expect, beforeEach } from 'vitest';
import {
  validateWager,
  validateFinalSubmission,
  scoreFinalSubmission,
  validateAnswerFields,
  processFinalSubmission
} from '../finalScoring.js';
import type { FinalSubmission } from '../../schemas/final.js';

describe('Final Round Scoring', () => {
  describe('validateWager', () => {
    it('should validate correct wager amounts', () => {
      const result = validateWager(100, 1000, 0.1, 0.5);
      expect(result.valid).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it('should reject wager below minimum', () => {
      const result = validateWager(50, 1000, 0.1, 0.5);
      expect(result.valid).toBe(false);
      expect(result.error?.code).toBe('WAGER_TOO_LOW');
      expect(result.error?.message).toContain('Минимальная ставка: 100 очков');
    });

    it('should reject wager above maximum', () => {
      const result = validateWager(600, 1000, 0.1, 0.5);
      expect(result.valid).toBe(false);
      expect(result.error?.code).toBe('WAGER_TOO_HIGH');
      expect(result.error?.message).toContain('Максимальная ставка: 500 очков');
    });

    it('should reject wager exceeding team score', () => {
      const result = validateWager(200, 150, 0.1, 0.5);
      expect(result.valid).toBe(false);
      expect(result.error?.code).toBe('INSUFFICIENT_SCORE');
      expect(result.error?.message).toContain('Недостаточно очков. Доступно: 150');
    });

    it('should handle edge cases with very low team scores', () => {
      const result = validateWager(1, 5, 0.1, 0.5);
      expect(result.valid).toBe(true);
    });
  });

  describe('validateFinalSubmission', () => {
    it('should validate betting phase submission', () => {
      const submission = {
        wager: 100,
        phase: 'bet' as const,
        clientTime: Date.now()
      };
      
      const result = validateFinalSubmission(submission);
      expect(result.valid).toBe(true);
      expect(result.data).toEqual(submission);
    });

    it('should validate answer phase submission for blitz', () => {
      const submission = {
        wager: 100,
        phase: 'answer' as const,
        optionIndex: 1,
        option: 'Option B',
        clientTime: Date.now()
      };
      
      const result = validateFinalSubmission(submission);
      expect(result.valid).toBe(true);
      expect(result.data).toEqual(submission);
    });

    it('should validate answer phase submission for fact/myth', () => {
      const submission = {
        wager: 100,
        phase: 'answer' as const,
        value: true,
        choice: true,
        clientTime: Date.now()
      };
      
      const result = validateFinalSubmission(submission);
      expect(result.valid).toBe(true);
      expect(result.data).toEqual(submission);
    });

    it('should validate answer phase submission for text', () => {
      const submission = {
        wager: 100,
        phase: 'answer' as const,
        answer: 'Test answer',
        text: 'Test answer',
        clientTime: Date.now()
      };
      
      const result = validateFinalSubmission(submission);
      expect(result.valid).toBe(true);
      expect(result.data).toEqual(submission);
    });

    it('should reject invalid submission format', () => {
      const submission = {
        wager: 'invalid',
        phase: 'bet'
      };
      
      const result = validateFinalSubmission(submission);
      expect(result.valid).toBe(false);
      expect(result.error?.code).toBe('INVALID_ANSWER_FORMAT');
    });
  });

  describe('validateAnswerFields', () => {
    it('should validate blitz answer fields', () => {
      const submission: FinalSubmission = {
        wager: 100,
        phase: 'answer',
        optionIndex: 1
      };
      
      const result = validateAnswerFields(submission, 'blitz');
      expect(result.valid).toBe(true);
    });

    it('should reject blitz answer without option selection', () => {
      const submission: FinalSubmission = {
        wager: 100,
        phase: 'answer'
      };
      
      const result = validateAnswerFields(submission, 'blitz');
      expect(result.valid).toBe(false);
      expect(result.error?.code).toBe('MISSING_ANSWER_FIELDS');
    });

    it('should validate fact/myth answer fields', () => {
      const submission: FinalSubmission = {
        wager: 100,
        phase: 'answer',
        value: true
      };
      
      const result = validateAnswerFields(submission, 'factmyth');
      expect(result.valid).toBe(true);
    });

    it('should reject fact/myth answer without choice', () => {
      const submission: FinalSubmission = {
        wager: 100,
        phase: 'answer'
      };
      
      const result = validateAnswerFields(submission, 'factmyth');
      expect(result.valid).toBe(false);
      expect(result.error?.code).toBe('MISSING_ANSWER_FIELDS');
    });

    it('should validate text answer fields', () => {
      const submission: FinalSubmission = {
        wager: 100,
        phase: 'answer',
        answer: 'Test answer'
      };
      
      const result = validateAnswerFields(submission, 'text');
      expect(result.valid).toBe(true);
    });

    it('should reject text answer without text', () => {
      const submission: FinalSubmission = {
        wager: 100,
        phase: 'answer'
      };
      
      const result = validateAnswerFields(submission, 'text');
      expect(result.valid).toBe(false);
      expect(result.error?.code).toBe('MISSING_ANSWER_FIELDS');
    });

    it('should reject unknown question type', () => {
      const submission: FinalSubmission = {
        wager: 100,
        phase: 'answer'
      };
      
      const result = validateAnswerFields(submission, 'unknown');
      expect(result.valid).toBe(false);
      expect(result.error?.code).toBe('INVALID_QUESTION_TYPE');
    });
  });

  describe('scoreFinalSubmission', () => {
    const teamScore = 1000;
    const minPercentage = 0.1;
    const maxPercentage = 0.5;

    it('should score betting phase correctly', () => {
      const submission: FinalSubmission = {
        wager: 100,
        phase: 'bet'
      };
      
      const result = scoreFinalSubmission(submission, 'blitz', {}, teamScore, minPercentage, maxPercentage);
      
      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBe(0);
      expect(result.wager).toBe(100);
      expect(result.phase).toBe('bet');
    });

    it('should score correct blitz answer', () => {
      const submission: FinalSubmission = {
        wager: 100,
        phase: 'answer',
        optionIndex: 1
      };
      
      const payload = {
        questionType: 'blitz',
        options: ['Option A', 'Option B', 'Option C'],
        answerIndex: 1
      };
      
      const result = scoreFinalSubmission(submission, 'blitz', payload, teamScore, minPercentage, maxPercentage);
      
      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBe(100);
      expect(result.wager).toBe(100);
      expect(result.phase).toBe('answer');
    });

    it('should score incorrect blitz answer', () => {
      const submission: FinalSubmission = {
        wager: 100,
        phase: 'answer',
        optionIndex: 0
      };
      
      const payload = {
        questionType: 'blitz',
        options: ['Option A', 'Option B', 'Option C'],
        answerIndex: 1
      };
      
      const result = scoreFinalSubmission(submission, 'blitz', payload, teamScore, minPercentage, maxPercentage);
      
      expect(result.correct).toBe(false);
      expect(result.scoreDelta).toBe(-100);
      expect(result.wager).toBe(100);
      expect(result.phase).toBe('answer');
    });

    it('should score correct fact/myth answer', () => {
      const submission: FinalSubmission = {
        wager: 150,
        phase: 'answer',
        value: true
      };
      
      const payload = {
        questionType: 'factmyth',
        statement: 'The sky is blue',
        isFact: true
      };
      
      const result = scoreFinalSubmission(submission, 'factmyth', payload, teamScore, minPercentage, maxPercentage);
      
      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBe(150);
      expect(result.wager).toBe(150);
    });

    it('should score incorrect fact/myth answer', () => {
      const submission: FinalSubmission = {
        wager: 150,
        phase: 'answer',
        value: false
      };
      
      const payload = {
        questionType: 'factmyth',
        statement: 'The sky is blue',
        isFact: true
      };
      
      const result = scoreFinalSubmission(submission, 'factmyth', payload, teamScore, minPercentage, maxPercentage);
      
      expect(result.correct).toBe(false);
      expect(result.scoreDelta).toBe(-150);
      expect(result.wager).toBe(150);
    });

    it('should score correct text answer', () => {
      const submission: FinalSubmission = {
        wager: 200,
        phase: 'answer',
        answer: 'Paris'
      };
      
      const payload = {
        questionType: 'text',
        answer: 'Paris',
        synonyms: ['Paris, France']
      };
      
      const result = scoreFinalSubmission(submission, 'text', payload, teamScore, minPercentage, maxPercentage);
      
      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBe(200);
      expect(result.wager).toBe(200);
    });

    it('should score incorrect text answer', () => {
      const submission: FinalSubmission = {
        wager: 200,
        phase: 'answer',
        answer: 'London'
      };
      
      const payload = {
        questionType: 'text',
        answer: 'Paris',
        synonyms: ['Paris, France']
      };
      
      const result = scoreFinalSubmission(submission, 'text', payload, teamScore, minPercentage, maxPercentage);
      
      expect(result.correct).toBe(false);
      expect(result.scoreDelta).toBe(-200);
      expect(result.wager).toBe(200);
    });

    it('should throw error for invalid wager', () => {
      const submission: FinalSubmission = {
        wager: 600, // Exceeds max
        phase: 'bet'
      };
      
      expect(() => {
        scoreFinalSubmission(submission, 'blitz', {}, teamScore, minPercentage, maxPercentage);
      }).toThrow('Максимальная ставка: 500 очков');
    });
  });

  describe('processFinalSubmission', () => {
    const teamScore = 1000;
    const minPercentage = 0.1;
    const maxPercentage = 0.5;

    it('should process valid betting submission', () => {
      const submission = {
        wager: 100,
        phase: 'bet' as const,
        clientTime: Date.now()
      };
      
      const result = processFinalSubmission(submission, 'blitz', {}, teamScore, minPercentage, maxPercentage);
      
      expect(result.success).toBe(true);
      expect(result.result?.correct).toBe(true);
      expect(result.result?.scoreDelta).toBe(0);
      expect(result.error).toBeUndefined();
    });

    it('should process valid answer submission', () => {
      const submission = {
        wager: 100,
        phase: 'answer' as const,
        optionIndex: 1,
        clientTime: Date.now()
      };
      
      const payload = {
        questionType: 'blitz',
        options: ['A', 'B', 'C'],
        answerIndex: 1
      };
      
      const result = processFinalSubmission(submission, 'blitz', payload, teamScore, minPercentage, maxPercentage);
      
      expect(result.success).toBe(true);
      expect(result.result?.correct).toBe(true);
      expect(result.result?.scoreDelta).toBe(100);
      expect(result.error).toBeUndefined();
    });

    it('should handle invalid submission format', () => {
      const submission = {
        wager: 'invalid',
        phase: 'bet'
      };
      
      const result = processFinalSubmission(submission, 'blitz', {}, teamScore, minPercentage, maxPercentage);
      
      expect(result.success).toBe(false);
      expect(result.error?.code).toBe('INVALID_ANSWER_FORMAT');
      expect(result.result).toBeUndefined();
    });

    it('should handle missing answer fields', () => {
      const submission = {
        wager: 100,
        phase: 'answer' as const
      };
      
      const result = processFinalSubmission(submission, 'blitz', {}, teamScore, minPercentage, maxPercentage);
      
      expect(result.success).toBe(false);
      expect(result.error?.code).toBe('MISSING_ANSWER_FIELDS');
      expect(result.result).toBeUndefined();
    });

    it('should handle invalid wager amount', () => {
      const submission = {
        wager: 600, // Exceeds max
        phase: 'bet' as const
      };
      
      const result = processFinalSubmission(submission, 'blitz', {}, teamScore, minPercentage, maxPercentage);
      
      expect(result.success).toBe(false);
      expect(result.error?.code).toBe('INVALID_WAGER_AMOUNT');
      expect(result.result).toBeUndefined();
    });
  });
});
