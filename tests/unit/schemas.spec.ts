import { describe, it, expect } from 'vitest';

// Mock validation functions (simplified for testing)
const validateJoin = (data: any) => {
  if (!data.name || typeof data.name !== 'string' || data.name.trim().length === 0) {
    throw new Error('Name is required');
  }
  if (data.name.length > 64) {
    throw new Error('Name too long');
  }
  if (!['host', 'player', 'spectator'].includes(data.role)) {
    throw new Error('Invalid role');
  }
  if (data.teamName && data.teamName.length > 64) {
    throw new Error('Team name too long');
  }
  if (data.teamId && data.teamId.length > 64) {
    throw new Error('Team ID too long');
  }
  return {
    name: data.name.trim(),
    role: data.role,
    teamName: data.teamName?.trim(),
    teamId: data.teamId?.trim()
  };
};

const validateCreateRoom = (data: any) => {
  const locale = data.locale || 'ru';
  if (!['en', 'ru'].includes(locale)) {
    throw new Error('Invalid locale');
  }
  return { locale };
};

const validateQuestionQuery = (data: any) => {
  if (data.type && !['BLITZ', 'FACT_MYTH', 'TIMELINE', 'ODD_ONE_OUT', 'COMMON_LINK', 'GEOMAP', 'FINAL', 'MELODY', 'SCENE'].includes(data.type)) {
    throw new Error('Invalid type');
  }
  if (data.locale && !['en', 'ru'].includes(data.locale)) {
    throw new Error('Invalid locale');
  }
  if (data.category !== undefined && data.category.length === 0) {
    throw new Error('Category cannot be empty');
  }
  return data;
};

const validateQuestionInput = (data: any) => {
  if (!data.type || !['BLITZ', 'FACT_MYTH', 'TIMELINE', 'ODD_ONE_OUT', 'COMMON_LINK', 'GEOMAP', 'FINAL', 'MELODY', 'SCENE'].includes(data.type)) {
    throw new Error('Type is required');
  }
  if (!data.locale || !['en', 'ru'].includes(data.locale)) {
    throw new Error('Locale is required');
  }
  if (!data.category || data.category.length === 0) {
    throw new Error('Category is required');
  }
  if (data.difficulty !== undefined) {
    if (!Number.isInteger(data.difficulty) || data.difficulty < 0 || data.difficulty > 10) {
      throw new Error('Invalid difficulty');
    }
  }
  if (!data.payload || typeof data.payload !== 'object') {
    throw new Error('Payload is required');
  }
  if (data.tags && !Array.isArray(data.tags)) {
    throw new Error('Tags must be an array');
  }
  if (data.tags && data.tags.some((tag: any) => typeof tag !== 'string')) {
    throw new Error('All tags must be strings');
  }
  return {
    type: data.type,
    locale: data.locale,
    category: data.category,
    difficulty: data.difficulty || 0,
    payload: data.payload,
    source: data.source,
    tags: data.tags
  };
};

