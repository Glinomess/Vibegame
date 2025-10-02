import { describe, it, expect } from 'vitest';
import { scoreAnswer } from '../../scoring.js';
import { isAnswerCorrect } from '../normalize.js';

describe('Common Link Scoring', () => {
  const basePayload = {
    answer: 'Fruits',
    synonyms: ['fruit', 'фрукты', 'плоды'],
    hint: 'They grow on trees and are sweet'
  };

  describe('Correct answers', () => {
    it('should give +15 points for correct answer without hint', () => {
      const submission = {
        answer: 'Fruits',
        usedHint: false
      };

      const result = scoreAnswer('COMMON_LINK', basePayload, submission);
      
      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBe(15);
    });

    it('should give +10 points for correct answer with hint', () => {
      const submission = {
        answer: 'Fruits',
        usedHint: true
      };

      const result = scoreAnswer('COMMON_LINK', basePayload, submission);
      
      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBe(10);
    });

    it('should accept synonyms without hint', () => {
      const submission = {
        answer: 'fruit',
        usedHint: false
      };

      const result = scoreAnswer('COMMON_LINK', basePayload, submission);
      
      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBe(15);
    });

    it('should accept synonyms with hint', () => {
      const submission = {
        answer: 'фрукты',
        usedHint: true
      };

      const result = scoreAnswer('COMMON_LINK', basePayload, submission);
      
      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBe(10);
    });

    it('should handle case insensitive answers', () => {
      const submission = {
        answer: 'FRUITS',
        usedHint: false
      };

      const result = scoreAnswer('COMMON_LINK', basePayload, submission);
      
      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBe(15);
    });

    it('should handle answers with extra whitespace', () => {
      const submission = {
        answer: '  Fruits  ',
        usedHint: false
      };

      const result = scoreAnswer('COMMON_LINK', basePayload, submission);
      
      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBe(15);
    });

    it('should handle answers with punctuation', () => {
      const submission = {
        answer: 'Fruits!',
        usedHint: false
      };

      const result = scoreAnswer('COMMON_LINK', basePayload, submission);
      
      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBe(15);
    });
  });

  describe('Incorrect answers', () => {
    it('should give 0 points for incorrect answer without hint', () => {
      const submission = {
        answer: 'Vegetables',
        usedHint: false
      };

      const result = scoreAnswer('COMMON_LINK', basePayload, submission);
      
      expect(result.correct).toBe(false);
      expect(result.scoreDelta).toBe(0);
    });

    it('should give 0 points for incorrect answer with hint', () => {
      const submission = {
        answer: 'Vegetables',
        usedHint: true
      };

      const result = scoreAnswer('COMMON_LINK', basePayload, submission);
      
      expect(result.correct).toBe(false);
      expect(result.scoreDelta).toBe(0);
    });

    it('should give 0 points for empty answer', () => {
      const submission = {
        answer: '',
        usedHint: false
      };

      const result = scoreAnswer('COMMON_LINK', basePayload, submission);
      
      expect(result.correct).toBe(false);
      expect(result.scoreDelta).toBe(0);
    });

    it('should give 0 points for whitespace-only answer', () => {
      const submission = {
        answer: '   ',
        usedHint: false
      };

      const result = scoreAnswer('COMMON_LINK', basePayload, submission);
      
      expect(result.correct).toBe(false);
      expect(result.scoreDelta).toBe(0);
    });
  });

  describe('Edge cases', () => {
    it('should handle missing synonyms array', () => {
      const payload = {
        answer: 'Fruits'
      };

      const submission = {
        answer: 'Fruits',
        usedHint: false
      };

      const result = scoreAnswer('COMMON_LINK', payload, submission);
      
      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBe(15);
    });

    it('should handle empty synonyms array', () => {
      const payload = {
        answer: 'Fruits',
        synonyms: []
      };

      const submission = {
        answer: 'Fruits',
        usedHint: false
      };

      const result = scoreAnswer('COMMON_LINK', payload, submission);
      
      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBe(15);
    });

    it('should handle missing answer field', () => {
      const payload = {
        answer: 'Fruits',
        synonyms: ['fruit']
      };

      const submission = {
        text: 'Fruits', // Using 'text' instead of 'answer'
        usedHint: false
      };

      const result = scoreAnswer('COMMON_LINK', payload, submission);
      
      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBe(15);
    });

    it('should handle missing usedHint field', () => {
      const submission = {
        answer: 'Fruits'
        // No usedHint field
      };

      const result = scoreAnswer('COMMON_LINK', basePayload, submission);
      
      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBe(15); // Should default to no hint penalty
    });

    it('should handle null/undefined payload', () => {
      const submission = {
        answer: 'Fruits',
        usedHint: false
      };

      const result = scoreAnswer('COMMON_LINK', null, submission);
      
      expect(result.correct).toBe(false);
      expect(result.scoreDelta).toBe(0);
    });
  });

  describe('Normalization service integration', () => {
    it('should use normalize service for text comparison', () => {
      // Test that the scoring uses the normalize service
      const userAnswer = '  FRUITS!!!  ';
      const correctAnswer = 'fruits';
      const synonyms = ['fruit'];

      const isCorrect = isAnswerCorrect(userAnswer, correctAnswer, synonyms);
      expect(isCorrect).toBe(true);
    });

    it('should handle Russian synonyms', () => {
      const submission = {
        answer: 'фрукты',
        usedHint: false
      };

      const result = scoreAnswer('COMMON_LINK', basePayload, submission);
      
      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBe(15);
    });

    it('should handle mixed case synonyms', () => {
      const payload = {
        answer: 'Fruits',
        synonyms: ['FRUIT', 'фрукты', 'Fruit']
      };

      const submission = {
        answer: 'fruit',
        usedHint: false
      };

      const result = scoreAnswer('COMMON_LINK', payload, submission);
      
      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBe(15);
    });
  });

  describe('Complex scenarios', () => {
    it('should handle multiple synonyms correctly', () => {
      const payload = {
        answer: 'Colors',
        synonyms: ['color', 'краски', 'оттенки', 'цвета', 'paint']
      };

      const testCases = [
        { answer: 'Colors', expected: true },
        { answer: 'color', expected: true },
        { answer: 'краски', expected: true },
        { answer: 'оттенки', expected: true },
        { answer: 'цвета', expected: true },
        { answer: 'paint', expected: true },
        { answer: 'shapes', expected: false },
        { answer: 'numbers', expected: false }
      ];

      testCases.forEach(({ answer, expected }) => {
        const submission = { answer, usedHint: false };
        const result = scoreAnswer('COMMON_LINK', payload, submission);
        expect(result.correct).toBe(expected);
        if (expected) {
          expect(result.scoreDelta).toBe(15);
        } else {
          expect(result.scoreDelta).toBe(0);
        }
      });
    });

    it('should handle hint penalty correctly for all correct answers', () => {
      const payload = {
        answer: 'Animals',
        synonyms: ['animal', 'звери', 'животные']
      };

      const testCases = [
        { answer: 'Animals', usedHint: false, expectedScore: 15 },
        { answer: 'Animals', usedHint: true, expectedScore: 10 },
        { answer: 'animal', usedHint: false, expectedScore: 15 },
        { answer: 'animal', usedHint: true, expectedScore: 10 },
        { answer: 'звери', usedHint: false, expectedScore: 15 },
        { answer: 'звери', usedHint: true, expectedScore: 10 }
      ];

      testCases.forEach(({ answer, usedHint, expectedScore }) => {
        const submission = { answer, usedHint };
        const result = scoreAnswer('COMMON_LINK', payload, submission);
        expect(result.correct).toBe(true);
        expect(result.scoreDelta).toBe(expectedScore);
      });
    });
  });
});
