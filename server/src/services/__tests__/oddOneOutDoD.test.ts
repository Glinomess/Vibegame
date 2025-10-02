import { describe, it, expect } from 'vitest';
import { scoreAnswer } from '../../scoring.js';

describe('Odd One Out DoD Scoring', () => {
  const sampleQuestion = {
    options: [
      { type: 'text', value: 'Apple', isCorrect: false },
      { type: 'text', value: 'Banana', isCorrect: false },
      { type: 'text', value: 'Carrot', isCorrect: true },
      { type: 'text', value: 'Orange', isCorrect: false }
    ],
    durationMs: 30000
  };

  describe('DoD Requirements: +10 for correct choice, +5 for explanation', () => {
    it('should give +10 for correct choice without explanation', () => {
      const submission = {
        selectedOption: 2 // Correct answer (Carrot)
      };

      const result = scoreAnswer('ODD_ONE_OUT', sampleQuestion, submission);

      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBe(10);
    });

    it('should give +15 for correct choice with explanation', () => {
      const submission = {
        selectedOption: 2, // Correct answer (Carrot)
        explanation: 'Carrot is a vegetable, while the others are fruits.'
      };

      const result = scoreAnswer('ODD_ONE_OUT', sampleQuestion, submission);

      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBe(15); // 10 + 5
    });

    it('should give +15 for correct choice with explained flag', () => {
      const submission = {
        selectedOption: 2, // Correct answer (Carrot)
        explained: true
      };

      const result = scoreAnswer('ODD_ONE_OUT', sampleQuestion, submission);

      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBe(15); // 10 + 5
    });

    it('should give 0 for incorrect choice', () => {
      const submission = {
        selectedOption: 0 // Wrong answer (Apple)
      };

      const result = scoreAnswer('ODD_ONE_OUT', sampleQuestion, submission);

      expect(result.correct).toBe(false);
      expect(result.scoreDelta).toBe(0);
    });

    it('should give 0 for incorrect choice even with explanation', () => {
      const submission = {
        selectedOption: 0, // Wrong answer (Apple)
        explanation: 'I think Apple is different because...'
      };

      const result = scoreAnswer('ODD_ONE_OUT', sampleQuestion, submission);

      expect(result.correct).toBe(false);
      expect(result.scoreDelta).toBe(0);
    });

    it('should handle empty explanation as no bonus', () => {
      const submission = {
        selectedOption: 2, // Correct answer (Carrot)
        explanation: '' // Empty explanation
      };

      const result = scoreAnswer('ODD_ONE_OUT', sampleQuestion, submission);

      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBe(10); // Only base score
    });

    it('should handle whitespace-only explanation as no bonus', () => {
      const submission = {
        selectedOption: 2, // Correct answer (Carrot)
        explanation: '   ' // Whitespace only
      };

      const result = scoreAnswer('ODD_ONE_OUT', sampleQuestion, submission);

      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBe(10); // Only base score
    });
  });

  describe('Edge cases', () => {
    it('should handle missing options gracefully', () => {
      const invalidQuestion = {
        durationMs: 30000
        // Missing options
      };

      const submission = { selectedOption: 0 };
      const result = scoreAnswer('ODD_ONE_OUT', invalidQuestion, submission);

      expect(result.correct).toBe(false);
      expect(result.scoreDelta).toBe(0);
    });

    it('should handle options without correct answer', () => {
      const invalidQuestion = {
        options: [
          { type: 'text', value: 'Option 1', isCorrect: false },
          { type: 'text', value: 'Option 2', isCorrect: false }
        ],
        durationMs: 30000
      };

      const submission = { selectedOption: 0 };
      const result = scoreAnswer('ODD_ONE_OUT', invalidQuestion, submission);

      expect(result.correct).toBe(false);
      expect(result.scoreDelta).toBe(0);
    });

    it('should handle out-of-bounds selectedOption', () => {
      const submission = { selectedOption: 10 }; // Out of bounds
      const result = scoreAnswer('ODD_ONE_OUT', sampleQuestion, submission);

      expect(result.correct).toBe(false);
      expect(result.scoreDelta).toBe(0);
    });

    it('should handle negative selectedOption', () => {
      const submission = { selectedOption: -1 }; // Negative
      const result = scoreAnswer('ODD_ONE_OUT', sampleQuestion, submission);

      expect(result.correct).toBe(false);
      expect(result.scoreDelta).toBe(0);
    });

    it('should handle missing selectedOption', () => {
      const submission = {}; // Missing selectedOption
      const result = scoreAnswer('ODD_ONE_OUT', sampleQuestion, submission);

      expect(result.correct).toBe(false);
      expect(result.scoreDelta).toBe(0);
    });
  });

  describe('Multiple correct answers (edge case)', () => {
    it('should handle multiple correct answers (first one wins)', () => {
      const multiCorrectQuestion = {
        options: [
          { type: 'text', value: 'Option 1', isCorrect: true },
          { type: 'text', value: 'Option 2', isCorrect: true }, // Multiple correct
          { type: 'text', value: 'Option 3', isCorrect: false }
        ],
        durationMs: 30000
      };

      const submission1 = { selectedOption: 0 }; // First correct
      const submission2 = { selectedOption: 1 }; // Second correct

      const result1 = scoreAnswer('ODD_ONE_OUT', multiCorrectQuestion, submission1);
      const result2 = scoreAnswer('ODD_ONE_OUT', multiCorrectQuestion, submission2);

      expect(result1.correct).toBe(true);
      expect(result2.correct).toBe(true);
      expect(result1.scoreDelta).toBe(10);
      expect(result2.scoreDelta).toBe(10);
    });
  });

  describe('Explanation validation', () => {
    it('should accept explanation as string', () => {
      const submission = {
        selectedOption: 2,
        explanation: 'This is a valid explanation'
      };

      const result = scoreAnswer('ODD_ONE_OUT', sampleQuestion, submission);

      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBe(15);
    });

    it('should accept explained as boolean true', () => {
      const submission = {
        selectedOption: 2,
        explained: true
      };

      const result = scoreAnswer('ODD_ONE_OUT', sampleQuestion, submission);

      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBe(15);
    });

    it('should not give bonus for explained: false', () => {
      const submission = {
        selectedOption: 2,
        explained: false
      };

      const result = scoreAnswer('ODD_ONE_OUT', sampleQuestion, submission);

      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBe(10); // No bonus
    });

    it('should prioritize explanation over explained flag', () => {
      const submission = {
        selectedOption: 2,
        explanation: 'Valid explanation',
        explained: false
      };

      const result = scoreAnswer('ODD_ONE_OUT', sampleQuestion, submission);

      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBe(15); // Should get bonus from explanation
    });
  });
});
