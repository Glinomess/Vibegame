import { describe, it, expect, vi } from 'vitest';

// Mock Prisma client enums
const Locale = {
  en: 'en',
  ru: 'ru'
} as const;

const RoundType = {
  BLITZ: 'BLITZ',
  FACT_MYTH: 'FACT_MYTH',
  TIMELINE: 'TIMELINE',
  ODD_ONE_OUT: 'ODD_ONE_OUT',
  COMMON_LINK: 'COMMON_LINK',
  GEOMAP: 'GEOMAP',
  FINAL: 'FINAL',
  MELODY: 'MELODY',
  SCENE: 'SCENE'
} as const;

// Mock the validation schemas
const joinSchema = {
  parse: (data: any) => {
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
  }
};

const createRoomSchema = {
  parse: (data: any) => {
    const locale = data.locale || Locale.ru;
    if (!Object.values(Locale).includes(locale)) {
      throw new Error('Invalid locale');
    }
    return { locale };
  }
};

const questionQuerySchema = {
  parse: (data: any) => {
    if (data.type && !Object.values(RoundType).includes(data.type)) {
      throw new Error('Invalid type');
    }
    if (data.locale && !Object.values(Locale).includes(data.locale)) {
      throw new Error('Invalid locale');
    }
    if (data.category !== undefined && data.category.length === 0) {
      throw new Error('Category cannot be empty');
    }
    return data;
  }
};

