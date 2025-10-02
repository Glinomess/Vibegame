import { describe, it, expect } from 'vitest';
import { scoring } from '../src/utils/scoring';

describe('scoring utilities', () => {
  describe('BLITZ scoring', () => {
    it('should return 0 for incorrect answers', () => {
      expect(scoring.BLITZ({ correct: false, timeLeftMs: 1000, maxMs: 30000 })).toBe(0);
    });

    it('should return maximum score (15) for correct answer with full time remaining', () => {
      expect(scoring.BLITZ({ correct: true, timeLeftMs: 30000, maxMs: 30000 })).toBe(15);
    });

    it('should return minimum score (10) for correct answer with no time remaining', () => {
      expect(scoring.BLITZ({ correct: true, timeLeftMs: 0, maxMs: 30000 })).toBe(10);
    });

    it('should return proportional score based on time remaining', () => {
      // Half time remaining should give 12.5 points (10 + 5 * 0.5) -> rounded to 13
      expect(scoring.BLITZ({ correct: true, timeLeftMs: 15000, maxMs: 30000 })).toBe(13);
    });

    it('should handle edge cases with time clamping', () => {
      // More time than max should be clamped to 1
      expect(scoring.BLITZ({ correct: true, timeLeftMs: 40000, maxMs: 30000 })).toBe(15);
      
      // Negative time should be clamped to 0
      expect(scoring.BLITZ({ correct: true, timeLeftMs: -1000, maxMs: 30000 })).toBe(10);
    });

    it('should round scores correctly', () => {
      // 1/3 time remaining: 10 + 5 * (1/3) = 11.67 -> 12
      expect(scoring.BLITZ({ correct: true, timeLeftMs: 10000, maxMs: 30000 })).toBe(12);
    });
  });

  describe('FACT_MYTH scoring', () => {
    it('should return 0 for incorrect answers', () => {
      expect(scoring.FACT_MYTH({ correct: false, explained: false })).toBe(0);
      expect(scoring.FACT_MYTH({ correct: false, explained: true })).toBe(0);
    });

    it('should return 10 for correct answer without explanation', () => {
      expect(scoring.FACT_MYTH({ correct: true, explained: false })).toBe(10);
    });

    it('should return 15 for correct answer with explanation', () => {
      expect(scoring.FACT_MYTH({ correct: true, explained: true })).toBe(15);
    });
  });

  describe('TIMELINE scoring', () => {
    it('should return 0 for no correct positions', () => {
      expect(scoring.TIMELINE({ positionsRight: 0, fullCorrect: false })).toBe(0);
    });

    it('should return 5 points per correct position', () => {
      expect(scoring.TIMELINE({ positionsRight: 1, fullCorrect: false })).toBe(5);
      expect(scoring.TIMELINE({ positionsRight: 2, fullCorrect: false })).toBe(10);
      expect(scoring.TIMELINE({ positionsRight: 3, fullCorrect: false })).toBe(15);
    });

    it('should add 10 bonus points for full correct order', () => {
      expect(scoring.TIMELINE({ positionsRight: 3, fullCorrect: true })).toBe(25); // 3*5 + 10
    });

    it('should handle partial correct with full correct bonus', () => {
      expect(scoring.TIMELINE({ positionsRight: 2, fullCorrect: true })).toBe(20); // 2*5 + 10
    });
  });

  describe('ODD_ONE_OUT scoring', () => {
    it('should return 0 for incorrect answers', () => {
      expect(scoring.ODD_ONE_OUT({ correct: false, goodReason: false })).toBe(0);
      expect(scoring.ODD_ONE_OUT({ correct: false, goodReason: true })).toBe(0);
    });

    it('should return 10 for correct answer without good reason', () => {
      expect(scoring.ODD_ONE_OUT({ correct: true, goodReason: false })).toBe(10);
    });

    it('should return 15 for correct answer with good reason', () => {
      expect(scoring.ODD_ONE_OUT({ correct: true, goodReason: true })).toBe(15);
    });
  });

  describe('COMMON_LINK scoring', () => {
    it('should return 0 for incorrect answers', () => {
      expect(scoring.COMMON_LINK({ correct: false, usedHint: false })).toBe(0);
      expect(scoring.COMMON_LINK({ correct: false, usedHint: true })).toBe(-5);
    });

    it('should return 15 for correct answer without hint', () => {
      expect(scoring.COMMON_LINK({ correct: true, usedHint: false })).toBe(15);
    });

    it('should return 10 for correct answer with hint', () => {
      expect(scoring.COMMON_LINK({ correct: true, usedHint: true })).toBe(10);
    });
  });

  describe('GEOMAP scoring', () => {
    it('should return 15 points for distance <= 5km', () => {
      expect(scoring.GEOMAP({ distanceKm: 0, toleranceKm: 100 })).toBe(15);
      expect(scoring.GEOMAP({ distanceKm: 3, toleranceKm: 100 })).toBe(15);
      expect(scoring.GEOMAP({ distanceKm: 5, toleranceKm: 100 })).toBe(15);
    });

    it('should return 12 points for distance <= 25km', () => {
      expect(scoring.GEOMAP({ distanceKm: 6, toleranceKm: 100 })).toBe(12);
      expect(scoring.GEOMAP({ distanceKm: 15, toleranceKm: 100 })).toBe(12);
      expect(scoring.GEOMAP({ distanceKm: 25, toleranceKm: 100 })).toBe(12);
    });

    it('should return 9 points for distance <= 100km', () => {
      expect(scoring.GEOMAP({ distanceKm: 26, toleranceKm: 100 })).toBe(9);
      expect(scoring.GEOMAP({ distanceKm: 50, toleranceKm: 100 })).toBe(9);
      expect(scoring.GEOMAP({ distanceKm: 100, toleranceKm: 100 })).toBe(9);
    });

    it('should return 6 points for distance <= 300km', () => {
      expect(scoring.GEOMAP({ distanceKm: 101, toleranceKm: 100 })).toBe(6);
      expect(scoring.GEOMAP({ distanceKm: 200, toleranceKm: 100 })).toBe(6);
      expect(scoring.GEOMAP({ distanceKm: 300, toleranceKm: 100 })).toBe(6);
    });

    it('should return 3 points for distance <= 1000km', () => {
      expect(scoring.GEOMAP({ distanceKm: 301, toleranceKm: 100 })).toBe(3);
      expect(scoring.GEOMAP({ distanceKm: 500, toleranceKm: 100 })).toBe(3);
      expect(scoring.GEOMAP({ distanceKm: 1000, toleranceKm: 100 })).toBe(3);
    });

    it('should return 0 points for distance > 1000km', () => {
      expect(scoring.GEOMAP({ distanceKm: 1001, toleranceKm: 100 })).toBe(0);
      expect(scoring.GEOMAP({ distanceKm: 5000, toleranceKm: 100 })).toBe(0);
      expect(scoring.GEOMAP({ distanceKm: 10000, toleranceKm: 100 })).toBe(0);
    });

    it('should ignore tolerance parameter', () => {
      // Tolerance should not affect scoring - only distance matters
      expect(scoring.GEOMAP({ distanceKm: 10, toleranceKm: 1 })).toBe(12);
      expect(scoring.GEOMAP({ distanceKm: 10, toleranceKm: 100 })).toBe(12);
      expect(scoring.GEOMAP({ distanceKm: 10, toleranceKm: 1000 })).toBe(12);
    });
  });

  describe('FINAL scoring', () => {
    it('should return positive wager for correct answers', () => {
      expect(scoring.FINAL({ correct: true, wager: 50 })).toBe(50);
      expect(scoring.FINAL({ correct: true, wager: 100 })).toBe(100);
      expect(scoring.FINAL({ correct: true, wager: 0 })).toBe(0);
    });

    it('should return negative wager for incorrect answers', () => {
      expect(scoring.FINAL({ correct: false, wager: 50 })).toBe(-50);
      expect(scoring.FINAL({ correct: false, wager: 100 })).toBe(-100);
      expect(scoring.FINAL({ correct: false, wager: 0 })).toBe(-0);
    });

    it('should handle edge cases', () => {
      expect(scoring.FINAL({ correct: true, wager: -10 })).toBe(-10); // Negative wager
      expect(scoring.FINAL({ correct: false, wager: -10 })).toBe(10); // Negative wager, incorrect answer
    });
  });

  describe('MELODY scoring', () => {
    it('should return earlyBonus for incorrect answers', () => {
      expect(scoring.MELODY({ correct: false, earlyBonus: 0 })).toBe(0);
      expect(scoring.MELODY({ correct: false, earlyBonus: 5 })).toBe(5);
    });

    it('should return 10 for correct answer without early bonus', () => {
      expect(scoring.MELODY({ correct: true, earlyBonus: 0 })).toBe(10);
    });

    it('should add early bonus to correct answers', () => {
      expect(scoring.MELODY({ correct: true, earlyBonus: 2 })).toBe(12);
      expect(scoring.MELODY({ correct: true, earlyBonus: 5 })).toBe(15);
    });

    it('should clamp early bonus to maximum 5', () => {
      expect(scoring.MELODY({ correct: true, earlyBonus: 10 })).toBe(15); // 10 + 5 (clamped)
      expect(scoring.MELODY({ correct: true, earlyBonus: 100 })).toBe(15); // 10 + 5 (clamped)
    });

    it('should clamp early bonus to minimum 0', () => {
      expect(scoring.MELODY({ correct: true, earlyBonus: -5 })).toBe(10); // 10 + 0 (clamped)
      expect(scoring.MELODY({ correct: true, earlyBonus: -100 })).toBe(10); // 10 + 0 (clamped)
    });
  });

  describe('SCENE scoring', () => {
    it('should return negative wrong penalty for incorrect answers', () => {
      expect(scoring.SCENE({ correct: false, speedBonus: 0, wrongPenalty: 5 })).toBe(-5);
      expect(scoring.SCENE({ correct: false, speedBonus: 10, wrongPenalty: 3 })).toBe(-3);
    });

    it('should return 10 + speed bonus for correct answers', () => {
      expect(scoring.SCENE({ correct: true, speedBonus: 0, wrongPenalty: 5 })).toBe(10);
      expect(scoring.SCENE({ correct: true, speedBonus: 3, wrongPenalty: 5 })).toBe(13);
      expect(scoring.SCENE({ correct: true, speedBonus: 10, wrongPenalty: 5 })).toBe(20);
    });

    it('should handle edge cases', () => {
      expect(scoring.SCENE({ correct: true, speedBonus: -5, wrongPenalty: 0 })).toBe(5); // 10 + (-5)
      expect(scoring.SCENE({ correct: false, speedBonus: 10, wrongPenalty: 0 })).toBe(-0); // -0
    });
  });

  describe('scoring edge cases and error handling', () => {
    it('should handle extreme values for BLITZ scoring', () => {
      // Test with very large numbers
      expect(scoring.BLITZ({ correct: true, timeLeftMs: Number.MAX_SAFE_INTEGER, maxMs: 30000 })).toBe(15);
      expect(scoring.BLITZ({ correct: true, timeLeftMs: 0, maxMs: Number.MAX_SAFE_INTEGER })).toBe(10);
      
      // Test with very small numbers
      expect(scoring.BLITZ({ correct: true, timeLeftMs: 1, maxMs: 30000 })).toBe(10);
      expect(scoring.BLITZ({ correct: true, timeLeftMs: 0.1, maxMs: 30000 })).toBe(10);
    });

    it('should handle extreme values for GEOMAP scoring', () => {
      // Test with very large distances
      expect(scoring.GEOMAP({ distanceKm: Number.MAX_SAFE_INTEGER, toleranceKm: 100 })).toBe(0);
      expect(scoring.GEOMAP({ distanceKm: 10000, toleranceKm: 100 })).toBe(0);
      
      // Test with negative distances (should be handled gracefully)
      expect(scoring.GEOMAP({ distanceKm: -100, toleranceKm: 100 })).toBe(15); // Negative distance <= 5
      expect(scoring.GEOMAP({ distanceKm: -1000, toleranceKm: 100 })).toBe(15); // Negative distance <= 5
    });

    it('should handle extreme values for FINAL scoring', () => {
      // Test with very large wagers
      expect(scoring.FINAL({ correct: true, wager: Number.MAX_SAFE_INTEGER })).toBe(Number.MAX_SAFE_INTEGER);
      expect(scoring.FINAL({ correct: false, wager: Number.MAX_SAFE_INTEGER })).toBe(-Number.MAX_SAFE_INTEGER);
      
      // Test with very small wagers
      expect(scoring.FINAL({ correct: true, wager: 0.1 })).toBe(0.1);
      expect(scoring.FINAL({ correct: false, wager: 0.1 })).toBe(-0.1);
    });

    it('should handle extreme values for MELODY scoring', () => {
      // Test with very large early bonus values
      expect(scoring.MELODY({ correct: true, earlyBonus: Number.MAX_SAFE_INTEGER })).toBe(15); // Clamped to 5
      expect(scoring.MELODY({ correct: true, earlyBonus: -Number.MAX_SAFE_INTEGER })).toBe(10); // Clamped to 0
      
      // Test with decimal early bonus values
      expect(scoring.MELODY({ correct: true, earlyBonus: 2.7 })).toBe(13); // 10 + 3 (rounded from 2.7)
      expect(scoring.MELODY({ correct: true, earlyBonus: 3.2 })).toBe(13); // 10 + 3 (rounded from 3.2)
    });

    it('should handle extreme values for SCENE scoring', () => {
      // Test with very large speed bonus and wrong penalty values
      expect(scoring.SCENE({ correct: true, speedBonus: Number.MAX_SAFE_INTEGER, wrongPenalty: 0 })).toBe(Number.MAX_SAFE_INTEGER + 10);
      expect(scoring.SCENE({ correct: false, speedBonus: 0, wrongPenalty: Number.MAX_SAFE_INTEGER })).toBe(-Number.MAX_SAFE_INTEGER);
      
      // Test with negative values
      expect(scoring.SCENE({ correct: true, speedBonus: -100, wrongPenalty: 0 })).toBe(-90); // 10 + (-100)
      expect(scoring.SCENE({ correct: false, speedBonus: 0, wrongPenalty: -50 })).toBe(50); // -(-50)
    });

    it('should handle decimal values correctly', () => {
      // Test decimal time values for BLITZ
      expect(scoring.BLITZ({ correct: true, timeLeftMs: 15000.5, maxMs: 30000 })).toBe(13);
      expect(scoring.BLITZ({ correct: true, timeLeftMs: 15000.7, maxMs: 30000 })).toBe(13);
      
      // Test decimal distance values for GEOMAP
      expect(scoring.GEOMAP({ distanceKm: 5.1, toleranceKm: 100 })).toBe(12); // 5.1 > 5, so next tier
      expect(scoring.GEOMAP({ distanceKm: 4.9, toleranceKm: 100 })).toBe(15); // 4.9 <= 5, so top tier
    });

    it('should handle zero values correctly', () => {
      // All scoring functions should handle zero values gracefully
      expect(scoring.BLITZ({ correct: true, timeLeftMs: 0, maxMs: 1 })).toBe(10); // 0/1 = 0, so 10 + 0 = 10
      expect(scoring.GEOMAP({ distanceKm: 0, toleranceKm: 0 })).toBe(15);
      expect(scoring.FINAL({ correct: true, wager: 0 })).toBe(0);
      expect(scoring.MELODY({ correct: true, earlyBonus: 0 })).toBe(10);
      expect(scoring.SCENE({ correct: true, speedBonus: 0, wrongPenalty: 0 })).toBe(10);
    });
  });

  describe('scoring consistency and mathematical properties', () => {
    it('should maintain monotonicity for BLITZ scoring', () => {
      // More time remaining should always give equal or higher score
      const maxMs = 30000;
      const scores = [];
      for (let timeLeft = 0; timeLeft <= maxMs; timeLeft += 1000) {
        scores.push(scoring.BLITZ({ correct: true, timeLeftMs: timeLeft, maxMs }));
      }
      
      // Check that scores are non-decreasing
      for (let i = 1; i < scores.length; i++) {
        expect(scores[i]).toBeGreaterThanOrEqual(scores[i - 1]);
      }
    });

    it('should maintain monotonicity for GEOMAP scoring', () => {
      // Closer distances should always give equal or higher scores
      const scores = [];
      for (let distance = 0; distance <= 2000; distance += 10) {
        scores.push(scoring.GEOMAP({ distanceKm: distance, toleranceKm: 100 }));
      }
      
      // Check that scores are non-increasing
      for (let i = 1; i < scores.length; i++) {
        expect(scores[i]).toBeLessThanOrEqual(scores[i - 1]);
      }
    });

    it('should have correct score ranges', () => {
      // BLITZ: 0-15
      expect(scoring.BLITZ({ correct: false, timeLeftMs: 1000, maxMs: 30000 })).toBe(0);
      expect(scoring.BLITZ({ correct: true, timeLeftMs: 30000, maxMs: 30000 })).toBe(15);
      
      // FACT_MYTH: 0-15
      expect(scoring.FACT_MYTH({ correct: false, explained: false })).toBe(0);
      expect(scoring.FACT_MYTH({ correct: true, explained: true })).toBe(15);
      
      // TIMELINE: 0-25 (assuming max 3 positions)
      expect(scoring.TIMELINE({ positionsRight: 0, fullCorrect: false })).toBe(0);
      expect(scoring.TIMELINE({ positionsRight: 3, fullCorrect: true })).toBe(25);
      
      // ODD_ONE_OUT: 0-15
      expect(scoring.ODD_ONE_OUT({ correct: false, goodReason: false })).toBe(0);
      expect(scoring.ODD_ONE_OUT({ correct: true, goodReason: true })).toBe(15);
      
      // COMMON_LINK: -5 to 15
      expect(scoring.COMMON_LINK({ correct: false, usedHint: true })).toBe(-5);
      expect(scoring.COMMON_LINK({ correct: true, usedHint: false })).toBe(15);
      
      // GEOMAP: 0-15
      expect(scoring.GEOMAP({ distanceKm: 2000, toleranceKm: 100 })).toBe(0);
      expect(scoring.GEOMAP({ distanceKm: 0, toleranceKm: 100 })).toBe(15);
      
      // MELODY: 0-15
      expect(scoring.MELODY({ correct: false, earlyBonus: 0 })).toBe(0);
      expect(scoring.MELODY({ correct: true, earlyBonus: 5 })).toBe(15);
      
      // SCENE: -infinity to +infinity (no bounds)
      // FINAL: -infinity to +infinity (no bounds)
    });
  });
});
