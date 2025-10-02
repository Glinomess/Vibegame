const fs = require('fs');
const path = require('path');

// Test data
const testQuestions = [
  {
    type: "BLITZ",
    locale: "ru",
    category: "GENERAL",
    difficulty: 3,
    payload: {
      prompt: "Какая столица России?",
      options: ["Москва", "Санкт-Петербург", "Новосибирск", "Екатеринбург"],
      answerIndex: 0,
      answer: "Москва",
      explanation: "Москва является столицей России с 1918 года"
    },
    source: "test-import",
    tags: ["география", "столицы", "Россия"]
  },
  {
    type: "FACT_MYTH",
    locale: "ru",
    category: "SCIENCE",
    difficulty: 2,
    payload: {
      statement: "Земля вращается вокруг Солнца",
      isFact: true,
      explanation: "Земля действительно вращается вокруг Солнца по эллиптической орбите"
    },
    source: "test-import",
    tags: ["астрономия", "планеты"]
  }
];

// Test invalid data
const invalidQuestions = [
  {
    type: "INVALID_TYPE",
    locale: "ru",
    category: "GENERAL",
    payload: {
      prompt: "Invalid question"
    }
  },
  {
    type: "BLITZ",
    locale: "ru",
    category: "GENERAL",
    payload: {
      prompt: "Missing options",
      // Missing required options field
    }
  }
];

async function testImport() {
  const baseUrl = 'http://localhost:8787';
  
  console.log('🧪 Testing question import functionality...\n');
  
  // Test 1: Import valid questions
  console.log('1. Testing valid questions import...');
  try {
    const response = await fetch(`${baseUrl}/api/admin/questions/import`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(testQuestions)
    });
    
    const result = await response.json();
    console.log('✅ Valid questions import result:', result);
  } catch (error) {
    console.error('❌ Valid questions import failed:', error.message);
  }
  
  // Test 2: Import invalid questions
  console.log('\n2. Testing invalid questions import...');
  try {
    const response = await fetch(`${baseUrl}/api/admin/questions/import`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(invalidQuestions)
    });
    
    const result = await response.json();
    console.log('✅ Invalid questions import result:', result);
  } catch (error) {
    console.error('❌ Invalid questions import failed:', error.message);
  }
  
  // Test 3: Get questions
  console.log('\n3. Testing get questions...');
  try {
    const response = await fetch(`${baseUrl}/api/admin/questions?limit=10`);
    const result = await response.json();
    console.log('✅ Get questions result:', {
      total: result.total,
      count: result.questions.length,
      hasMore: result.hasMore
    });
  } catch (error) {
    console.error('❌ Get questions failed:', error.message);
  }
  
  // Test 4: Get questions with filters
  console.log('\n4. Testing get questions with filters...');
  try {
    const response = await fetch(`${baseUrl}/api/admin/questions?type=BLITZ&locale=ru&limit=5`);
    const result = await response.json();
    console.log('✅ Get filtered questions result:', {
      total: result.total,
      count: result.questions.length,
      hasMore: result.hasMore
    });
  } catch (error) {
    console.error('❌ Get filtered questions failed:', error.message);
  }
  
  // Test 5: Get question statistics
  console.log('\n5. Testing get question statistics...');
  try {
    const response = await fetch(`${baseUrl}/api/admin/questions/stats`);
    const result = await response.json();
    console.log('✅ Get statistics result:', result);
  } catch (error) {
    console.error('❌ Get statistics failed:', error.message);
  }
  
  console.log('\n🎉 Import testing completed!');
}

// Run tests
testImport().catch(console.error);
