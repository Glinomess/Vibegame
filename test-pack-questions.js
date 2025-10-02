#!/usr/bin/env node

/**
 * Test script specifically for pack-based question filtering
 * Demonstrates both Question table and Pack JSON filtering
 */

const baseUrl = 'http://localhost:3001';

async function testPackQuestions() {
  console.log('📦 Testing Pack-Based Question Filtering\n');

  // Test 1: Get all packs first
  console.log('1️⃣ Getting all available packs...');
  try {
    const packsResponse = await fetch(`${baseUrl}/api/packs`);
    const packs = await packsResponse.json();
    
    if (packsResponse.ok && Array.isArray(packs)) {
      console.log(`   ✅ Found ${packs.length} packs`);
      packs.slice(0, 3).forEach((pack, index) => {
        console.log(`   📦 Pack ${index + 1}:`, {
          id: pack.id?.substring(0, 8) + '...',
          titleRu: pack.titleRu,
          titleEn: pack.titleEn,
          locale: pack.locale,
          status: pack.status,
          hasRounds: !!pack.rounds
        });
      });
      
      // Test filtering by first pack
      if (packs.length > 0) {
        const firstPack = packs[0];
        console.log(`\n2️⃣ Testing questions for pack: ${firstPack.id}`);
        
        const questionsResponse = await fetch(`${baseUrl}/api/questions?packId=${firstPack.id}`);
        const questions = await questionsResponse.json();
        
        if (questionsResponse.ok) {
          console.log(`   ✅ Found ${Array.isArray(questions) ? questions.length : 0} questions in pack`);
          
          if (Array.isArray(questions) && questions.length > 0) {
            console.log('   🔍 Sample questions:');
            questions.slice(0, 2).forEach((q, i) => {
              console.log(`      Question ${i + 1}:`, {
                type: q.type,
                locale: q.locale,
                category: q.category,
                difficulty: q.difficulty
              });
            });
          }
        } else {
          console.log(`   ❌ Error: ${questions.error || 'Unknown error'}`);
        }
      }
    } else {
      console.log('   ❌ Failed to get packs or packs is not an array');
    }
  } catch (error) {
    console.log(`   ❌ Error fetching packs: ${error.message}`);
  }

  // Test 2: Test with non-existent pack
  console.log('\n3️⃣ Testing with non-existent pack...');
  try {
    const response = await fetch(`${baseUrl}/api/questions?packId=non-existent-pack`);
    const data = await response.json();
    
    if (response.ok) {
      console.log(`   ✅ Status: ${response.status}`);
      console.log(`   📊 Questions found: ${Array.isArray(data) ? data.length : 'N/A'}`);
    } else {
      console.log(`   ❌ Status: ${response.status}`);
      console.log(`   Error:`, data);
    }
  } catch (error) {
    console.log(`   ❌ Error: ${error.message}`);
  }

  // Test 3: Test pack filtering with additional filters
  console.log('\n4️⃣ Testing pack filtering with additional filters...');
  try {
    const response = await fetch(`${baseUrl}/api/questions?packId=sample-pack-ru-001&type=BLITZ&locale=ru`);
    const data = await response.json();
    
    if (response.ok) {
      console.log(`   ✅ Status: ${response.status}`);
      console.log(`   📊 Filtered questions found: ${Array.isArray(data) ? data.length : 'N/A'}`);
      
      if (Array.isArray(data) && data.length > 0) {
        console.log('   🔍 Sample filtered questions:');
        data.slice(0, 2).forEach((q, i) => {
          console.log(`      Question ${i + 1}:`, {
            type: q.type,
            locale: q.locale,
            category: q.category
          });
        });
      }
    } else {
      console.log(`   ❌ Status: ${response.status}`);
      console.log(`   Error:`, data);
    }
  } catch (error) {
    console.log(`   ❌ Error: ${error.message}`);
  }

  console.log('\n🏁 Pack-based testing completed!');
}

// Run the test
testPackQuestions().catch(console.error);
