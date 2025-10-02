#!/usr/bin/env node

/**
 * Test script for the enhanced questions API
 * Tests filtering by type, locale, category, and packId
 */

const baseUrl = 'http://localhost:3001';

async function testQuestionsAPI() {
  console.log('🧪 Testing Enhanced Questions API\n');

  const testCases = [
    {
      name: 'Get all questions',
      url: '/api/questions',
    },
    {
      name: 'Filter by type (BLITZ)',
      url: '/api/questions?type=BLITZ',
    },
    {
      name: 'Filter by locale (ru)',
      url: '/api/questions?locale=ru',
    },
    {
      name: 'Filter by category (history)',
      url: '/api/questions?category=history',
    },
    {
      name: 'Filter by packId (if exists)',
      url: '/api/questions?packId=sample-pack-ru-001',
    },
    {
      name: 'Combined filters: type + locale',
      url: '/api/questions?type=BLITZ&locale=ru',
    },
    {
      name: 'Combined filters: type + category',
      url: '/api/questions?type=BLITZ&category=history',
    },
    {
      name: 'Combined filters: locale + category',
      url: '/api/questions?locale=ru&category=history',
    },
    {
      name: 'All filters combined',
      url: '/api/questions?type=BLITZ&locale=ru&category=history',
    },
  ];

  for (const testCase of testCases) {
    try {
      console.log(`\n📋 ${testCase.name}`);
      console.log(`   URL: ${testCase.url}`);
      
      const response = await fetch(`${baseUrl}${testCase.url}`);
      const data = await response.json();
      
      if (response.ok) {
        console.log(`   ✅ Status: ${response.status}`);
        console.log(`   📊 Questions found: ${Array.isArray(data) ? data.length : 'N/A'}`);
        
        if (Array.isArray(data) && data.length > 0) {
          const sample = data[0];
          console.log(`   🔍 Sample question:`, {
            id: sample.id?.substring(0, 8) + '...',
            type: sample.type,
            locale: sample.locale,
            category: sample.category,
            packId: sample.packId || 'N/A'
          });
        }
      } else {
        console.log(`   ❌ Status: ${response.status}`);
        console.log(`   Error:`, data);
      }
    } catch (error) {
      console.log(`   ❌ Error: ${error.message}`);
    }
  }

  console.log('\n🏁 Testing completed!');
}

// Run the test
testQuestionsAPI().catch(console.error);