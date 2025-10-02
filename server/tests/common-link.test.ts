import { describe, it, expect } from 'vitest';
import { scoreAnswer } from '../src/scoring';

describe('Common Link Scoring', () => {
  const basePayload = {
    answer: 'столица',
    synonyms: ['главный город', 'административный центр'],
    items: ['Москва', 'Париж', 'Токио', 'Лондон']
  };

  it('should give full points for exact match', () => {
    const result = scoreAnswer('COMMON_LINK', basePayload, { answer: 'столица' });
    expect(result.correct).toBe(true);
    expect(result.scoreDelta).toBe(15);
  });

  it('should give full points for synonym match', () => {
    const result = scoreAnswer('COMMON_LINK', basePayload, { answer: 'главный город' });
    expect(result.correct).toBe(true);
    expect(result.scoreDelta).toBe(15);
  });

  it('should give full points for another synonym match', () => {
    const result = scoreAnswer('COMMON_LINK', basePayload, { answer: 'административный центр' });
    expect(result.correct).toBe(true);
    expect(result.scoreDelta).toBe(15);
  });

  it('should normalize case and whitespace', () => {
    const result = scoreAnswer('COMMON_LINK', basePayload, { answer: '  СТОЛИЦА  ' });
    expect(result.correct).toBe(true);
    expect(result.scoreDelta).toBe(15);
  });

  it('should normalize punctuation', () => {
    const result = scoreAnswer('COMMON_LINK', basePayload, { answer: 'столица!' });
    expect(result.correct).toBe(true);
    expect(result.scoreDelta).toBe(15);
  });

  it('should remove common articles and conjunctions', () => {
    const result = scoreAnswer('COMMON_LINK', basePayload, { answer: 'а столица и' });
    expect(result.correct).toBe(true);
    expect(result.scoreDelta).toBe(15);
  });

  it('should handle English articles', () => {
    const result = scoreAnswer('COMMON_LINK', basePayload, { answer: 'the столица' });
    expect(result.correct).toBe(true);
    expect(result.scoreDelta).toBe(15);
  });

  it('should deduct points for hint usage', () => {
    const result = scoreAnswer('COMMON_LINK', basePayload, { 
      answer: 'столица', 
      usedHint: true 
    });
    expect(result.correct).toBe(true);
    expect(result.scoreDelta).toBe(10); // 15 - 5
  });

  it('should return zero for incorrect answer', () => {
    const result = scoreAnswer('COMMON_LINK', basePayload, { answer: 'неправильный ответ' });
    expect(result.correct).toBe(false);
    expect(result.scoreDelta).toBe(0);
  });

  it('should return zero for empty answer', () => {
    const result = scoreAnswer('COMMON_LINK', basePayload, { answer: '' });
    expect(result.correct).toBe(false);
    expect(result.scoreDelta).toBe(0);
  });

  it('should handle missing synonyms', () => {
    const payload = { answer: 'столица', items: ['Москва', 'Париж'] };
    const result = scoreAnswer('COMMON_LINK', payload, { answer: 'столица' });
    expect(result.correct).toBe(true);
    expect(result.scoreDelta).toBe(15);
  });

  it('should handle text field instead of answer', () => {
    const result = scoreAnswer('COMMON_LINK', basePayload, { text: 'столица' });
    expect(result.correct).toBe(true);
    expect(result.scoreDelta).toBe(15);
  });

  it('should handle complex normalization', () => {
    const result = scoreAnswer('COMMON_LINK', basePayload, { 
      answer: '  Административный, центр!  ' 
    });
    expect(result.correct).toBe(true);
    expect(result.scoreDelta).toBe(15);
  });

  it('should be case insensitive for synonyms', () => {
    const result = scoreAnswer('COMMON_LINK', basePayload, { 
      answer: 'ГЛАВНЫЙ ГОРОД' 
    });
    expect(result.correct).toBe(true);
    expect(result.scoreDelta).toBe(15);
  });
});