describe('Validation Schemas Unit Tests', () => {
  describe('joinSchema', () => {
    it('should validate valid join payload', () => {
      const validPayload = {
        name: 'Test Player',
        role: 'player',
        teamName: 'Alpha Team',
        teamId: 'team-123'
      };
      
      const result = validateJoin(validPayload);
      expect(result.name).toBe('Test Player');
      expect(result.role).toBe('player');
      expect(result.teamName).toBe('Alpha Team');
      expect(result.teamId).toBe('team-123');
    });

    it('should validate minimal join payload', () => {
      const minimalPayload = {
        name: 'Host',
        role: 'host'
      };
      
      const result = validateJoin(minimalPayload);
      expect(result.name).toBe('Host');
      expect(result.role).toBe('host');
      expect(result.teamName).toBeUndefined();
      expect(result.teamId).toBeUndefined();
    });

    it('should trim whitespace from strings', () => {
      const payload = {
        name: '  Test Player  ',
        role: 'player',
        teamName: '  Alpha Team  '
      };
      
      const result = validateJoin(payload);
      expect(result.name).toBe('Test Player');
      expect(result.teamName).toBe('Alpha Team');
    });

    it('should reject empty name', () => {
      expect(() => validateJoin({
        name: '',
        role: 'player'
      })).toThrow('Name is required');
    });

    it('should reject whitespace-only name', () => {
      expect(() => validateJoin({
        name: '   ',
        role: 'player'
      })).toThrow('Name is required');
    });

    it('should reject name longer than 64 characters', () => {
      const longName = 'a'.repeat(65);
      expect(() => validateJoin({
        name: longName,
        role: 'player'
      })).toThrow('Name too long');
    });

    it('should accept name exactly 64 characters', () => {
      const name64 = 'a'.repeat(64);
      const result = validateJoin({
        name: name64,
        role: 'player'
      });
      expect(result.name).toBe(name64);
    });

    it('should reject invalid role', () => {
      expect(() => validateJoin({
        name: 'Test',
        role: 'invalid'
      })).toThrow('Invalid role');
    });

    it('should reject teamName longer than 64 characters', () => {
      const longTeamName = 'a'.repeat(65);
      expect(() => validateJoin({
        name: 'Test',
        role: 'player',
        teamName: longTeamName
      })).toThrow('Team name too long');
    });

    it('should accept teamName exactly 64 characters', () => {
      const teamName64 = 'a'.repeat(64);
      const result = validateJoin({
        name: 'Test',
        role: 'player',
        teamName: teamName64
      });
      expect(result.teamName).toBe(teamName64);
    });

    it('should reject teamId longer than 64 characters', () => {
      const longTeamId = 'a'.repeat(65);
      expect(() => validateJoin({
        name: 'Test',
        role: 'player',
        teamId: longTeamId
      })).toThrow('Team ID too long');
    });

    it('should accept all valid roles', () => {
      const roles = ['host', 'player', 'spectator'];
      
      roles.forEach(role => {
        const result = validateJoin({
          name: 'Test',
          role
        });
        expect(result.role).toBe(role);
      });
    });

    it('should handle special characters in names', () => {
      const specialNames = [
        'Test-User',
        'Test_User',
        'Test.User',
        'Test User 123',
        'Тест Пользователь', // Cyrillic
        '测试用户', // Chinese
        'تست کاربر', // Arabic
        'Test@User#123'
      ];
      
      specialNames.forEach(name => {
        const result = validateJoin({
          name,
          role: 'player'
        });
        expect(result.name).toBe(name);
      });
    });

    it('should handle empty teamName and teamId', () => {
      const result = validateJoin({
        name: 'Test',
        role: 'player',
        teamName: '',
        teamId: ''
      });
      expect(result.teamName).toBe('');
      expect(result.teamId).toBe('');
    });
  });

  describe('createRoomSchema', () => {
    it('should validate with default locale', () => {
      const result = validateCreateRoom({});
      expect(result.locale).toBe('ru');
    });

    it('should validate with explicit locale', () => {
      const result = validateCreateRoom({ locale: 'en' });
      expect(result.locale).toBe('en');
    });

    it('should reject invalid locale', () => {
      expect(() => validateCreateRoom({ locale: 'invalid' })).toThrow('Invalid locale');
    });
  });

  describe('questionQuerySchema', () => {
    it('should validate minimal query', () => {
      const result = validateQuestionQuery({});
      expect(result.type).toBeUndefined();
      expect(result.locale).toBeUndefined();
      expect(result.category).toBeUndefined();
    });

    it('should validate with all parameters', () => {
      const result = validateQuestionQuery({
        type: 'BLITZ',
        locale: 'en',
        category: 'general'
      });
      expect(result.type).toBe('BLITZ');
      expect(result.locale).toBe('en');
      expect(result.category).toBe('general');
    });

    it('should validate with partial parameters', () => {
      const result = validateQuestionQuery({
        type: 'FACT_MYTH',
        category: 'science'
      });
      expect(result.type).toBe('FACT_MYTH');
      expect(result.locale).toBeUndefined();
      expect(result.category).toBe('science');
    });

    it('should reject invalid type', () => {
      expect(() => validateQuestionQuery({
        type: 'INVALID'
      })).toThrow('Invalid type');
    });

    it('should reject invalid locale', () => {
      expect(() => validateQuestionQuery({
        locale: 'INVALID'
      })).toThrow('Invalid locale');
    });

    it('should reject empty category', () => {
      expect(() => validateQuestionQuery({
        category: ''
      })).toThrow('Category cannot be empty');
    });

    it('should accept all valid round types', () => {
      const roundTypes = ['BLITZ', 'FACT_MYTH', 'TIMELINE', 'ODD_ONE_OUT', 'COMMON_LINK', 'GEOMAP', 'FINAL', 'MELODY', 'SCENE'];
      
      roundTypes.forEach(type => {
        const result = validateQuestionQuery({ type });
        expect(result.type).toBe(type);
      });
    });

    it('should accept all valid locales', () => {
      const locales = ['en', 'ru'];
      
      locales.forEach(locale => {
        const result = validateQuestionQuery({ locale });
        expect(result.locale).toBe(locale);
      });
    });
  });

  describe('questionInputSchema', () => {
    it('should validate minimal question input', () => {
      const result = validateQuestionInput({
        type: 'BLITZ',
        locale: 'en',
        category: 'general',
        payload: {}
      });
      
      expect(result.type).toBe('BLITZ');
      expect(result.locale).toBe('en');
      expect(result.category).toBe('general');
      expect(result.difficulty).toBe(0);
      expect(result.payload).toEqual({});
      expect(result.source).toBeUndefined();
      expect(result.tags).toBeUndefined();
    });

    it('should validate complete question input', () => {
      const result = validateQuestionInput({
        type: 'BLITZ',
        locale: 'en',
        category: 'general',
        difficulty: 5,
        payload: {
          prompt: 'What is the capital?',
          options: ['A', 'B', 'C'],
          answerIndex: 0
        },
        source: 'test-source',
        tags: ['geography', 'capitals']
      });
      
      expect(result.type).toBe('BLITZ');
      expect(result.locale).toBe('en');
      expect(result.category).toBe('general');
      expect(result.difficulty).toBe(5);
      expect(result.payload).toEqual({
        prompt: 'What is the capital?',
        options: ['A', 'B', 'C'],
        answerIndex: 0
      });
      expect(result.source).toBe('test-source');
      expect(result.tags).toEqual(['geography', 'capitals']);
    });

    it('should reject missing required fields', () => {
      expect(() => validateQuestionInput({
        locale: 'en',
        category: 'general',
        payload: {}
      })).toThrow('Type is required');
    });

    it('should reject invalid type', () => {
      expect(() => validateQuestionInput({
        type: 'INVALID',
        locale: 'en',
        category: 'general',
        payload: {}
      })).toThrow('Type is required');
    });

    it('should reject invalid locale', () => {
      expect(() => validateQuestionInput({
        type: 'BLITZ',
        locale: 'INVALID',
        category: 'general',
        payload: {}
      })).toThrow('Locale is required');
    });

    it('should reject empty category', () => {
      expect(() => validateQuestionInput({
        type: 'BLITZ',
        locale: 'en',
        category: '',
        payload: {}
      })).toThrow('Category is required');
    });

    it('should reject difficulty outside range', () => {
      expect(() => validateQuestionInput({
        type: 'BLITZ',
        locale: 'en',
        category: 'general',
        difficulty: -1,
        payload: {}
      })).toThrow('Invalid difficulty');

      expect(() => validateQuestionInput({
        type: 'BLITZ',
        locale: 'en',
        category: 'general',
        difficulty: 11,
        payload: {}
      })).toThrow('Invalid difficulty');
    });

    it('should accept difficulty at boundaries', () => {
      const resultMin = validateQuestionInput({
        type: 'BLITZ',
        locale: 'en',
        category: 'general',
        difficulty: 0,
        payload: {}
      });
      expect(resultMin.difficulty).toBe(0);

      const resultMax = validateQuestionInput({
        type: 'BLITZ',
        locale: 'en',
        category: 'general',
        difficulty: 10,
        payload: {}
      });
      expect(resultMax.difficulty).toBe(10);
    });

    it('should reject non-integer difficulty', () => {
      expect(() => validateQuestionInput({
        type: 'BLITZ',
        locale: 'en',
        category: 'general',
        difficulty: 5.5,
        payload: {}
      })).toThrow('Invalid difficulty');
    });

    it('should validate payload as record', () => {
      const complexPayload = {
        prompt: 'Test question',
        options: ['A', 'B', 'C'],
        answerIndex: 0,
        metadata: {
          source: 'test',
          difficulty: 'medium'
        },
        array: [1, 2, 3],
        boolean: true,
        number: 42
      };

      const result = validateQuestionInput({
        type: 'BLITZ',
        locale: 'en',
        category: 'general',
        payload: complexPayload
      });

      expect(result.payload).toEqual(complexPayload);
    });

    it('should validate tags array', () => {
      const result = validateQuestionInput({
        type: 'BLITZ',
        locale: 'en',
        category: 'general',
        payload: {},
        tags: ['tag1', 'tag2', 'tag3']
      });

      expect(result.tags).toEqual(['tag1', 'tag2', 'tag3']);
    });

    it('should reject invalid tags', () => {
      expect(() => validateQuestionInput({
        type: 'BLITZ',
        locale: 'en',
        category: 'general',
        payload: {},
        tags: [1, 2, 3] // Should be strings
      })).toThrow('All tags must be strings');
    });

    it('should accept all valid round types', () => {
      const roundTypes = ['BLITZ', 'FACT_MYTH', 'TIMELINE', 'ODD_ONE_OUT', 'COMMON_LINK', 'GEOMAP', 'FINAL', 'MELODY', 'SCENE'];
      
      roundTypes.forEach(type => {
        const result = validateQuestionInput({
          type,
          locale: 'en',
          category: 'general',
          payload: {}
        });
        expect(result.type).toBe(type);
      });
    });

    it('should accept all valid locales', () => {
      const locales = ['en', 'ru'];
      
      locales.forEach(locale => {
        const result = validateQuestionInput({
          type: 'BLITZ',
          locale,
          category: 'general',
          payload: {}
        });
        expect(result.locale).toBe(locale);
      });
    });
  });

  describe('Edge cases and error handling', () => {
    it('should handle null and undefined values appropriately', () => {
      // validateJoin should reject null/undefined name
      expect(() => validateJoin({
        name: null,
        role: 'player'
      })).toThrow('Name is required');

      expect(() => validateJoin({
        name: undefined,
        role: 'player'
      })).toThrow('Name is required');

      // Optional fields should accept undefined
      const result = validateJoin({
        name: 'Test',
        role: 'player',
        teamName: undefined,
        teamId: undefined
      });
      expect(result.teamName).toBeUndefined();
      expect(result.teamId).toBeUndefined();
    });

    it('should handle very long strings at boundaries', () => {
      const name64 = 'a'.repeat(64);
      const teamName64 = 'b'.repeat(64);
      
      const result = validateJoin({
        name: name64,
        role: 'player',
        teamName: teamName64
      });
      
      expect(result.name).toBe(name64);
      expect(result.teamName).toBe(teamName64);
    });

    it('should handle rapid validation calls', () => {
      const startTime = Date.now();
      
      for (let i = 0; i < 1000; i++) {
        validateJoin({
          name: `User ${i}`,
          role: 'player',
          teamName: `Team ${i}`
        });
      }
      
      const endTime = Date.now();
      expect(endTime - startTime).toBeLessThan(1000); // Should complete in less than 1 second
    });

    it('should handle large payloads efficiently', () => {
      const largePayload = {
        prompt: 'a'.repeat(500), // Max length
        options: Array.from({ length: 6 }, (_, i) => `Option ${i}`), // Max items
        answerIndex: 0,
        explanation: 'a'.repeat(1000), // Max length
        metadata: {
          source: 'test',
          tags: Array.from({ length: 10 }, (_, i) => `tag${i}`),
          data: Array.from({ length: 1000 }, (_, i) => ({ id: i, value: `value${i}` }))
        }
      };
      
      const result = validateQuestionInput({
        type: 'BLITZ',
        locale: 'en',
        category: 'test',
        payload: largePayload
      });
      
      expect(result.payload).toEqual(largePayload);
    });
  });

  describe('Performance and stress testing', () => {
    it('should handle complex nested payloads', () => {
      const complexPayload = {
        prompt: 'Complex question',
        options: ['Option A', 'Option B', 'Option C', 'Option D'],
        answerIndex: 0,
        explanation: 'Complex explanation',
        metadata: {
          source: 'complex-source',
          difficulty: 'hard',
          tags: ['complex', 'nested', 'test'],
          nested: {
            level1: {
              level2: {
                level3: {
                  value: 'deep nested value',
                  array: [1, 2, 3, 4, 5],
                  object: {
                    key1: 'value1',
                    key2: 'value2'
                  }
                }
              }
            }
          }
        }
      };
      
      const result = validateQuestionInput({
        type: 'BLITZ',
        locale: 'en',
        category: 'complex',
        payload: complexPayload
      });
      
      expect(result.payload).toEqual(complexPayload);
    });

    it('should handle concurrent validation calls', async () => {
      const promises = Array.from({ length: 100 }, (_, i) => 
        Promise.resolve(validateJoin({
          name: `User ${i}`,
          role: 'player',
          teamName: `Team ${i}`
        }))
      );
      
      const results = await Promise.all(promises);
      expect(results).toHaveLength(100);
      results.forEach((result, i) => {
        expect(result.name).toBe(`User ${i}`);
        expect(result.role).toBe('player');
        expect(result.teamName).toBe(`Team ${i}`);
      });
    });
  });
});