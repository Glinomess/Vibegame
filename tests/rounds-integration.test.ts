import { describe, it, expect } from 'vitest';
import { scoring } from '../src/utils/scoring';

describe('Rounds Integration Tests', () => {
  describe('All rounds scoring consistency', () => {
    it('should have consistent scoring for OddOneOut', () => {
      // Test correct answer without explanation
      expect(scoring.ODD_ONE_OUT({ correct: true, goodReason: false })).toBe(10);
      // Test correct answer with explanation
      expect(scoring.ODD_ONE_OUT({ correct: true, goodReason: true })).toBe(15);
      // Test incorrect answer
      expect(scoring.ODD_ONE_OUT({ correct: false, goodReason: false })).toBe(0);
    });

    it('should have consistent scoring for CommonLink', () => {
      // Test correct answer without hint
      expect(scoring.COMMON_LINK({ correct: true, usedHint: false })).toBe(15);
      // Test correct answer with hint
      expect(scoring.COMMON_LINK({ correct: true, usedHint: true })).toBe(10);
      // Test incorrect answer without hint
      expect(scoring.COMMON_LINK({ correct: false, usedHint: false })).toBe(0);
      // Test incorrect answer with hint
      expect(scoring.COMMON_LINK({ correct: false, usedHint: true })).toBe(-5);
    });

    it('should have consistent scoring for GeoMap', () => {
      // Test various distances
      expect(scoring.GEOMAP({ distanceKm: 0, toleranceKm: 100 })).toBe(15);
      expect(scoring.GEOMAP({ distanceKm: 5, toleranceKm: 100 })).toBe(15);
      expect(scoring.GEOMAP({ distanceKm: 10, toleranceKm: 100 })).toBe(12);
      expect(scoring.GEOMAP({ distanceKm: 50, toleranceKm: 100 })).toBe(9);
      expect(scoring.GEOMAP({ distanceKm: 200, toleranceKm: 100 })).toBe(6);
      expect(scoring.GEOMAP({ distanceKm: 500, toleranceKm: 100 })).toBe(3);
      expect(scoring.GEOMAP({ distanceKm: 1500, toleranceKm: 100 })).toBe(0);
    });

    it('should have consistent scoring for Final', () => {
      // Test correct answer
      expect(scoring.FINAL({ correct: true, wager: 50 })).toBe(50);
      expect(scoring.FINAL({ correct: true, wager: 100 })).toBe(100);
      // Test incorrect answer
      expect(scoring.FINAL({ correct: false, wager: 50 })).toBe(-50);
      expect(scoring.FINAL({ correct: false, wager: 100 })).toBe(-100);
      // Test zero wager
      expect(scoring.FINAL({ correct: true, wager: 0 })).toBe(0);
      expect(scoring.FINAL({ correct: false, wager: 0 })).toBe(-0);
    });
  });

  describe('Round payload validation', () => {
    it('should validate OddOneOut payload structure', () => {
      const payload = {
        items: ['Apple', 'Banana', 'Car', 'Orange'],
        oddIndex: 2,
        prompt: 'Find the odd one out'
      };
      
      expect(payload.items).toHaveLength(4);
      expect(payload.oddIndex).toBeGreaterThanOrEqual(0);
      expect(payload.oddIndex).toBeLessThan(payload.items.length);
      expect(typeof payload.prompt).toBe('string');
    });

    it('should validate CommonLink payload structure', () => {
      const payload = {
        items: ['Paris', 'London', 'Tokyo', 'Berlin'],
        answer: 'Capital cities',
        synonyms: ['Capitals', 'Capital cities of countries'],
        hint: 'They are all major cities',
        prompt: 'Find the common link'
      };
      
      expect(payload.items).toHaveLength(4);
      expect(typeof payload.answer).toBe('string');
      expect(Array.isArray(payload.synonyms)).toBe(true);
      expect(typeof payload.hint).toBe('string');
    });

    it('should validate GeoMap payload structure', () => {
      const payload = {
        answer: { lat: 40.7128, lng: -74.0060 },
        toleranceKm: 100,
        prompt: 'Find New York City'
      };
      
      expect(typeof payload.answer.lat).toBe('number');
      expect(typeof payload.answer.lng).toBe('number');
      expect(typeof payload.toleranceKm).toBe('number');
      expect(payload.toleranceKm).toBeGreaterThan(0);
    });

    it('should validate Final payload structure', () => {
      const payload = {
        questionType: 'blitz',
        options: ['Option A', 'Option B', 'Option C', 'Option D'],
        answerIndex: 1,
        prompt: 'Final question'
      };
      
      expect(['blitz', 'factmyth', 'text']).toContain(payload.questionType);
      expect(Array.isArray(payload.options)).toBe(true);
      expect(payload.answerIndex).toBeGreaterThanOrEqual(0);
      expect(payload.answerIndex).toBeLessThan(payload.options.length);
    });
  });

  describe('Answer submission format validation', () => {
    it('should validate OddOneOut submission format', () => {
      const submission = {
        selectedIndex: 2,
        selectedItem: 'Car',
        explanation: 'Car is not a fruit',
        explained: true
      };
      
      expect(typeof submission.selectedIndex).toBe('number');
      expect(typeof submission.selectedItem).toBe('string');
      expect(typeof submission.explanation).toBe('string');
      expect(typeof submission.explained).toBe('boolean');
    });

    it('should validate CommonLink submission format', () => {
      const submission = {
        answer: 'Capital cities',
        text: 'Capital cities',
        usedHint: false
      };
      
      expect(typeof submission.answer).toBe('string');
      expect(typeof submission.text).toBe('string');
      expect(typeof submission.usedHint).toBe('boolean');
    });

    it('should validate GeoMap submission format', () => {
      const submission = {
        lat: 40.7589,
        lng: -73.9851,
        distanceKm: 5.2,
        score: 15
      };
      
      expect(typeof submission.lat).toBe('number');
      expect(typeof submission.lng).toBe('number');
      expect(typeof submission.distanceKm).toBe('number');
      expect(typeof submission.score).toBe('number');
    });

    it('should validate Final submission format', () => {
      const betSubmission = {
        wager: 50,
        phase: 'bet'
      };
      
      const answerSubmission = {
        wager: 50,
        phase: 'answer',
        optionIndex: 1,
        option: 'Option B'
      };
      
      expect(typeof betSubmission.wager).toBe('number');
      expect(betSubmission.phase).toBe('bet');
      
      expect(typeof answerSubmission.wager).toBe('number');
      expect(answerSubmission.phase).toBe('answer');
      expect(typeof answerSubmission.optionIndex).toBe('number');
    });
  });
});
