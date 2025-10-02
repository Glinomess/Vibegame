#!/usr/bin/env node

/**
 * Test script for Pack Catalog system
 * This script tests the basic functionality of the pack catalog API
 */

const API_BASE = 'http://localhost:3000/api';

async function testPackCatalog() {
  console.log('🧪 Testing Pack Catalog System...\n');

  try {
    // Test 1: Create a test pack
    console.log('1. Creating test pack...');
    const testPack = {
      packId: 'test-pack-001',
      name: 'Test History Pack',
      description: 'A test pack for history questions',
      locale: 'ru',
      category: 'История',
      difficulty: 3,
      tags: ['история', 'тест', 'россия'],
      metadata: {
        author: 'Test Author',
        version: '1.0.0',
        created: new Date().toISOString()
      }
    };

    const createResponse = await fetch(`${API_BASE}/pack-catalog`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(testPack)
    });

    if (!createResponse.ok) {
      throw new Error(`Failed to create pack: ${createResponse.status} ${createResponse.statusText}`);
    }

    const createdPack = await createResponse.json();
    console.log('✅ Pack created successfully:', createdPack.packId);

    // Test 2: Get all packs
    console.log('\n2. Fetching all packs...');
    const getResponse = await fetch(`${API_BASE}/pack-catalog`);
    
    if (!getResponse.ok) {
      throw new Error(`Failed to fetch packs: ${getResponse.status} ${getResponse.statusText}`);
    }

    const packs = await getResponse.json();
    console.log(`✅ Found ${packs.length} packs`);

    // Test 3: Get specific pack
    console.log('\n3. Fetching specific pack...');
    const specificPackResponse = await fetch(`${API_BASE}/pack-catalog/${testPack.packId}`);
    
    if (!specificPackResponse.ok) {
      throw new Error(`Failed to fetch specific pack: ${specificPackResponse.status} ${specificPackResponse.statusText}`);
    }

    const specificPack = await specificPackResponse.json();
    console.log('✅ Specific pack fetched:', specificPack.name);

    // Test 4: Update pack
    console.log('\n4. Updating pack...');
    const updateData = {
      name: 'Updated Test History Pack',
      difficulty: 4,
      tags: ['история', 'тест', 'россия', 'обновлено']
    };

    const updateResponse = await fetch(`${API_BASE}/pack-catalog/${testPack.packId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(updateData)
    });

    if (!updateResponse.ok) {
      throw new Error(`Failed to update pack: ${updateResponse.status} ${updateResponse.statusText}`);
    }

    const updatedPack = await updateResponse.json();
    console.log('✅ Pack updated successfully:', updatedPack.name);

    // Test 5: Add validation result
    console.log('\n5. Adding validation result...');
    const validationData = {
      type: 'DUPLICATE_CHECK',
      status: 'PASSED',
      issues: [],
      score: 95,
      details: {
        duplicatesFound: 0,
        totalQuestions: 10,
        validationTime: 1.2
      }
    };

    const validationResponse = await fetch(`${API_BASE}/pack-catalog/${testPack.packId}/validation`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(validationData)
    });

    if (!validationResponse.ok) {
      throw new Error(`Failed to add validation: ${validationResponse.status} ${validationResponse.statusText}`);
    }

    const validation = await validationResponse.json();
    console.log('✅ Validation added successfully:', validation.type);

    // Test 6: Get pack with validations
    console.log('\n6. Fetching pack with validations...');
    const packWithValidationsResponse = await fetch(`${API_BASE}/pack-catalog/${testPack.packId}?includeValidations=true`);
    
    if (!packWithValidationsResponse.ok) {
      throw new Error(`Failed to fetch pack with validations: ${packWithValidationsResponse.status} ${packWithValidationsResponse.statusText}`);
    }

    const packWithValidations = await packWithValidationsResponse.json();
    console.log(`✅ Pack with ${packWithValidations.validations?.length || 0} validations fetched`);

    // Test 7: Search packs
    console.log('\n7. Searching packs...');
    const searchResponse = await fetch(`${API_BASE}/pack-catalog/search?category=История&difficulty=3`);
    
    if (!searchResponse.ok) {
      throw new Error(`Failed to search packs: ${searchResponse.status} ${searchResponse.statusText}`);
    }

    const searchResults = await searchResponse.json();
    console.log(`✅ Found ${searchResults.length} packs matching search criteria`);

    // Test 8: Get pack metrics
    console.log('\n8. Fetching pack metrics...');
    const metricsResponse = await fetch(`${API_BASE}/pack-catalog/metrics?period=weekly`);
    
    if (!metricsResponse.ok) {
      throw new Error(`Failed to fetch metrics: ${metricsResponse.status} ${metricsResponse.statusText}`);
    }

    const metrics = await metricsResponse.json();
    console.log('✅ Metrics fetched:', metrics);

    // Test 9: Delete pack (cleanup)
    console.log('\n9. Cleaning up - deleting test pack...');
    const deleteResponse = await fetch(`${API_BASE}/pack-catalog/${testPack.packId}`, {
      method: 'DELETE'
    });

    if (!deleteResponse.ok) {
      throw new Error(`Failed to delete pack: ${deleteResponse.status} ${deleteResponse.statusText}`);
    }

    console.log('✅ Test pack deleted successfully');

    console.log('\n🎉 All tests passed! Pack Catalog system is working correctly.');

  } catch (error) {
    console.error('\n❌ Test failed:', error.message);
    process.exit(1);
  }
}

// Run the test
if (require.main === module) {
  testPackCatalog();
}

module.exports = { testPackCatalog };
