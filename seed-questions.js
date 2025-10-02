#!/usr/bin/env node

/**
 * Скрипт для добавления тестовых вопросов в базу данных
 * 
 * Запуск: node seed-questions.js
 */

const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const testQuestions = [
  // Blitz вопросы
  {
    type: 'BLITZ',
    locale: 'ru',
    category: 'История',
    difficulty: 5,
    payload: {
      prompt: 'В каком году была основана Москва?',
      options: ['1147', '1247', '1047', '1347'],
      answerIndex: 0,
      answer: '1147',
      explanation: 'Москва была основана в 1147 году князем Юрием Долгоруким'
    },
    source: 'manual',
    tags: ['история', 'россия', 'города'],
    status: 'APPROVED'
  },
  {
    type: 'BLITZ',
    locale: 'ru',
    category: 'География',
    difficulty: 3,
    payload: {
      prompt: 'Какая река протекает через Париж?',
      options: ['Сена', 'Луара', 'Рона', 'Гаронна'],
      answerIndex: 0,
      answer: 'Сена',
      explanation: 'Сена протекает через Париж и впадает в Ла-Манш'
    },
    source: 'manual',
    tags: ['география', 'франция', 'реки'],
    status: 'APPROVED'
  },
  {
    type: 'BLITZ',
    locale: 'en',
    category: 'Science',
    difficulty: 7,
    payload: {
      prompt: 'How many planets are in our solar system?',
      options: ['8', '9', '7', '10'],
      answerIndex: 0,
      answer: '8',
      explanation: 'There are 8 planets in our solar system (Pluto was reclassified as a dwarf planet in 2006)'
    },
    source: 'manual',
    tags: ['science', 'astronomy', 'planets'],
    status: 'APPROVED'
  },

  // Fact/Myth вопросы
  {
    type: 'FACT_MYTH',
    locale: 'ru',
    category: 'Наука',
    difficulty: 6,
    payload: {
      statement: 'Человек использует только 10% своего мозга',
      isFact: false,
      explanation: 'Это миф. Человек использует практически весь мозг, просто не одновременно',
      factLabel: 'Факт',
      mythLabel: 'Миф'
    },
    source: 'manual',
    tags: ['наука', 'мозг', 'мифы'],
    status: 'APPROVED'
  },
  {
    type: 'FACT_MYTH',
    locale: 'ru',
    category: 'История',
    difficulty: 4,
    payload: {
      statement: 'Наполеон был низкого роста',
      isFact: false,
      explanation: 'Рост Наполеона составлял 168 см, что было средним для того времени',
      factLabel: 'Факт',
      mythLabel: 'Миф'
    },
    source: 'manual',
    tags: ['история', 'наполеон', 'рост'],
    status: 'APPROVED'
  },

  // Timeline вопросы
  {
    type: 'TIMELINE',
    locale: 'ru',
    category: 'История',
    difficulty: 8,
    payload: {
      prompt: 'Расположите события в хронологическом порядке:',
      items: [
        { id: '1', label: 'Падение Берлинской стены', year: 1989, description: 'Символ окончания холодной войны' },
        { id: '2', label: 'Полет Гагарина в космос', year: 1961, description: 'Первый человек в космосе' },
        { id: '3', label: 'Вторая мировая война', year: 1939, description: 'Начало самой кровопролитной войны' },
        { id: '4', label: 'Революция 1917 года', year: 1917, description: 'Октябрьская революция в России' }
      ]
    },
    source: 'manual',
    tags: ['история', 'хронология', '20 век'],
    status: 'APPROVED'
  },

  // Odd One Out вопросы
  {
    type: 'ODD_ONE_OUT',
    locale: 'ru',
    category: 'География',
    difficulty: 4,
    payload: {
      prompt: 'Найдите лишнее:',
      items: ['Москва', 'Санкт-Петербург', 'Новосибирск', 'Лондон'],
      oddIndex: 3,
      explanation: 'Лондон - столица Великобритании, остальные города находятся в России'
    },
    source: 'manual',
    tags: ['география', 'города', 'столицы'],
    status: 'APPROVED'
  },

  // Common Link вопросы
  {
    type: 'COMMON_LINK',
    locale: 'ru',
    category: 'Литература',
    difficulty: 6,
    payload: {
      prompt: 'Что объединяет эти произведения?',
      items: ['Война и мир', 'Анна Каренина', 'Воскресение'],
      answer: 'Лев Толстой',
      synonyms: ['Толстой', 'Лев Николаевич Толстой'],
      hint: 'Автор всех произведений',
      explanation: 'Все произведения написаны Львом Толстым'
    },
    source: 'manual',
    tags: ['литература', 'толстой', 'авторы'],
    status: 'APPROVED'
  },

  // GeoMap вопросы
  {
    type: 'GEOMAP',
    locale: 'ru',
    category: 'География',
    difficulty: 5,
    payload: {
      prompt: 'Покажите на карте столицу Франции',
      answer: { lat: 48.8566, lng: 2.3522 },
      toleranceKm: 50,
      explanation: 'Париж находится на координатах 48.8566°N, 2.3522°E'
    },
    source: 'manual',
    tags: ['география', 'париж', 'столицы', 'координаты'],
    status: 'APPROVED'
  },

  // Melody вопросы
  {
    type: 'MELODY',
    locale: 'ru',
    category: 'Музыка',
    difficulty: 7,
    payload: {
      prompt: 'Угадайте мелодию',
      clipId: 'melody_001',
      answer: 'Марш Мендельсона',
      explanation: 'Это знаменитый свадебный марш из оперы "Сон в летнюю ночь"'
    },
    source: 'manual',
    tags: ['музыка', 'классика', 'мендельсон'],
    status: 'APPROVED'
  },

  // Scene вопросы
  {
    type: 'SCENE',
    locale: 'ru',
    category: 'Кино',
    difficulty: 6,
    payload: {
      prompt: 'Из какого фильма этот кадр?',
      stillId: 'scene_001',
      answer: 'Титаник',
      explanation: 'Это кадр из фильма "Титаник" режиссера Джеймса Кэмерона'
    },
    source: 'manual',
    tags: ['кино', 'титаник', 'кэмерон'],
    status: 'APPROVED'
  }
];

async function seedQuestions() {
  console.log('🌱 Начинаем добавление тестовых вопросов...');
  
  try {
    // Очищаем существующие тестовые вопросы
    await prisma.question.deleteMany({
      where: {
        source: 'manual'
      }
    });
    console.log('🗑️ Удалены существующие тестовые вопросы');

    // Добавляем новые вопросы
    for (const question of testQuestions) {
      await prisma.question.create({
        data: question
      });
      console.log(`✅ Добавлен вопрос: ${question.payload.prompt || question.payload.statement || 'Без текста'}`);
    }

    console.log(`🎉 Успешно добавлено ${testQuestions.length} тестовых вопросов!`);
    
    // Показываем статистику
    const stats = await prisma.question.groupBy({
      by: ['type', 'locale'],
      _count: { id: true }
    });
    
    console.log('\n📊 Статистика по типам и языкам:');
    stats.forEach(stat => {
      console.log(`  ${stat.type} (${stat.locale}): ${stat._count.id} вопросов`);
    });

  } catch (error) {
    console.error('❌ Ошибка при добавлении вопросов:', error);
  } finally {
    await prisma.$disconnect();
  }
}

// Запускаем только если файл выполняется напрямую
if (require.main === module) {
  seedQuestions().catch(console.error);
}

module.exports = { seedQuestions, testQuestions };
