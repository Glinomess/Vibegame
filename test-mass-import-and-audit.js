#!/usr/bin/env node

/**
 * Test script for mass import and media audit functionality
 * Tests both the import script and the media audit endpoint
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const SERVER_URL = 'http://localhost:8787';
const TEST_PACKS_DIR = 'test-packs';

// Colors for console output
const colors = {
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  reset: '\x1b[0m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function createTestPack() {
  const testPack = {
    id: "test-pack-audit-001",
    name: "Test Pack for Media Audit",
    description: "Test pack with placeholder media for audit testing",
    locale: "ru",
    version: "1.0.0",
    author: "Test Author",
    category: "TEST",
    tags: ["test", "audit"],
    difficulty: 2,
    questions: [
      {
        type: "MELODY",
        locale: "ru",
        category: "MUSIC",
        difficulty: 2,
        payload: {
          prompt: "Угадайте мелодию",
          clipId: "placeholder-audio-001",
          answer: "Test Song",
          isPlaceholder: true,
          requiresReplacement: true
        },
        source: "test-pack",
        tags: ["музыка", "мелодия"]
      },
      {
        type: "SCENE",
        locale: "ru",
        category: "CINEMA",
        difficulty: 3,
        payload: {
          prompt: "Угадайте фильм",
          stillId: "placeholder-video-001",
          answer: "Test Movie",
          isPlaceholder: true,
          requiresReplacement: true
        },
        source: "test-pack",
        tags: ["кино", "сцена"]
      },
      {
        type: "BLITZ",
        locale: "ru",
        category: "GENERAL",
        difficulty: 1,
        payload: {
          prompt: "Обычный вопрос без медиа",
          options: ["Вариант 1", "Вариант 2", "Вариант 3", "Вариант 4"],
          answerIndex: 0,
          answer: "Вариант 1",
          explanation: "Правильный ответ"
        },
        source: "test-pack",
        tags: ["общее"]
      }
    ]
  };

  // Create test packs directory if it doesn't exist
  if (!fs.existsSync(TEST_PACKS_DIR)) {
    fs.mkdirSync(TEST_PACKS_DIR, { recursive: true });
  }

  // Write test pack file
  const packPath = path.join(TEST_PACKS_DIR, 'pack_test_audit.json');
  fs.writeFileSync(packPath, JSON.stringify(testPack, null, 2));
  
  log(`✅ Created test pack: ${packPath}`, 'green');
  return packPath;
}

async function testMediaAuditEndpoint() {
  log('\n🔍 Testing media audit endpoint...', 'blue');
  
  try {
    const response = await fetch(`${SERVER_URL}/api/admin/audit/media-placeholders`);
    const data = await response.json();
    
    if (response.ok && data.success) {
      log(`✅ Media audit endpoint working`, 'green');
      log(`📊 Found ${data.stats.placeholderQuestions} questions with placeholder media`, 'blue');
      log(`   - MELODY: ${data.stats.byType.MELODY}`, 'blue');
      log(`   - SCENE: ${data.stats.byType.SCENE}`, 'blue');
      log(`   - Total questions: ${data.stats.totalQuestions}`, 'blue');
      
      if (data.questions.length > 0) {
        log('\n📋 Sample placeholder questions:', 'yellow');
        data.questions.slice(0, 3).forEach((q, i) => {
          log(`   ${i + 1}. ${q.type} - ${q.placeholderValue} (Pack: ${q.packId || 'unknown'})`, 'yellow');
        });
      }
      
      return true;
    } else {
      log(`❌ Media audit endpoint failed: ${data.error || 'Unknown error'}`, 'red');
      return false;
    }
  } catch (error) {
    log(`❌ Media audit endpoint error: ${error.message}`, 'red');
    return false;
  }
}

async function testMassImport() {
  log('\n📦 Testing mass import script...', 'blue');
  
  const packPath = createTestPack();
  
  try {
    // Test the import using curl directly
    const curlCommand = `curl -s -X POST ${SERVER_URL}/api/admin/questions/import -H "Content-Type: application/json" --data-binary "@${packPath}"`;
    const response = execSync(curlCommand, { encoding: 'utf8' });
    
    const data = JSON.parse(response);
    
    if (data.inserted > 0) {
      log(`✅ Mass import working - imported ${data.inserted} questions`, 'green');
      return true;
    } else {
      log(`⚠️  Mass import completed but no questions imported`, 'yellow');
      log(`   Response: ${response}`, 'yellow');
      return false;
    }
  } catch (error) {
    log(`❌ Mass import error: ${error.message}`, 'red');
    return false;
  }
}

async function testScripts() {
  log('\n🔧 Testing import scripts...', 'blue');
  
  try {
    // Test bash script (if available)
    if (process.platform !== 'win32') {
      log('Testing bash script...', 'blue');
      const bashResult = execSync(`bash scripts/mass-import.sh ${SERVER_URL} ${TEST_PACKS_DIR}`, { 
        encoding: 'utf8',
        stdio: 'pipe'
      });
      log('✅ Bash script executed successfully', 'green');
    }
    
    // Test batch script (if on Windows)
    if (process.platform === 'win32') {
      log('Testing batch script...', 'blue');
      const batchResult = execSync(`scripts\\mass-import.bat ${SERVER_URL} ${TEST_PACKS_DIR}`, { 
        encoding: 'utf8',
        stdio: 'pipe'
      });
      log('✅ Batch script executed successfully', 'green');
    }
    
    return true;
  } catch (error) {
    log(`⚠️  Script test failed: ${error.message}`, 'yellow');
    return false;
  }
}

async function cleanup() {
  log('\n🧹 Cleaning up test files...', 'blue');
  
  try {
    if (fs.existsSync(TEST_PACKS_DIR)) {
      fs.rmSync(TEST_PACKS_DIR, { recursive: true, force: true });
      log('✅ Cleaned up test files', 'green');
    }
  } catch (error) {
    log(`⚠️  Cleanup warning: ${error.message}`, 'yellow');
  }
}

async function main() {
  log('🚀 Starting mass import and media audit tests...', 'blue');
  log(`Server URL: ${SERVER_URL}`, 'blue');
  
  const results = {
    mediaAudit: false,
    massImport: false,
    scripts: false
  };
  
  try {
    // Test media audit endpoint
    results.mediaAudit = await testMediaAuditEndpoint();
    
    // Test mass import
    results.massImport = await testMassImport();
    
    // Test scripts
    results.scripts = await testScripts();
    
    // Final results
    log('\n📊 Test Results:', 'blue');
    log(`Media Audit Endpoint: ${results.mediaAudit ? '✅ PASS' : '❌ FAIL'}`, results.mediaAudit ? 'green' : 'red');
    log(`Mass Import API: ${results.massImport ? '✅ PASS' : '❌ FAIL'}`, results.massImport ? 'green' : 'red');
    log(`Import Scripts: ${results.scripts ? '✅ PASS' : '❌ FAIL'}`, results.scripts ? 'green' : 'red');
    
    const allPassed = Object.values(results).every(r => r);
    if (allPassed) {
      log('\n🎉 All tests passed!', 'green');
    } else {
      log('\n⚠️  Some tests failed. Check the output above for details.', 'yellow');
    }
    
  } catch (error) {
    log(`\n❌ Test suite error: ${error.message}`, 'red');
  } finally {
    await cleanup();
  }
}

// Run the tests
if (require.main === module) {
  main().catch(console.error);
}

module.exports = { testMediaAuditEndpoint, testMassImport, testScripts };

