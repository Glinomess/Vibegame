import { describe, it, expect } from 'vitest';
import { scoreAnswer } from '../src/scoring';

describe('scoreAnswer (server/src/scoring.ts)', () => {
  const blitzPayload = {
    prompt: 'Capital of Kazakhstan?',
    options: ['Astana', 'Almaty', 'Karaganda'],
    answerIndex: 0,
    answer: 'Astana',
    durationMs: 30000,
  };

  it('scores BLITZ correct fast', () => {
    const result = scoreAnswer('BLITZ', blitzPayload, { optionIndex: 0 }, { elapsedMs: 1000, totalMs: 30000 });
    expect(result.correct).toBe(true);
    expect(result.scoreDelta).toBeGreaterThan(10);
  });

  it('scores BLITZ incorrect as zero', () => {
    const result = scoreAnswer('BLITZ', blitzPayload, { optionIndex: 2 }, { elapsedMs: 1000, totalMs: 30000 });
    expect(result).toEqual({ correct: false, scoreDelta: 0 });
  });

  it('scores MELODY with speed bonus', () => {
    const result = scoreAnswer(
      'MELODY',
      { durationMs: 7000 },
      { correct: true },
      { elapsedMs: 1000, totalMs: 7000 },
    );
    expect(result.correct).toBe(true);
    expect(result.scoreDelta).toBeGreaterThan(10);
  });

  it('scores FACT_MYTH with explanation bonus', () => {
    const payload = {
      statement: 'Lightning never strikes the same place twice.',
      isFact: false,
      factLabel: 'Fact',
      mythLabel: 'Myth',
      durationMs: 45000,
    };
    const result = scoreAnswer(
      'FACT_MYTH',
      payload,
      { value: false, explanation: 'Tall buildings are hit often.' },
      { elapsedMs: 5000, totalMs: 45000 },
    );
    expect(result.correct).toBe(true);
    expect(result.scoreDelta).toBe(15);
  });

  it('scores TIMELINE perfect order with bonus', () => {
    const payload = {
      prompt: 'Space exploration milestones',
      items: [
        { id: 'sputnik', label: 'Sputnik 1', year: 1957 },
        { id: 'gagarin', label: 'First human in space', year: 1961 },
        { id: 'apollo', label: 'Apollo 11 landing', year: 1969 },
      ],
      durationMs: 90000,
    };
    const result = scoreAnswer(
      'TIMELINE',
      payload,
      { order: ['sputnik', 'gagarin', 'apollo'] },
      { elapsedMs: 20000, totalMs: 90000 },
    );
    expect(result.correct).toBe(true);
    expect(result.scoreDelta).toBe(3 * 5 + 10);
  });

  describe('FINAL round scoring', () => {
    const blitzFinalPayload = {
      questionType: 'blitz',
      prompt: 'What is the capital of France?',
      options: ['London', 'Paris', 'Berlin', 'Madrid'],
      answerIndex: 1,
      explanation: 'Paris is the capital of France',
    };

    const factMythFinalPayload = {
      questionType: 'factmyth',
      statement: 'The Great Wall of China is visible from space',
      isFact: false,
      explanation: 'This is a common myth',
    };

    const textFinalPayload = {
      questionType: 'text',
      prompt: 'What is the largest planet in our solar system?',
      answer: 'Jupiter',
      synonyms: ['Юпитер'],
      explanation: 'Jupiter is the largest planet',
    };

    it('handles betting phase with zero score delta', () => {
      const result = scoreAnswer('FINAL', blitzFinalPayload, { wager: 50, phase: 'bet' });
      expect(result).toEqual({ correct: true, scoreDelta: 0 });
    });

    it('scores blitz final correct with wager', () => {
      const result = scoreAnswer('FINAL', blitzFinalPayload, { 
        wager: 50, 
        phase: 'answer', 
        optionIndex: 1 
      });
      expect(result).toEqual({ correct: true, scoreDelta: 50 });
    });

    it('scores blitz final incorrect with negative wager', () => {
      const result = scoreAnswer('FINAL', blitzFinalPayload, { 
        wager: 30, 
        phase: 'answer', 
        optionIndex: 0 
      });
      expect(result).toEqual({ correct: false, scoreDelta: -30 });
    });

    it('scores fact/myth final correct with wager', () => {
      const result = scoreAnswer('FINAL', factMythFinalPayload, { 
        wager: 25, 
        phase: 'answer', 
        value: false 
      });
      expect(result).toEqual({ correct: true, scoreDelta: 25 });
    });

    it('scores fact/myth final incorrect with negative wager', () => {
      const result = scoreAnswer('FINAL', factMythFinalPayload, { 
        wager: 40, 
        phase: 'answer', 
        value: true 
      });
      expect(result).toEqual({ correct: false, scoreDelta: -40 });
    });

    it('scores text final correct with wager', () => {
      const result = scoreAnswer('FINAL', textFinalPayload, { 
        wager: 60, 
        phase: 'answer', 
        answer: 'Jupiter' 
      });
      expect(result).toEqual({ correct: true, scoreDelta: 60 });
    });

    it('scores text final with synonym correct', () => {
      const result = scoreAnswer('FINAL', textFinalPayload, { 
        wager: 35, 
        phase: 'answer', 
        answer: 'Юпитер' 
      });
      expect(result).toEqual({ correct: true, scoreDelta: 35 });
    });

    it('scores text final incorrect with negative wager', () => {
      const result = scoreAnswer('FINAL', textFinalPayload, { 
        wager: 20, 
        phase: 'answer', 
        answer: 'Saturn' 
      });
      expect(result).toEqual({ correct: false, scoreDelta: -20 });
    });

    it('handles empty text answer as incorrect', () => {
      const result = scoreAnswer('FINAL', textFinalPayload, { 
        wager: 15, 
        phase: 'answer', 
        answer: '' 
      });
      expect(result).toEqual({ correct: false, scoreDelta: -15 });
    });

    it('handles missing wager as zero', () => {
      const result = scoreAnswer('FINAL', blitzFinalPayload, { 
        phase: 'answer', 
        optionIndex: 1 
      });
      expect(result).toEqual({ correct: true, scoreDelta: 0 });
    });
  });

  describe('GEOMAP scoring', () => {
    it('scores GeoMap distance tiers correctly', () => {
      // ≤5 km: 15 points
      expect(scoreAnswer('GEOMAP', null, { distanceKm: 0 })).toEqual({ correct: true, scoreDelta: 15 });
      expect(scoreAnswer('GEOMAP', null, { distanceKm: 3 })).toEqual({ correct: true, scoreDelta: 15 });
      expect(scoreAnswer('GEOMAP', null, { distanceKm: 5 })).toEqual({ correct: true, scoreDelta: 15 });
      
      // ≤25 km: 12 points
      expect(scoreAnswer('GEOMAP', null, { distanceKm: 10 })).toEqual({ correct: true, scoreDelta: 12 });
      expect(scoreAnswer('GEOMAP', null, { distanceKm: 25 })).toEqual({ correct: true, scoreDelta: 12 });
      
      // ≤100 km: 9 points
      expect(scoreAnswer('GEOMAP', null, { distanceKm: 50 })).toEqual({ correct: true, scoreDelta: 9 });
      expect(scoreAnswer('GEOMAP', null, { distanceKm: 100 })).toEqual({ correct: true, scoreDelta: 9 });
      
      // ≤300 km: 6 points
      expect(scoreAnswer('GEOMAP', null, { distanceKm: 200 })).toEqual({ correct: true, scoreDelta: 6 });
      expect(scoreAnswer('GEOMAP', null, { distanceKm: 300 })).toEqual({ correct: true, scoreDelta: 6 });
      
      // ≤1000 km: 3 points
      expect(scoreAnswer('GEOMAP', null, { distanceKm: 500 })).toEqual({ correct: true, scoreDelta: 3 });
      expect(scoreAnswer('GEOMAP', null, { distanceKm: 1000 })).toEqual({ correct: true, scoreDelta: 3 });
      
      // >1000 km: 0 points
      expect(scoreAnswer('GEOMAP', null, { distanceKm: 1500 })).toEqual({ correct: false, scoreDelta: 0 });
      expect(scoreAnswer('GEOMAP', null, { distanceKm: 5000 })).toEqual({ correct: false, scoreDelta: 0 });
    });

    it('handles edge cases for GeoMap scoring', () => {
      // Test exact boundary values
      expect(scoreAnswer('GEOMAP', null, { distanceKm: 5.1 })).toEqual({ correct: true, scoreDelta: 12 });
      expect(scoreAnswer('GEOMAP', null, { distanceKm: 25.1 })).toEqual({ correct: true, scoreDelta: 9 });
      expect(scoreAnswer('GEOMAP', null, { distanceKm: 100.1 })).toEqual({ correct: true, scoreDelta: 6 });
      expect(scoreAnswer('GEOMAP', null, { distanceKm: 300.1 })).toEqual({ correct: true, scoreDelta: 3 });
      expect(scoreAnswer('GEOMAP', null, { distanceKm: 1000.1 })).toEqual({ correct: false, scoreDelta: 0 });
    });

    it('handles invalid distance values', () => {
      // Negative distance should be treated as very far
      expect(scoreAnswer('GEOMAP', null, { distanceKm: -1 })).toEqual({ correct: false, scoreDelta: 0 });
      
      // Missing distance should be treated as very far
      expect(scoreAnswer('GEOMAP', null, {})).toEqual({ correct: false, scoreDelta: 0 });
      
      // Non-numeric distance should be treated as very far
      expect(scoreAnswer('GEOMAP', null, { distanceKm: 'invalid' })).toEqual({ correct: false, scoreDelta: 0 });
    });
  });

  it('scores ODD_ONE_OUT correct with explanation bonus', () => {
    const payload = {
      options: [
        { type: 'text', value: 'яблоко', isCorrect: false },
        { type: 'text', value: 'груша', isCorrect: false },
        { type: 'text', value: 'банан', isCorrect: false },
        { type: 'text', value: 'автомобиль', isCorrect: true }
      ],
      explanation: 'Автомобиль - это не фрукт',
    };
    const result = scoreAnswer(
      'ODD_ONE_OUT',
      payload,
      { selectedOption: 3, explanation: 'Это не фрукт', explained: true },
    );
    expect(result.correct).toBe(true);
    expect(result.scoreDelta).toBe(15); // 10 + 5 for explanation
  });

  it('scores ODD_ONE_OUT correct without explanation', () => {
    const payload = {
      options: [
        { type: 'text', value: 'яблоко', isCorrect: false },
        { type: 'text', value: 'груша', isCorrect: false },
        { type: 'text', value: 'банан', isCorrect: false },
        { type: 'text', value: 'автомобиль', isCorrect: true }
      ],
    };
    const result = scoreAnswer(
      'ODD_ONE_OUT',
      payload,
      { selectedOption: 3 },
    );
    expect(result.correct).toBe(true);
    expect(result.scoreDelta).toBe(10); // Only base score
  });

  it('scores ODD_ONE_OUT incorrect as zero', () => {
    const payload = {
      options: [
        { type: 'text', value: 'яблоко', isCorrect: false },
        { type: 'text', value: 'груша', isCorrect: false },
        { type: 'text', value: 'банан', isCorrect: false },
        { type: 'text', value: 'автомобиль', isCorrect: true }
      ],
    };
    const result = scoreAnswer(
      'ODD_ONE_OUT',
      payload,
      { selectedOption: 0 }, // Wrong choice
    );
    expect(result.correct).toBe(false);
    expect(result.scoreDelta).toBe(0);
  });
});

