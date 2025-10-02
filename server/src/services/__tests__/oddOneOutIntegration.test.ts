import { describe, it, expect, beforeEach } from 'vitest';
import { scoreAnswer } from '../../scoring.js';
import { 
  scoreOddOneOutAnswer,
  calculateOddOneOutStatistics 
} from '../oddOneOutScoring.js';
import { OddOneOutQuestion } from '../../../schemas/oddOneOut.js';

describe('Odd One Out Integration Tests', () => {
  let sampleQuestion: OddOneOutQuestion;
  let roundPayload: any;

  beforeEach(() => {
    sampleQuestion = {
      question: "Which one doesn't belong?",
      options: [
        { type: 'text', value: 'Apple', isCorrect: false },
        { type: 'text', value: 'Banana', isCorrect: false },
        { type: 'text', value: 'Carrot', isCorrect: true },
        { type: 'text', value: 'Orange', isCorrect: false }
      ],
      explanation: "Carrot is a vegetable, while the others are fruits.",
      category: "food",
      difficulty: 2,
      tags: ["fruits", "vegetables"]
    };

    roundPayload = {
      options: sampleQuestion.options,
      durationMs: 30000,
      scoring: {
        baseScore: 100,
        timeBonus: true,
        timeBonusMultiplier: 1,
        penalty: 0
      }
    };
  });

  describe('Integration with main scoring system', () => {
    it('should work with main scoreAnswer function', () => {
      const submission = {
        selectedOption: 2, // Correct answer
        clientTime: Date.now() - 5000
      };

      const result = scoreAnswer('ODD_ONE_OUT', roundPayload, submission, {
        elapsedMs: 5000,
        totalMs: 30000
      });

      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBeGreaterThan(0);
    });

    it('should handle incorrect answers', () => {
      const submission = {
        selectedOption: 0, // Wrong answer
        clientTime: Date.now() - 5000
      };

      const result = scoreAnswer('ODD_ONE_OUT', roundPayload, submission, {
        elapsedMs: 5000,
        totalMs: 30000
      });

      expect(result.correct).toBe(false);
      expect(result.scoreDelta).toBe(0); // No penalty by default
    });

    it('should apply time bonus correctly', () => {
      const quickSubmission = {
        selectedOption: 2,
        clientTime: Date.now() - 2000 // Very quick
      };

      const slowSubmission = {
        selectedOption: 2,
        clientTime: Date.now() - 25000 // Slow
      };

      const quickResult = scoreAnswer('ODD_ONE_OUT', roundPayload, quickSubmission, {
        elapsedMs: 2000,
        totalMs: 30000
      });

      const slowResult = scoreAnswer('ODD_ONE_OUT', roundPayload, slowSubmission, {
        elapsedMs: 25000,
        totalMs: 30000
      });

      expect(quickResult.scoreDelta).toBeGreaterThan(slowResult.scoreDelta);
    });
  });

  describe('Round payload validation', () => {
    it('should handle missing options gracefully', () => {
      const invalidPayload = {
        durationMs: 30000
        // Missing options
      };

      const submission = { selectedOption: 0 };
      const result = scoreAnswer('ODD_ONE_OUT', invalidPayload, submission);

      expect(result.correct).toBe(false);
      expect(result.scoreDelta).toBe(0);
    });

    it('should handle options without correct answer', () => {
      const invalidPayload = {
        options: [
          { type: 'text', value: 'Option 1', isCorrect: false },
          { type: 'text', value: 'Option 2', isCorrect: false }
        ],
        durationMs: 30000
      };

      const submission = { selectedOption: 0 };
      const result = scoreAnswer('ODD_ONE_OUT', invalidPayload, submission);

      expect(result.correct).toBe(false);
    });

    it('should handle custom scoring configuration', () => {
      const customPayload = {
        ...roundPayload,
        scoring: {
          baseScore: 200,
          timeBonus: false,
          penalty: 50
        }
      };

      const correctSubmission = { selectedOption: 2 };
      const incorrectSubmission = { selectedOption: 0 };

      const correctResult = scoreAnswer('ODD_ONE_OUT', customPayload, correctSubmission);
      const incorrectResult = scoreAnswer('ODD_ONE_OUT', customPayload, incorrectSubmission);

      expect(correctResult.scoreDelta).toBe(200);
      expect(incorrectResult.scoreDelta).toBe(-50);
    });
  });

  describe('Performance and edge cases', () => {
    it('should handle large number of options', () => {
      const largePayload = {
        options: Array.from({ length: 8 }, (_, i) => ({
          type: 'text' as const,
          value: `Option ${i + 1}`,
          isCorrect: i === 7 // Last option is correct
        })),
        durationMs: 30000
      };

      const submission = { selectedOption: 7 };
      const result = scoreAnswer('ODD_ONE_OUT', largePayload, submission);

      expect(result.correct).toBe(true);
    });

    it('should handle zero elapsed time', () => {
      const submission = { selectedOption: 2 };
      const result = scoreAnswer('ODD_ONE_OUT', roundPayload, submission, {
        elapsedMs: 0,
        totalMs: 30000
      });

      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBeGreaterThan(0);
    });

    it('should handle elapsed time greater than total time', () => {
      const submission = { selectedOption: 2 };
      const result = scoreAnswer('ODD_ONE_OUT', roundPayload, submission, {
        elapsedMs: 40000, // More than total time
        totalMs: 30000
      });

      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBeGreaterThan(0);
    });
  });

  describe('Statistics calculation', () => {
    it('should calculate statistics for mixed results', () => {
      const results = [
        { correct: true, scoreDelta: 100, responseTime: 5000, timeBonus: 10 },
        { correct: true, scoreDelta: 120, responseTime: 3000, timeBonus: 20 },
        { correct: false, scoreDelta: 0, responseTime: 8000, timeBonus: 0 },
        { correct: true, scoreDelta: 90, responseTime: 6000, timeBonus: 5 }
      ];

      const stats = calculateOddOneOutStatistics(results as any);

      expect(stats.total).toBe(4);
      expect(stats.correct).toBe(3);
      expect(stats.accuracy).toBe(0.75);
      expect(stats.totalScore).toBe(310);
      expect(stats.averageScore).toBe(77.5);
    });
  });

  describe('Error handling', () => {
    it('should handle malformed submissions gracefully', () => {
      const malformedSubmissions = [
        { selectedOption: 'invalid' },
        { selectedOption: -1 },
        { selectedOption: 10 },
        {},
        null,
        undefined
      ];

      malformedSubmissions.forEach(submission => {
        const result = scoreAnswer('ODD_ONE_OUT', roundPayload, submission as any);
        expect(result.correct).toBe(false);
        expect(result.scoreDelta).toBe(0);
      });
    });

    it('should handle missing round payload', () => {
      const submission = { selectedOption: 2 };
      const result = scoreAnswer('ODD_ONE_OUT', null, submission);

      expect(result.correct).toBe(false);
      expect(result.scoreDelta).toBe(0);
    });
  });
});