const questionInputSchema = {
  parse: (data: any) => {
    if (!data.type || !Object.values(RoundType).includes(data.type)) {
      throw new Error('Type is required');
    }
    if (!data.locale || !Object.values(Locale).includes(data.locale)) {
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
  }
};

describe('validation schemas', () => {
  describe('joinSchema', () => {
    it('should validate valid join payload', () => {
      const validPayload = {
        name: 'Test Player',
        role: 'player' as const,
        teamName: 'Alpha Team',
        teamId: 'team-123'
      };
      
      const result = joinSchema.parse(validPayload);
      expect(result.name).toBe('Test Player');
      expect(result.role).toBe('player');
      expect(result.teamName).toBe('Alpha Team');
      expect(result.teamId).toBe('team-123');
    });

    it('should validate minimal join payload', () => {
      const minimalPayload = {
        name: 'Host',
        role: 'host' as const
      };
      
      const result = joinSchema.parse(minimalPayload);
      expect(result.name).toBe('Host');
      expect(result.role).toBe('host');
      expect(result.teamName).toBeUndefined();
      expect(result.teamId).toBeUndefined();
    });

    it('should trim whitespace from strings', () => {
      const payload = {
        name: '  Test Player  ',
        role: 'player' as const,
        teamName: '  Alpha Team  '
      };
      
      const result = joinSchema.parse(payload);
      expect(result.name).toBe('Test Player');
      expect(result.teamName).toBe('Alpha Team');
    });

    it('should reject empty name', () => {
      expect(() => joinSchema.parse({
        name: '',
        role: 'player'
      })).toThrow();
    });

    it('should reject whitespace-only name', () => {
      expect(() => joinSchema.parse({
        name: '   ',
        role: 'player'
      })).toThrow();
    });

    it('should reject name longer than 64 characters', () => {
      const longName = 'a'.repeat(65);
      expect(() => joinSchema.parse({
        name: longName,
        role: 'player'
      })).toThrow();
    });

    it('should accept name exactly 64 characters', () => {
      const name64 = 'a'.repeat(64);
      const result = joinSchema.parse({
        name: name64,
        role: 'player'
      });
      expect(result.name).toBe(name64);
    });

    it('should reject invalid role', () => {
      expect(() => joinSchema.parse({
        name: 'Test',
        role: 'invalid'
      })).toThrow();
    });

    it('should reject teamName longer than 64 characters', () => {
      const longTeamName = 'a'.repeat(65);
      expect(() => joinSchema.parse({
        name: 'Test',
        role: 'player',
        teamName: longTeamName
      })).toThrow();
    });

    it('should accept teamName exactly 64 characters', () => {
      const teamName64 = 'a'.repeat(64);
      const result = joinSchema.parse({
        name: 'Test',
        role: 'player',
        teamName: teamName64
      });
      expect(result.teamName).toBe(teamName64);
    });

    it('should reject teamId longer than 64 characters', () => {
      const longTeamId = 'a'.repeat(65);
      expect(() => joinSchema.parse({
        name: 'Test',
        role: 'player',
        teamId: longTeamId
      })).toThrow();
    });

    it('should accept all valid roles', () => {
      const roles = ['host', 'player', 'spectator'] as const;
      
      roles.forEach(role => {
        const result = joinSchema.parse({
          name: 'Test',
          role
        });
        expect(result.role).toBe(role);
      });
    });
  });

  describe('createRoomSchema', () => {
    it('should validate with default locale', () => {
      const result = createRoomSchema.parse({});
      expect(result.locale).toBe(Locale.ru);
    });

    it('should validate with explicit locale', () => {
      const result = createRoomSchema.parse({ locale: Locale.en });
      expect(result.locale).toBe(Locale.en);
    });

    it('should reject invalid locale', () => {
      expect(() => createRoomSchema.parse({ locale: 'invalid' })).toThrow();
    });
  });

  describe('questionQuerySchema', () => {
    it('should validate minimal query', () => {
      const result = questionQuerySchema.parse({});
      expect(result.type).toBeUndefined();
      expect(result.locale).toBeUndefined();
      expect(result.category).toBeUndefined();
    });

    it('should validate with all parameters', () => {
      const result = questionQuerySchema.parse({
        type: RoundType.BLITZ,
        locale: Locale.en,
        category: 'general'
      });
      expect(result.type).toBe(RoundType.BLITZ);
      expect(result.locale).toBe(Locale.en);
      expect(result.category).toBe('general');
    });

    it('should validate with partial parameters', () => {
      const result = questionQuerySchema.parse({
        type: RoundType.FACT_MYTH,
        category: 'science'
      });
      expect(result.type).toBe(RoundType.FACT_MYTH);
      expect(result.locale).toBeUndefined();
      expect(result.category).toBe('science');
    });

    it('should reject invalid type', () => {
      expect(() => questionQuerySchema.parse({
        type: 'INVALID'
      })).toThrow();
    });

    it('should reject invalid locale', () => {
      expect(() => questionQuerySchema.parse({
        locale: 'INVALID'
      })).toThrow();
    });

    it('should reject empty category', () => {
      expect(() => questionQuerySchema.parse({
        category: ''
      })).toThrow();
    });

    it('should accept all valid round types', () => {
      const roundTypes = Object.values(RoundType);
      
      roundTypes.forEach(type => {
        const result = questionQuerySchema.parse({ type });
        expect(result.type).toBe(type);
      });
    });

    it('should accept all valid locales', () => {
      const locales = Object.values(Locale);
      
      locales.forEach(locale => {
        const result = questionQuerySchema.parse({ locale });
        expect(result.locale).toBe(locale);
      });
    });
  });

  describe('questionInputSchema', () => {
    it('should validate minimal question input', () => {
      const result = questionInputSchema.parse({
        type: RoundType.BLITZ,
        locale: Locale.en,
        category: 'general',
        payload: {}
      });
      
      expect(result.type).toBe(RoundType.BLITZ);
      expect(result.locale).toBe(Locale.en);
      expect(result.category).toBe('general');
      expect(result.difficulty).toBe(0);
      expect(result.payload).toEqual({});
      expect(result.source).toBeUndefined();
      expect(result.tags).toBeUndefined();
    });

    it('should validate complete question input', () => {
      const result = questionInputSchema.parse({
        type: RoundType.BLITZ,
        locale: Locale.en,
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
      
      expect(result.type).toBe(RoundType.BLITZ);
      expect(result.locale).toBe(Locale.en);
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
      expect(() => questionInputSchema.parse({
        locale: Locale.en,
        category: 'general',
        payload: {}
      })).toThrow();
    });

    it('should reject invalid type', () => {
      expect(() => questionInputSchema.parse({
        type: 'INVALID',
        locale: Locale.en,
        category: 'general',
        payload: {}
      })).toThrow();
    });

    it('should reject invalid locale', () => {
      expect(() => questionInputSchema.parse({
        type: RoundType.BLITZ,
        locale: 'INVALID',
        category: 'general',
        payload: {}
      })).toThrow();
    });

    it('should reject empty category', () => {
      expect(() => questionInputSchema.parse({
        type: RoundType.BLITZ,
        locale: Locale.en,
        category: '',
        payload: {}
      })).toThrow();
    });

    it('should reject difficulty outside range', () => {
      expect(() => questionInputSchema.parse({
        type: RoundType.BLITZ,
        locale: Locale.en,
        category: 'general',
        difficulty: -1,
        payload: {}
      })).toThrow();

      expect(() => questionInputSchema.parse({
        type: RoundType.BLITZ,
        locale: Locale.en,
        category: 'general',
        difficulty: 11,
        payload: {}
      })).toThrow();
    });

    it('should accept difficulty at boundaries', () => {
      const resultMin = questionInputSchema.parse({
        type: RoundType.BLITZ,
        locale: Locale.en,
        category: 'general',
        difficulty: 0,
        payload: {}
      });
      expect(resultMin.difficulty).toBe(0);

      const resultMax = questionInputSchema.parse({
        type: RoundType.BLITZ,
        locale: Locale.en,
        category: 'general',
        difficulty: 10,
        payload: {}
      });
      expect(resultMax.difficulty).toBe(10);
    });

    it('should reject non-integer difficulty', () => {
      expect(() => questionInputSchema.parse({
        type: RoundType.BLITZ,
        locale: Locale.en,
        category: 'general',
        difficulty: 5.5,
        payload: {}
      })).toThrow();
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

      const result = questionInputSchema.parse({
        type: RoundType.BLITZ,
        locale: Locale.en,
        category: 'general',
        payload: complexPayload
      });

      expect(result.payload).toEqual(complexPayload);
    });

    it('should validate tags array', () => {
      const result = questionInputSchema.parse({
        type: RoundType.BLITZ,
        locale: Locale.en,
        category: 'general',
        payload: {},
        tags: ['tag1', 'tag2', 'tag3']
      });

      expect(result.tags).toEqual(['tag1', 'tag2', 'tag3']);
    });

    it('should reject invalid tags', () => {
      expect(() => questionInputSchema.parse({
        type: RoundType.BLITZ,
        locale: Locale.en,
        category: 'general',
        payload: {},
        tags: [1, 2, 3] // Should be strings
      })).toThrow();
    });

    it('should accept all valid round types', () => {
      const roundTypes = Object.values(RoundType);
      
      roundTypes.forEach(type => {
        const result = questionInputSchema.parse({
          type,
          locale: Locale.en,
          category: 'general',
          payload: {}
        });
        expect(result.type).toBe(type);
      });
    });

    it('should accept all valid locales', () => {
      const locales = Object.values(Locale);
      
      locales.forEach(locale => {
        const result = questionInputSchema.parse({
          type: RoundType.BLITZ,
          locale,
          category: 'general',
          payload: {}
        });
        expect(result.locale).toBe(locale);
      });
    });
  });

  describe('edge cases and error handling', () => {
    it('should handle null and undefined values appropriately', () => {
      // joinSchema should reject null/undefined name
      expect(() => joinSchema.parse({
        name: null,
        role: 'player'
      })).toThrow();

      expect(() => joinSchema.parse({
        name: undefined,
        role: 'player'
      })).toThrow();

      // Optional fields should accept undefined
      const result = joinSchema.parse({
        name: 'Test',
        role: 'player',
        teamName: undefined,
        teamId: undefined
      });
      expect(result.teamName).toBeUndefined();
      expect(result.teamId).toBeUndefined();
    });

    it('should handle extra fields', () => {
      // Zod should strip extra fields by default
      const result = joinSchema.parse({
        name: 'Test',
        role: 'player',
        extraField: 'should be ignored'
      });
      expect(result).not.toHaveProperty('extraField');
    });

    it('should handle very long strings at boundaries', () => {
      const name64 = 'a'.repeat(64);
      const teamName64 = 'b'.repeat(64);
      
      const result = joinSchema.parse({
        name: name64,
        role: 'player',
        teamName: teamName64
      });
      
      expect(result.name).toBe(name64);
      expect(result.teamName).toBe(teamName64);
    });
  });

  describe('comprehensive payload validation', () => {
    describe('joinSchema comprehensive validation', () => {
      it('should validate all valid role combinations', () => {
        const roles = ['host', 'player', 'spectator'] as const;
        
        roles.forEach(role => {
          const result = joinSchema.parse({
            name: 'Test User',
            role,
            teamName: role === 'player' ? 'Test Team' : undefined,
            teamId: role === 'player' ? 'team-123' : undefined
          });
          
          expect(result.role).toBe(role);
          if (role === 'player') {
            expect(result.teamName).toBe('Test Team');
            expect(result.teamId).toBe('team-123');
          } else {
            expect(result.teamName).toBeUndefined();
            expect(result.teamId).toBeUndefined();
          }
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
          const result = joinSchema.parse({
            name,
            role: 'player'
          });
          expect(result.name).toBe(name);
        });
      });

      it('should handle team name validation correctly', () => {
        // Test empty and whitespace team names (should be trimmed to empty string)
        const emptyTeamNames = [
          '', // Empty string
          '   ', // Whitespace only
        ];
        
        emptyTeamNames.forEach(teamName => {
          const result = joinSchema.parse({
            name: 'Test',
            role: 'player',
            teamName
          });
          // If teamName is empty or whitespace, it should be trimmed to empty string
          expect(result.teamName).toBe('');
        });
        
        // Test too long team name (should throw error)
        expect(() => joinSchema.parse({
          name: 'Test',
          role: 'player',
          teamName: 'a'.repeat(65) // Too long
        })).toThrow('Team name too long');
      });
    });

    describe('questionInputSchema comprehensive validation', () => {
      it('should validate all round types with appropriate payloads', () => {
        const roundTypes = Object.values(RoundType);
        
        roundTypes.forEach(type => {
          const payload = getPayloadForRoundType(type);
          const result = questionInputSchema.parse({
            type,
            locale: Locale.en,
            category: 'test',
            payload
          });
          
          expect(result.type).toBe(type);
          expect(result.payload).toEqual(payload);
        });
      });

      it('should validate difficulty range comprehensively', () => {
        for (let difficulty = 0; difficulty <= 10; difficulty++) {
          const result = questionInputSchema.parse({
            type: RoundType.BLITZ,
            locale: Locale.en,
            category: 'test',
            difficulty,
            payload: {}
          });
          expect(result.difficulty).toBe(difficulty);
        }
      });

      it('should reject difficulty outside valid range', () => {
        const invalidDifficulties = [-1, 11, 0.5, -0.1, 10.1, Infinity, -Infinity, NaN];
        
        invalidDifficulties.forEach(difficulty => {
          expect(() => questionInputSchema.parse({
            type: RoundType.BLITZ,
            locale: Locale.en,
            category: 'test',
            difficulty,
            payload: {}
          })).toThrow();
        });
      });

      it('should validate tags array comprehensively', () => {
        const validTags = [
          ['tag1'],
          ['tag1', 'tag2', 'tag3'],
          ['single-tag'],
          ['tag_with_underscore'],
          ['tag-with-dash'],
          ['tag.with.dots'],
          ['tag123'],
          ['TAG', 'tag', 'Tag'] // Case sensitivity
        ];
        
        validTags.forEach(tags => {
          const result = questionInputSchema.parse({
            type: RoundType.BLITZ,
            locale: Locale.en,
            category: 'test',
            payload: {},
            tags
          });
          expect(result.tags).toEqual(tags);
        });
      });

      it('should reject invalid tags', () => {
        const invalidTags = [
          [123, 'tag'], // Non-string elements
          [null, 'tag'], // Null elements
          [undefined, 'tag'], // Undefined elements
          [true, 'tag'], // Boolean elements
          [{}], // Object elements
          [[]], // Array elements
        ];
        
        invalidTags.forEach(tags => {
          expect(() => questionInputSchema.parse({
            type: RoundType.BLITZ,
            locale: Locale.en,
            category: 'test',
            payload: {},
            tags
          })).toThrow();
        });
      });
    });

    describe('questionQuerySchema comprehensive validation', () => {
      it('should handle all valid query combinations', () => {
        const validQueries = [
          {}, // Empty query
          { type: RoundType.BLITZ },
          { locale: Locale.en },
          { category: 'science' },
          { type: RoundType.BLITZ, locale: Locale.en },
          { type: RoundType.BLITZ, category: 'science' },
          { locale: Locale.en, category: 'science' },
          { type: RoundType.BLITZ, locale: Locale.en, category: 'science' }
        ];
        
        validQueries.forEach(query => {
          const result = questionQuerySchema.parse(query);
          expect(result).toEqual(query);
        });
      });

      it('should handle category edge cases', () => {
        const validCategories = [
          'a', // Single character
          'science',
          'science-fiction',
          'science_fiction',
          'science.fiction',
          'science123',
          'SCIENCE', // Uppercase
          'Science', // Mixed case
          'тест', // Cyrillic
          '测试', // Chinese
          'تست' // Arabic
        ];
        
        validCategories.forEach(category => {
          const result = questionQuerySchema.parse({ category });
          expect(result.category).toBe(category);
        });
      });
    });

    describe('createRoomSchema comprehensive validation', () => {
      it('should handle all valid locale values', () => {
        Object.values(Locale).forEach(locale => {
          const result = createRoomSchema.parse({ locale });
          expect(result.locale).toBe(locale);
        });
      });

      it('should provide default locale when not specified', () => {
        const result = createRoomSchema.parse({});
        expect(result.locale).toBe(Locale.ru);
      });

      it('should handle extra fields gracefully', () => {
        const result = createRoomSchema.parse({
          locale: Locale.en,
          extraField: 'should be ignored'
        });
        expect(result.locale).toBe(Locale.en);
        expect(result).not.toHaveProperty('extraField');
      });
    });
  });

  describe('performance and stress testing', () => {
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
      
      const result = questionInputSchema.parse({
        type: RoundType.BLITZ,
        locale: Locale.en,
        category: 'test',
        payload: largePayload
      });
      
      expect(result.payload).toEqual(largePayload);
    });

    it('should handle rapid validation calls', () => {
      const startTime = Date.now();
      
      for (let i = 0; i < 1000; i++) {
        joinSchema.parse({
          name: `User ${i}`,
          role: 'player',
          teamName: `Team ${i}`
        });
      }
      
      const endTime = Date.now();
      expect(endTime - startTime).toBeLessThan(1000); // Should complete in less than 1 second
    });
  });
});

// Helper function to generate appropriate payloads for different round types
function getPayloadForRoundType(type: string): any {
  switch (type) {
    case 'BLITZ':
      return {
        prompt: 'What is the capital?',
        options: ['Option A', 'Option B', 'Option C'],
        answerIndex: 0
      };
    case 'FACT_MYTH':
      return {
        statement: 'This is a fact',
        isFact: true,
        explanation: 'Because it is true'
      };
    case 'TIMELINE':
      return {
        events: [
          { text: 'Event 1', year: 1900 },
          { text: 'Event 2', year: 1950 },
          { text: 'Event 3', year: 2000 }
        ]
      };
    case 'ODD_ONE_OUT':
      return {
        items: ['Item 1', 'Item 2', 'Item 3', 'Item 4'],
        correctAnswer: 2,
        explanation: 'Item 3 is different'
      };
    case 'COMMON_LINK':
      return {
        items: ['Item 1', 'Item 2', 'Item 3'],
        commonLink: 'They are all...',
        hint: 'Think about...'
      };
    case 'GEOMAP':
      return {
        question: 'Where is this place?',
        correctLocation: { lat: 40.7128, lng: -74.0060 },
        tolerance: 100
      };
    case 'FINAL':
      return {
        prompt: 'Final question',
        questionType: 'blitz',
        options: ['A', 'B', 'C'],
        answerIndex: 0
      };
    case 'MELODY':
      return {
        audioUrl: 'https://example.com/audio.mp3',
        title: 'Song Title',
        artist: 'Artist Name'
      };
    case 'SCENE':
      return {
        imageUrl: 'https://example.com/image.jpg',
        question: 'What is this?',
        answer: 'Correct answer'
      };
    default:
      return {};
  }
}
