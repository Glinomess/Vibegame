import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { validateQuestion } from '../schemas/question.schema.js';
import { RoundType, Locale } from '@prisma/client';

describe('Question Validation', () => {
  describe('Blitz Questions', () => {
    it('should validate a valid blitz question', () => {
      const question = {
        id: '550e8400-e29b-41d4-a716-446655440001',
        type: 'BLITZ',
        locale: 'ru',
        category: 'История',
        difficulty: 3,
        payload: {
          prompt: {
            ru: 'В каком году была основана Москва?',
            en: 'In what year was Moscow founded?'
          },
          options: {
            ru: ['1147', '1247', '1347', '1447'],
            en: ['1147', '1247', '1347', '1447']
          },
          answerIndex: 0,
          explanation: {
            ru: 'Москва была основана в 1147 году',
            en: 'Moscow was founded in 1147'
          },
          clipId: 'melody-001'
        },
        source: 'Википедия',
        tags: ['история', 'москва']
      };

      const result = validateQuestion(question);
      if (!result.success) {
        console.log('Validation errors:', result.error.issues);
      }
      expect(result.success).toBe(true);
    });

    it('should reject blitz question with missing required fields', () => {
      const question = {
        id: '550e8400-e29b-41d4-a716-446655440002',
        type: 'BLITZ',
        locale: 'ru',
        category: 'История',
        payload: {
          prompt: {
            ru: 'В каком году была основана Москва?'
          }
          // missing options and answerIndex
        }
      };

      const result = validateQuestion(question);
      expect(result.success).toBe(false);
    });

    it('should reject blitz question with invalid answerIndex', () => {
      const question = {
        id: '550e8400-e29b-41d4-a716-446655440003',
        type: 'BLITZ',
        locale: 'ru',
        category: 'История',
        payload: {
          prompt: {
            ru: 'В каком году была основана Москва?'
          },
          options: {
            ru: ['1147', '1247'],
            en: ['1147', '1247']
          },
          answerIndex: 5 // out of bounds
        }
      };

      const result = validateQuestion(question);
      expect(result.success).toBe(false);
    });
  });

  describe('Fact/Myth Questions', () => {
    it('should validate a valid fact/myth question', () => {
      const question = {
        id: '550e8400-e29b-41d4-a716-446655440004',
        type: 'FACT_MYTH',
        locale: 'ru',
        category: 'Наука',
        payload: {
          statement: {
            ru: 'Солнце вращается вокруг Земли',
            en: 'The Sun revolves around the Earth'
          },
          isFact: false,
          explanation: {
            ru: 'Земля вращается вокруг Солнца',
            en: 'The Earth revolves around the Sun'
          },
          clipId: 'melody-002'
        }
      };

      const result = validateQuestion(question);
      expect(result.success).toBe(true);
    });

    it('should reject fact/myth question with missing statement', () => {
      const question = {
        id: '550e8400-e29b-41d4-a716-446655440005',
        type: 'FACT_MYTH',
        locale: 'ru',
        category: 'Наука',
        payload: {
          isFact: false
          // missing statement
        }
      };

      const result = validateQuestion(question);
      expect(result.success).toBe(false);
    });
  });

  describe('Timeline Questions', () => {
    it('should validate a valid timeline question', () => {
      const question = {
        id: '550e8400-e29b-41d4-a716-446655440006',
        type: 'TIMELINE',
        locale: 'ru',
        category: 'История',
        payload: {
          prompt: {
            ru: 'Расположите события в хронологическом порядке',
            en: 'Arrange events in chronological order'
          },
          items: [
            { 
              label: {
                ru: 'Революция 1917',
                en: '1917 Revolution'
              }, 
              year: 1917 
            },
            { 
              label: {
                ru: 'Вторая мировая война',
                en: 'World War II'
              }, 
              year: 1939 
            }
          ],
          clipId: 'melody-003'
        }
      };

      const result = validateQuestion(question);
      expect(result.success).toBe(true);
    });

    it('should reject timeline question with insufficient items', () => {
      const question = {
        id: '550e8400-e29b-41d4-a716-446655440007',
        type: 'TIMELINE',
        locale: 'ru',
        category: 'История',
        payload: {
          items: [
            { 
              label: {
                ru: 'Революция 1917',
                en: '1917 Revolution'
              }, 
              year: 1917 
            }
            // only one item, need at least 2
          ]
        }
      };

      const result = validateQuestion(question);
      expect(result.success).toBe(false);
    });
  });

  describe('Melody Questions', () => {
    it('should validate a valid melody question', () => {
      const question = {
        id: '550e8400-e29b-41d4-a716-446655440008',
        type: 'MELODY',
        locale: 'ru',
        category: 'Музыка',
        payload: {
          prompt: {
            ru: 'Угадайте мелодию:',
            en: 'Guess the melody:'
          },
          clipId: 'melody-001',
          answer: {
            ru: 'Моцарт - Симфония №40',
            en: 'Mozart - Symphony No. 40'
          },
          explanation: {
            ru: 'Это знаменитая симфония',
            en: 'This is a famous symphony'
          }
        }
      };

      const result = validateQuestion(question);
      expect(result.success).toBe(true);
    });

    it('should reject melody question without clipId', () => {
      const question = {
        id: '550e8400-e29b-41d4-a716-446655440009',
        type: 'MELODY',
        locale: 'ru',
        category: 'Музыка',
        payload: {
          prompt: {
            ru: 'Угадайте мелодию:',
            en: 'Guess the melody:'
          },
          answer: {
            ru: 'Моцарт - Симфония №40',
            en: 'Mozart - Symphony No. 40'
          }
          // missing clipId
        }
      };

      const result = validateQuestion(question);
      expect(result.success).toBe(false);
    });
  });

  describe('Scene Questions', () => {
    it('should validate a valid scene question', () => {
      const question = {
        id: '550e8400-e29b-41d4-a716-446655440010',
        type: 'SCENE',
        locale: 'ru',
        category: 'Кино',
        payload: {
          prompt: {
            ru: 'Из какого фильма этот кадр?',
            en: 'From which movie is this scene?'
          },
          stillId: 'scene-001',
          answer: {
            ru: 'Титаник',
            en: 'Titanic'
          },
          explanation: {
            ru: 'Кадр из знаменитого фильма',
            en: 'Scene from a famous movie'
          }
        }
      };

      const result = validateQuestion(question);
      expect(result.success).toBe(true);
    });

    it('should reject scene question without stillId', () => {
      const question = {
        id: '550e8400-e29b-41d4-a716-446655440011',
        type: 'SCENE',
        locale: 'ru',
        category: 'Кино',
        payload: {
          prompt: {
            ru: 'Из какого фильма этот кадр?',
            en: 'From which movie is this scene?'
          },
          answer: {
            ru: 'Титаник',
            en: 'Titanic'
          }
          // missing stillId
        }
      };

      const result = validateQuestion(question);
      expect(result.success).toBe(false);
    });
  });

  describe('Common Link Questions', () => {
    it('should validate a valid common link question', () => {
      const question = {
        id: '550e8400-e29b-41d4-a716-446655440012',
        type: 'COMMON_LINK',
        locale: 'ru',
        category: 'Логика',
        payload: {
          prompt: {
            ru: 'Найдите общую связь:',
            en: 'Find the common link:'
          },
          options: {
            ru: ['Москва', 'Санкт-Петербург', 'Новосибирск'],
            en: ['Moscow', 'Saint Petersburg', 'Novosibirsk']
          },
          answer: {
            ru: 'Города России',
            en: 'Russian cities'
          },
          synonyms: {
            ru: ['российские города', 'города РФ'],
            en: ['Russian cities', 'cities of Russia']
          },
          clipId: 'melody-004'
        }
      };

      const result = validateQuestion(question);
      expect(result.success).toBe(true);
    });
  });

  describe('GeoMap Questions', () => {
    it('should validate a valid geomap question', () => {
      const question = {
        id: '550e8400-e29b-41d4-a716-446655440013',
        type: 'GEOMAP',
        locale: 'ru',
        category: 'География',
        payload: {
          prompt: {
            ru: 'Найдите Москву на карте:',
            en: 'Find Moscow on the map:'
          },
          answer: { lat: 55.7558, lng: 37.6176 },
          toleranceKm: 50,
          explanation: {
            ru: 'Столица России',
            en: 'Capital of Russia'
          },
          clipId: 'melody-005'
        }
      };

      const result = validateQuestion(question);
      expect(result.success).toBe(true);
    });

    it('should reject geomap question with invalid coordinates', () => {
      const question = {
        id: '550e8400-e29b-41d4-a716-446655440014',
        type: 'GEOMAP',
        locale: 'ru',
        category: 'География',
        payload: {
          prompt: {
            ru: 'Найдите место на карте:',
            en: 'Find the location on the map:'
          },
          answer: { lat: 95, lng: 200 }, // invalid coordinates
          toleranceKm: 50
        }
      };

      const result = validateQuestion(question);
      expect(result.success).toBe(false);
    });
  });

  describe('Odd One Out Questions', () => {
    it('should validate a valid odd one out question', () => {
      const question = {
        id: '550e8400-e29b-41d4-a716-446655440015',
        type: 'ODD_ONE_OUT',
        locale: 'ru',
        category: 'Логика',
        payload: {
          prompt: {
            ru: 'Найдите лишнее слово:',
            en: 'Find the odd one out:'
          },
          options: {
            ru: ['яблоко', 'груша', 'банан', 'автомобиль'],
            en: ['apple', 'pear', 'banana', 'car']
          },
          oddIndex: 3,
          explanation: {
            ru: 'Автомобиль - не фрукт',
            en: 'Car is not a fruit'
          },
          clipId: 'melody-006'
        }
      };

      const result = validateQuestion(question);
      expect(result.success).toBe(true);
    });
  });

  describe('Final Questions', () => {
    it('should validate a valid final question with blitz type', () => {
      const question = {
        id: '550e8400-e29b-41d4-a716-446655440016',
        type: 'FINAL',
        locale: 'ru',
        category: 'Общие знания',
        payload: {
          prompt: {
            ru: 'Финал: сделайте ставку и ответьте',
            en: 'Final: make a bet and answer'
          },
          questionType: 'blitz',
          options: {
            ru: ['Да', 'Нет'],
            en: ['Yes', 'No']
          },
          answerIndex: 0,
          explanation: {
            ru: 'Правильный ответ',
            en: 'Correct answer'
          },
          clipId: 'melody-007'
        }
      };

      const result = validateQuestion(question);
      expect(result.success).toBe(true);
    });

    it('should validate a valid final question with factmyth type', () => {
      const question = {
        id: '550e8400-e29b-41d4-a716-446655440017',
        type: 'FINAL',
        locale: 'ru',
        category: 'Общие знания',
        payload: {
          prompt: {
            ru: 'Финал: сделайте ставку и ответьте',
            en: 'Final: make a bet and answer'
          },
          questionType: 'factmyth',
          statement: {
            ru: 'Земля круглая',
            en: 'The Earth is round'
          },
          isFact: true,
          explanation: {
            ru: 'Земля действительно круглая',
            en: 'The Earth is indeed round'
          },
          clipId: 'melody-008'
        }
      };

      const result = validateQuestion(question);
      expect(result.success).toBe(true);
    });
  });

  describe('General Validation', () => {
    it('should reject question with invalid type', () => {
      const question = {
        id: '550e8400-e29b-41d4-a716-446655440018',
        type: 'INVALID_TYPE',
        locale: 'ru',
        category: 'Тест',
        payload: {}
      };

      const result = validateQuestion(question);
      expect(result.success).toBe(false);
    });

    it('should reject question with invalid locale', () => {
      const question = {
        id: '550e8400-e29b-41d4-a716-446655440019',
        type: 'BLITZ',
        locale: 'INVALID_LOCALE',
        category: 'Тест',
        payload: {
          prompt: {
            ru: 'Test',
            en: 'Test'
          },
          options: {
            ru: ['A', 'B'],
            en: ['A', 'B']
          },
          answerIndex: 0
        }
      };

      const result = validateQuestion(question);
      expect(result.success).toBe(false);
    });

    it('should reject question with empty category', () => {
      const question = {
        id: '550e8400-e29b-41d4-a716-446655440020',
        type: 'BLITZ',
        locale: 'ru',
        category: '',
        payload: {
          prompt: {
            ru: 'Test',
            en: 'Test'
          },
          options: {
            ru: ['A', 'B'],
            en: ['A', 'B']
          },
          answerIndex: 0
        }
      };

      const result = validateQuestion(question);
      expect(result.success).toBe(false);
    });

    it('should reject question with difficulty out of range', () => {
      const question = {
        id: '550e8400-e29b-41d4-a716-446655440021',
        type: 'BLITZ',
        locale: 'ru',
        category: 'Тест',
        difficulty: 5, // out of range (1-3)
        payload: {
          prompt: {
            ru: 'Test',
            en: 'Test'
          },
          options: {
            ru: ['A', 'B'],
            en: ['A', 'B']
          },
          answerIndex: 0
        }
      };

      const result = validateQuestion(question);
      expect(result.success).toBe(false);
    });

    it('should reject question with too many tags', () => {
      const question = {
        id: '550e8400-e29b-41d4-a716-446655440022',
        type: 'BLITZ',
        locale: 'ru',
        category: 'Тест',
        payload: {
          prompt: {
            ru: 'Test',
            en: 'Test'
          },
          options: {
            ru: ['A', 'B'],
            en: ['A', 'B']
          },
          answerIndex: 0
        },
        tags: Array(25).fill('tag') // too many tags (max 20)
      };

      const result = validateQuestion(question);
      expect(result.success).toBe(false);
    });
  });
});
