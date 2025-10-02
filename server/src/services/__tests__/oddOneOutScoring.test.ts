import { describe, it, expect, beforeEach } from 'vitest';
import { 
  scoreOddOneOutAnswer, 
  scoreOddOneOutAnswers, 
  calculateOddOneOutStatistics 
} from '../oddOneOutScoring.js';
import { OddOneOutQuestion, OddOneOutAnswer } from '../../../schemas/oddOneOut.js';

describe('Odd One Out Scoring Service', () => {
  let sampleQuestion: OddOneOutQuestion;
  let sampleAnswer: OddOneOutAnswer;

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

    sampleAnswer = {
      selectedOption: 2, // Correct answer (Carrot)
      clientTime: Date.now() - 5000, // 5 seconds ago
      responseTime: 5000,
      confidence: 4
    };
  });

  describe('scoreOddOneOutAnswer', () => {
    it('should score correct answers with base score', () => {
      const result = scoreOddOneOutAnswer(sampleQuestion, sampleAnswer);
      
      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBeGreaterThan(0);
      expect(result.baseScore).toBeGreaterThan(0);
      expect(result.timeBonus).toBeGreaterThanOrEqual(0);
      expect(result.penalty).toBe(0);
    });

    it('should score incorrect answers with penalty', () => {
      const incorrectAnswer: OddOneOutAnswer = {
        ...sampleAnswer,
        selectedOption: 0 // Wrong answer (Apple)
      };

      const result = scoreOddOneOutAnswer(sampleQuestion, incorrectAnswer);
      
      expect(result.correct).toBe(false);
      expect(result.scoreDelta).toBeLessThanOrEqual(0);
      expect(result.penalty).toBe(0); // Default penalty is 0
    });

    it('should apply time bonus for quick correct answers', () => {
      const quickAnswer: OddOneOutAnswer = {
        ...sampleAnswer,
        responseTime: 2000 // Very quick answer
      };

      const result = scoreOddOneOutAnswer(sampleQuestion, quickAnswer, {
        timeBonusEnabled: true,
        totalTime: 30000
      });
      
      expect(result.correct).toBe(true);
      expect(result.timeBonus).toBeGreaterThan(0);
    });

    it('should not apply time bonus when disabled', () => {
      const result = scoreOddOneOutAnswer(sampleQuestion, sampleAnswer, {
        timeBonusEnabled: false
      });
      
      expect(result.correct).toBe(true);
      expect(result.timeBonus).toBe(0);
    });

    it('should apply confidence bonus for high confidence', () => {
      const highConfidenceAnswer: OddOneOutAnswer = {
        ...sampleAnswer,
        confidence: 5
      };

      const result = scoreOddOneOutAnswer(sampleQuestion, highConfidenceAnswer);
      
      expect(result.correct).toBe(true);
      expect(result.scoreDelta).toBeGreaterThan(result.baseScore);
    });

    it('should apply difficulty multiplier', () => {
      const easyQuestion = { ...sampleQuestion, difficulty: 1 };
      const hardQuestion = { ...sampleQuestion, difficulty: 5 };

      const easyResult = scoreOddOneOutAnswer(easyQuestion, sampleAnswer);
      const hardResult = scoreOddOneOutAnswer(hardQuestion, sampleAnswer);
      
      expect(easyResult.baseScore).toBeLessThan(hardResult.baseScore);
    });

    it('should handle custom scoring options', () => {
      const result = scoreOddOneOutAnswer(sampleQuestion, sampleAnswer, {
        baseScore: 200,
        penalty: 50,
        timeBonusMultiplier: 2
      });
      
      expect(result.baseScore).toBe(200);
      expect(result.penalty).toBe(0); // Correct answer, no penalty
    });

    it('should create proper explanation', () => {
      const result = scoreOddOneOutAnswer(sampleQuestion, sampleAnswer);
      
      expect(result.explanation).toContain('Correct!');
      expect(result.explanation).toContain('Base score:');
      expect(result.explanation).toContain('Carrot is a vegetable');
    });

    it('should handle invalid question structure', () => {
      const invalidQuestion = {
        question: "Test",
        options: [] // Invalid: no options
      };

      const result = scoreOddOneOutAnswer(invalidQuestion, sampleAnswer);
      
      expect(result.correct).toBe(false);
      expect(result.scoreDelta).toBe(0);
      expect(result.explanation).toBe('Invalid question structure');
    });

    it('should handle invalid answer structure', () => {
      const invalidAnswer = {
        selectedOption: 'invalid' // Should be number
      };

      const result = scoreOddOneOutAnswer(sampleQuestion, invalidAnswer);
      
      expect(result.correct).toBe(false);
      expect(result.scoreDelta).toBe(0);
      expect(result.explanation).toBe('Invalid answer structure');
    });
  });

  describe('scoreOddOneOutAnswers', () => {
    it('should score multiple answers correctly', () => {
      const questions = [sampleQuestion, sampleQuestion];
      const answers = [sampleAnswer, { ...sampleAnswer, selectedOption: 0 }]; // One correct, one incorrect

      const results = scoreOddOneOutAnswers(questions, answers);
      
      expect(results).toHaveLength(2);
      expect(results[0].correct).toBe(true);
      expect(results[1].correct).toBe(false);
    });

    it('should throw error for mismatched arrays', () => {
      const questions = [sampleQuestion];
      const answers = [sampleAnswer, sampleAnswer];

      expect(() => {
        scoreOddOneOutAnswers(questions, answers);
      }).toThrow('Number of questions must match number of answers');
    });
  });

  describe('calculateOddOneOutStatistics', () => {
    it('should calculate correct statistics', () => {
      const results = [
        { correct: true, scoreDelta: 100, responseTime: 5000, timeBonus: 10 } as any,
        { correct: true, scoreDelta: 120, responseTime: 3000, timeBonus: 20 } as any,
        { correct: false, scoreDelta: 0, responseTime: 8000, timeBonus: 0 } as any,
        { correct: true, scoreDelta: 90, responseTime: 6000, timeBonus: 5 } as any
      ];

      const stats = calculateOddOneOutStatistics(results);
      
      expect(stats.total).toBe(4);
      expect(stats.correct).toBe(3);
      expect(stats.accuracy).toBe(0.75);
      expect(stats.totalScore).toBe(310);
      expect(stats.averageScore).toBe(77.5);
      expect(stats.averageResponseTime).toBe(5500);
      expect(stats.averageTimeBonus).toBe(11.67);
      expect(stats.timeBonusCount).toBe(3);
    });

    it('should handle empty results', () => {
      const stats = calculateOddOneOutStatistics([]);
      
      expect(stats.total).toBe(0);
      expect(stats.correct).toBe(0);
      expect(stats.accuracy).toBe(0);
      expect(stats.totalScore).toBe(0);
      expect(stats.averageScore).toBe(0);
      expect(stats.averageResponseTime).toBe(0);
    });
  });

  describe('Edge cases', () => {
    it('should handle question with no correct answer', () => {
      const invalidQuestion = {
        ...sampleQuestion,
        options: sampleQuestion.options.map(opt => ({ ...opt, isCorrect: false }))
      };

      const result = scoreOddOneOutAnswer(invalidQuestion, sampleAnswer);
      
      expect(result.correct).toBe(false);
      expect(result.scoreDelta).toBe(0);
      expect(result.explanation).toBe('Invalid question structure');
    });

    it('should handle answer with invalid selected option', () => {
      const invalidAnswer = {
        ...sampleAnswer,
        selectedOption: 10 // Out of range
      };

      const result = scoreOddOneOutAnswer(sampleQuestion, invalidAnswer);
      
      expect(result.correct).toBe(false);
      expect(result.scoreDelta).toBe(0);
      expect(result.explanation).toBe('Invalid answer structure');
    });

    it('should handle negative response time', () => {
      const invalidAnswer = {
        ...sampleAnswer,
        responseTime: -1000
      };

      const result = scoreOddOneOutAnswer(sampleQuestion, invalidAnswer);
      
      expect(result.correct).toBe(false);
      expect(result.scoreDelta).toBe(0);
      expect(result.explanation).toBe('Invalid answer structure');
    });

    it('should handle zero total time', () => {
      const result = scoreOddOneOutAnswer(sampleQuestion, sampleAnswer, {
        totalTime: 0
      });
      
      expect(result.timeBonus).toBe(0);
    });
  });
});
