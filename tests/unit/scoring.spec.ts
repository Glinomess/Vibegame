import { describe, it, expect, beforeEach } from 'vitest';
import { scoring } from '../../src/utils/scoring';
import { scoreAnswer } from '../../server/src/scoring';

describe('Scoring Unit Tests', () => {
  describe('Client-side scoring utilities', () => {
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

      it('should handle extreme values', () => {
        // Very large numbers
        expect(scoring.BLITZ({ correct: true, timeLeftMs: Number.MAX_SAFE_INTEGER, maxMs: 30000 })).toBe(15);
        expect(scoring.BLITZ({ correct: true, timeLeftMs: 0, maxMs: Number.MAX_SAFE_INTEGER })).toBe(10);
        
        // Very small numbers
        expect(scoring.BLITZ({ correct: true, timeLeftMs: 1, maxMs: 30000 })).toBe(10);
        expect(scoring.BLITZ({ correct: true, timeLeftMs: 0.1, maxMs: 30000 })).toBe(10);
      });

      it('should maintain monotonicity', () => {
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

      it('should maintain monotonicity', () => {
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
  });

  describe('Server-side scoring function', () => {
    describe('BLITZ scoring', () => {
      it('should score correct answer with speed bonus', () => {
        const result = scoreAnswer(
          'BLITZ',
          { options: ['A', 'B', 'C'], answerIndex: 0, durationMs: 30000 },
          { optionIndex: 0 },
          { elapsedMs: 0, totalMs: 30000 }
        );
        expect(result.correct).toBe(true);
        expect(result.scoreDelta).toBe(15); // 10 + 5 (full speed bonus)
      });

      it('should score incorrect answer as 0', () => {
        const result = scoreAnswer(
          'BLITZ',
          { options: ['A', 'B', 'C'], answerIndex: 0, durationMs: 30000 },
          { optionIndex: 1 },
          { elapsedMs: 0, totalMs: 30000 }
        );
        expect(result.correct).toBe(false);
        expect(result.scoreDelta).toBe(0);
      });

      it('should handle text-based submissions', () => {
        const result = scoreAnswer(
          'BLITZ',
          { options: ['Option A', 'Option B', 'Option C'], answerIndex: 1, durationMs: 30000 },
          { answer: 'Option B' },
          { elapsedMs: 15000, totalMs: 30000 }
        );
        expect(result.correct).toBe(true);
        expect(result.scoreDelta).toBe(13); // 10 + 3 (half speed bonus rounded up)
      });

      it('should handle case-insensitive text matching', () => {
        const result = scoreAnswer(
          'BLITZ',
          { options: ['Option A', 'Option B', 'Option C'], answerIndex: 1, durationMs: 30000 },
          { answer: 'option b' },
          { elapsedMs: 0, totalMs: 30000 }
        );
        expect(result.correct).toBe(true);
        expect(result.scoreDelta).toBe(15);
      });

      it('should handle invalid submissions', () => {
        const result = scoreAnswer(
          'BLITZ',
          { options: ['A', 'B', 'C'], answerIndex: 0, durationMs: 30000 },
          { optionIndex: -1 },
          { elapsedMs: 0, totalMs: 30000 }
        );
        expect(result.correct).toBe(false);
        expect(result.scoreDelta).toBe(0);
      });
    });

    describe('FACT_MYTH scoring', () => {
      it('should score correct fact with explanation bonus', () => {
        const result = scoreAnswer(
          'FACT_MYTH',
          { isFact: true },
          { value: true, explained: true }
        );
        expect(result.correct).toBe(true);
        expect(result.scoreDelta).toBe(15); // 10 + 5 (explanation bonus)
      });

      it('should score correct fact without explanation', () => {
        const result = scoreAnswer(
          'FACT_MYTH',
          { isFact: true },
          { value: true, explained: false }
        );
        expect(result.correct).toBe(true);
        expect(result.scoreDelta).toBe(10);
      });

      it('should score incorrect answer as 0', () => {
        const result = scoreAnswer(
          'FACT_MYTH',
          { isFact: true },
          { value: false }
        );
        expect(result.correct).toBe(false);
        expect(result.scoreDelta).toBe(0);
      });

      it('should handle string boolean values', () => {
        const result = scoreAnswer(
          'FACT_MYTH',
          { isFact: true },
          { choice: 'true', explanation: 'yes' }
        );
        expect(result.correct).toBe(true);
        expect(result.scoreDelta).toBe(15);
      });
    });

    describe('TIMELINE scoring', () => {
      it('should score perfect timeline order', () => {
        const result = scoreAnswer(
          'TIMELINE',
          { items: [{ id: 'a', year: 1900 }, { id: 'b', year: 1950 }, { id: 'c', year: 2000 }] },
          { order: ['a', 'b', 'c'] }
        );
        expect(result.correct).toBe(true);
        expect(result.scoreDelta).toBe(25); // 3*5 + 10 (perfect bonus)
      });

      it('should score partial timeline order', () => {
        const result = scoreAnswer(
          'TIMELINE',
          { items: [{ id: 'a', year: 1900 }, { id: 'b', year: 1950 }, { id: 'c', year: 2000 }] },
          { order: ['a', 'c', 'b'] }
        );
        expect(result.correct).toBe(true);
        expect(result.scoreDelta).toBe(5); // 1*5 (only first item correct)
      });

      it('should score no correct positions as 0', () => {
        const result = scoreAnswer(
          'TIMELINE',
          { items: [{ id: 'a', year: 1900 }, { id: 'b', year: 1950 }] },
          { order: ['b', 'a'] }
        );
        expect(result.correct).toBe(false);
        expect(result.scoreDelta).toBe(0);
      });
    });

    describe('ODD_ONE_OUT scoring', () => {
      it('should score correct selection with explanation', () => {
        const result = scoreAnswer(
          'ODD_ONE_OUT',
          { options: [
            { type: 'text', value: 'A', isCorrect: false },
            { type: 'text', value: 'B', isCorrect: false },
            { type: 'text', value: 'C', isCorrect: true },
            { type: 'text', value: 'D', isCorrect: false }
          ] },
          { selectedOption: 2, explanation: 'This is the odd one out', explained: true }
        );
        expect(result.correct).toBe(true);
        expect(result.scoreDelta).toBe(15); // 10 + 5 (explanation bonus)
      });

      it('should score correct selection without explanation', () => {
        const result = scoreAnswer(
          'ODD_ONE_OUT',
          { options: [
            { type: 'text', value: 'A', isCorrect: false },
            { type: 'text', value: 'B', isCorrect: false },
            { type: 'text', value: 'C', isCorrect: true },
            { type: 'text', value: 'D', isCorrect: false }
          ] },
          { selectedOption: 2, explained: false }
        );
        expect(result.correct).toBe(true);
        expect(result.scoreDelta).toBe(10);
      });

      it('should score incorrect selection as 0', () => {
        const result = scoreAnswer(
          'ODD_ONE_OUT',
          { options: [
            { type: 'text', value: 'A', isCorrect: false },
            { type: 'text', value: 'B', isCorrect: false },
            { type: 'text', value: 'C', isCorrect: true },
            { type: 'text', value: 'D', isCorrect: false }
          ] },
          { selectedOption: 1 }
        );
        expect(result.correct).toBe(false);
        expect(result.scoreDelta).toBe(0);
      });
    });

    describe('COMMON_LINK scoring', () => {
      it('should score correct answer without hint', () => {
        const result = scoreAnswer(
          'COMMON_LINK',
          { answer: 'correct answer', synonyms: ['synonym1', 'synonym2'] },
          { answer: 'correct answer', usedHint: false }
        );
        expect(result.correct).toBe(true);
        expect(result.scoreDelta).toBe(15);
      });

      it('should score correct answer with hint penalty', () => {
        const result = scoreAnswer(
          'COMMON_LINK',
          { answer: 'correct answer', synonyms: ['synonym1', 'synonym2'] },
          { answer: 'correct answer', usedHint: true }
        );
        expect(result.correct).toBe(true);
        expect(result.scoreDelta).toBe(10); // 15 - 5 (hint penalty)
      });

      it('should score incorrect answer as 0', () => {
        const result = scoreAnswer(
          'COMMON_LINK',
          { answer: 'correct answer', synonyms: ['synonym1', 'synonym2'] },
          { answer: 'wrong answer', usedHint: false }
        );
        expect(result.correct).toBe(false);
        expect(result.scoreDelta).toBe(0);
      });
    });

    describe('GEOMAP scoring', () => {
      it('should score perfect distance (0km)', () => {
        const result = scoreAnswer(
          'GEOMAP',
          {},
          { distanceKm: 0 }
        );
        expect(result.correct).toBe(true);
        expect(result.scoreDelta).toBe(15);
      });

      it('should score close distance (5km)', () => {
        const result = scoreAnswer(
          'GEOMAP',
          {},
          { distanceKm: 5 }
        );
        expect(result.correct).toBe(true);
        expect(result.scoreDelta).toBe(15);
      });

      it('should score medium distance (50km)', () => {
        const result = scoreAnswer(
          'GEOMAP',
          {},
          { distanceKm: 50 }
        );
        expect(result.correct).toBe(true);
        expect(result.scoreDelta).toBe(9);
      });

      it('should score far distance (500km)', () => {
        const result = scoreAnswer(
          'GEOMAP',
          {},
          { distanceKm: 500 }
        );
        expect(result.correct).toBe(true);
        expect(result.scoreDelta).toBe(3);
      });

      it('should score very far distance (2000km)', () => {
        const result = scoreAnswer(
          'GEOMAP',
          {},
          { distanceKm: 2000 }
        );
        expect(result.correct).toBe(false);
        expect(result.scoreDelta).toBe(0);
      });
    });

    describe('FINAL scoring', () => {
      it('should handle betting phase', () => {
        const result = scoreAnswer(
          'FINAL',
          {},
          { phase: 'bet', wager: 100 }
        );
        expect(result.correct).toBe(true);
        expect(result.scoreDelta).toBe(0);
      });

      it('should score correct blitz answer in final round', () => {
        const result = scoreAnswer(
          'FINAL',
          { questionType: 'blitz', options: ['A', 'B', 'C'], answerIndex: 1 },
          { phase: 'answer', optionIndex: 1, wager: 50 }
        );
        expect(result.correct).toBe(true);
        expect(result.scoreDelta).toBe(50);
      });

      it('should score incorrect blitz answer in final round', () => {
        const result = scoreAnswer(
          'FINAL',
          { questionType: 'blitz', options: ['A', 'B', 'C'], answerIndex: 1 },
          { phase: 'answer', optionIndex: 0, wager: 50 }
        );
        expect(result.correct).toBe(false);
        expect(result.scoreDelta).toBe(-50);
      });

      it('should score correct fact/myth answer in final round', () => {
        const result = scoreAnswer(
          'FINAL',
          { questionType: 'factmyth', isFact: true },
          { phase: 'answer', value: true, wager: 75 }
        );
        expect(result.correct).toBe(true);
        expect(result.scoreDelta).toBe(75);
      });

      it('should score correct text answer in final round', () => {
        const result = scoreAnswer(
          'FINAL',
          { questionType: 'text', answer: 'correct answer', synonyms: ['synonym'] },
          { phase: 'answer', answer: 'correct answer', wager: 100 }
        );
        expect(result.correct).toBe(true);
        expect(result.scoreDelta).toBe(100);
      });
    });

    describe('MELODY and SCENE scoring', () => {
      it('should score correct melody answer with speed bonus', () => {
        const result = scoreAnswer(
          'MELODY',
          { durationMs: 30000 },
          { correct: true },
          { elapsedMs: 0, totalMs: 30000 }
        );
        expect(result.correct).toBe(true);
        expect(result.scoreDelta).toBe(15); // 10 + 5 (full speed bonus)
      });

      it('should score correct scene answer with speed bonus', () => {
        const result = scoreAnswer(
          'SCENE',
          { durationMs: 30000 },
          { correct: true },
          { elapsedMs: 15000, totalMs: 30000 }
        );
        expect(result.correct).toBe(true);
        expect(result.scoreDelta).toBe(13); // 10 + 3 (half speed bonus rounded up)
      });

      it('should score incorrect media answers as 0', () => {
        const melodyResult = scoreAnswer('MELODY', {}, { correct: false });
        const sceneResult = scoreAnswer('SCENE', {}, { correct: false });
        
        expect(melodyResult.correct).toBe(false);
        expect(melodyResult.scoreDelta).toBe(0);
        expect(sceneResult.correct).toBe(false);
        expect(sceneResult.scoreDelta).toBe(0);
      });
    });

    describe('Edge cases and error handling', () => {
      it('should handle unknown round type', () => {
        const result = scoreAnswer('UNKNOWN', {}, {});
        expect(result.correct).toBe(false);
        expect(result.scoreDelta).toBe(0);
      });

      it('should handle null/undefined payloads', () => {
        const result = scoreAnswer('BLITZ', null, { optionIndex: 1 });
        expect(result.correct).toBe(false);
        expect(result.scoreDelta).toBe(0);
      });

      it('should handle malformed submissions', () => {
        const result = scoreAnswer('BLITZ', { options: ['A', 'B'], answerIndex: 0 }, {});
        expect(result.correct).toBe(false);
        expect(result.scoreDelta).toBe(0);
      });

      it('should handle extreme time values', () => {
        const result = scoreAnswer(
          'BLITZ',
          { options: ['A', 'B'], answerIndex: 0, durationMs: 0 },
          { optionIndex: 0 },
          { elapsedMs: 0, totalMs: 0 }
        );
        expect(result.correct).toBe(true);
        expect(result.scoreDelta).toBe(10); // Base score only
      });

      it('should handle very large wagers', () => {
        const result = scoreAnswer(
          'FINAL',
          { questionType: 'blitz', options: ['A', 'B'], answerIndex: 0 },
          { phase: 'answer', optionIndex: 0, wager: Number.MAX_SAFE_INTEGER }
        );
        expect(result.correct).toBe(true);
        expect(result.scoreDelta).toBe(Number.MAX_SAFE_INTEGER);
      });
    });

    describe('Data coercion and validation', () => {
      it('should coerce string numbers to numbers', () => {
        const result = scoreAnswer(
          'BLITZ',
          { options: ['A', 'B'], answerIndex: '0', durationMs: '30000' },
          { optionIndex: 0 }, // Use number, not string
          { elapsedMs: '0', totalMs: '30000' }
        );
        expect(result.correct).toBe(true);
        expect(result.scoreDelta).toBe(15);
      });

      it('should coerce string booleans to booleans', () => {
        const result = scoreAnswer(
          'FACT_MYTH',
          { isFact: 'true' },
          { value: 'true', explained: 'yes' }
        );
        expect(result.correct).toBe(true);
        expect(result.scoreDelta).toBe(15);
      });

      it('should handle invalid number coercion', () => {
        const result = scoreAnswer(
          'BLITZ',
          { options: ['A', 'B'], answerIndex: 'invalid', durationMs: 'invalid' },
          { optionIndex: 'invalid' },
          { elapsedMs: 'invalid', totalMs: 'invalid' }
        );
        expect(result.correct).toBe(false);
        expect(result.scoreDelta).toBe(0);
      });

      it('should handle array coercion', () => {
        const result = scoreAnswer(
          'TIMELINE',
          { items: 'not-an-array' },
          { order: 'not-an-array' }
        );
        expect(result.correct).toBe(false);
        expect(result.scoreDelta).toBe(0);
      });
    });
  });
});
