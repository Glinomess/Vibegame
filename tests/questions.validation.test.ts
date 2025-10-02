import { describe, it, expect } from 'vitest';
import { joinSchema, questionInputSchema, questionQuerySchema } from '../server/src/validation/questions';

describe('validation/question schemas', () => {
  it('validates join payload', () => {
    const parsed = joinSchema.parse({ name: 'Host', role: 'host', teamName: 'Alpha' });
    expect(parsed.name).toBe('Host');
  });

  it('rejects empty join name', () => {
    expect(() => joinSchema.parse({ name: '', role: 'player' })).toThrow();
  });

  it('accepts question payload for BLITZ', () => {
    const parsed = questionInputSchema.parse({
      type: 'BLITZ' as any,
      locale: 'en' as any,
      category: 'general',
      payload: { prompt: 'Capital?', options: ['Astana', 'Almaty'], answerIndex: 0 },
    });
    expect(parsed.type).toBe('BLITZ');
  });

  it('rejects invalid question type', () => {
    expect(() =>
      questionInputSchema.parse({ type: 'UNKNOWN', locale: 'en', category: 'general', payload: { foo: 1 } } as any),
    ).toThrow();
  });

  it('validates query params', () => {
    const parsed = questionQuerySchema.parse({ type: 'BLITZ', locale: 'ru', category: 'music' });
    expect(parsed.locale).toBe('ru');
  });
});
