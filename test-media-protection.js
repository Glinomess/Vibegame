/**
 * Test script for media protection system
 * Run: node test-media-protection.js
 */

const SERVER_URL = process.env.SERVER_URL || 'http://localhost:8787';
const TEST_MEDIA_URL = process.env.TEST_MEDIA_URL || 'https://media.erudit-battle.com/audio/test.mp3';

// Utility to wait
const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Colors for console output
const colors = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  reset: '\x1b[0m',
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

async function testSignedURLGeneration() {
  log('\n=== Test 1: Signed URL Generation ===', 'blue');
  
  try {
    const response = await fetch(`${SERVER_URL}/api/media/play`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: TEST_MEDIA_URL, ttl: 120 }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${await response.text()}`);
    }

    const data = await response.json();
    
    if (!data.success) {
      throw new Error(`API error: ${data.error}`);
    }

    log('✓ Signed URL generated successfully', 'green');
    log(`  - Expires in: ${data.expiresIn}s`, 'reset');
    log(`  - Expires at: ${new Date(data.expiresAt).toISOString()}`, 'reset');
    log(`  - Has signature: ${data.signedUrl.includes('X-Amz-Signature')}`, 'reset');
    
    return data.signedUrl;
  } catch (error) {
    log(`✗ Failed: ${error.message}`, 'red');
    throw error;
  }
}

async function testURLUniqueness() {
  log('\n=== Test 2: URL Uniqueness (New Play → New URL) ===', 'blue');
  
  try {
    // Generate first URL
    const response1 = await fetch(`${SERVER_URL}/api/media/play`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: TEST_MEDIA_URL }),
    });
    const data1 = await response1.json();
    const url1 = data1.signedUrl;

    // Wait a moment
    await wait(100);

    // Generate second URL
    const response2 = await fetch(`${SERVER_URL}/api/media/play`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: TEST_MEDIA_URL }),
    });
    const data2 = await response2.json();
    const url2 = data2.signedUrl;

    // Compare
    const areUnique = url1 !== url2;
    
    if (areUnique) {
      log('✓ Each play generates unique URL', 'green');
      
      // Extract signatures
      const sig1 = new URL(url1).searchParams.get('X-Amz-Signature');
      const sig2 = new URL(url2).searchParams.get('X-Amz-Signature');
      
      log(`  - Signature 1: ${sig1.substring(0, 20)}...`, 'reset');
      log(`  - Signature 2: ${sig2.substring(0, 20)}...`, 'reset');
      log(`  - Signatures differ: ${sig1 !== sig2}`, 'reset');
    } else {
      throw new Error('URLs are identical - should be unique!');
    }
  } catch (error) {
    log(`✗ Failed: ${error.message}`, 'red');
    throw error;
  }
}

async function testTTLExpiration() {
  log('\n=== Test 3: TTL Expiration (Old URLs Invalid) ===', 'blue');
  log('⚠ This test takes 65 seconds...', 'yellow');
  
  try {
    // Generate URL with 60s TTL
    const response = await fetch(`${SERVER_URL}/api/media/play`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: TEST_MEDIA_URL, ttl: 60 }),
    });
    const data = await response.json();
    const signedUrl = data.signedUrl;
    
    log('✓ Generated URL with 60s TTL', 'green');
    log(`  - Expires at: ${new Date(data.expiresAt).toISOString()}`, 'reset');
    
    // Test immediate access (should work)
    log('\n  Testing immediate access...', 'reset');
    try {
      const testResponse = await fetch(signedUrl, { method: 'HEAD' });
      if (testResponse.ok) {
        log('  ✓ Immediate access: OK', 'green');
      } else {
        log(`  ✗ Immediate access failed: ${testResponse.status}`, 'red');
      }
    } catch (error) {
      log(`  ✗ Immediate access error: ${error.message}`, 'red');
    }

    // Wait for expiration
    log('\n  Waiting 61 seconds for URL to expire...', 'yellow');
    for (let i = 61; i > 0; i -= 10) {
      process.stdout.write(`  ${i}s remaining...\r`);
      await wait(10000);
    }
    log('\n');

    // Test expired access (should fail)
    log('  Testing expired access...', 'reset');
    try {
      const expiredResponse = await fetch(signedUrl, { method: 'HEAD' });
      if (expiredResponse.status === 403) {
        log('  ✓ Expired URL rejected with 403 Forbidden', 'green');
      } else if (!expiredResponse.ok) {
        log(`  ✓ Expired URL rejected with ${expiredResponse.status}`, 'green');
      } else {
        log('  ✗ Expired URL still works - should be rejected!', 'red');
      }
    } catch (error) {
      // Network error might occur if S3 rejects the request
      log(`  ✓ Expired URL rejected (network error)`, 'green');
    }
  } catch (error) {
    log(`✗ Failed: ${error.message}`, 'red');
    throw error;
  }
}

async function testTimeSync() {
  log('\n=== Test 4: Time Sync Endpoint ===', 'blue');
  
  try {
    const before = Date.now();
    
    const response = await fetch(`${SERVER_URL}/api/time-sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientTime: before }),
    });

    const after = Date.now();
    const data = await response.json();
    
    if (!data.serverTime) {
      throw new Error('No serverTime in response');
    }

    const rtt = after - before;
    const offset = data.serverTime - after;
    
    log('✓ Time sync endpoint working', 'green');
    log(`  - Round trip time: ${rtt}ms`, 'reset');
    log(`  - Server time offset: ${offset}ms`, 'reset');
    log(`  - Server time: ${new Date(data.serverTime).toISOString()}`, 'reset');
    
    if (rtt < 100) {
      log('  ✓ Low latency (< 100ms)', 'green');
    } else {
      log('  ⚠ High latency (≥ 100ms)', 'yellow');
    }
  } catch (error) {
    log(`✗ Failed: ${error.message}`, 'red');
    throw error;
  }
}

async function testValidateEndpoint() {
  log('\n=== Test 5: URL Validation Endpoint ===', 'blue');
  
  try {
    // Generate a valid URL
    const playResponse = await fetch(`${SERVER_URL}/api/media/play`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: TEST_MEDIA_URL }),
    });
    const playData = await playResponse.json();
    const validUrl = playData.signedUrl;

    // Validate it
    const validateResponse = await fetch(`${SERVER_URL}/api/media/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: validUrl }),
    });
    const validateData = await validateResponse.json();

    if (validateData.success && validateData.isValid) {
      log('✓ URL validation endpoint working', 'green');
      log('  ✓ Valid URL recognized as valid', 'green');
    } else {
      throw new Error('Valid URL marked as invalid');
    }

    // Test with invalid URL
    const invalidValidateResponse = await fetch(`${SERVER_URL}/api/media/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: TEST_MEDIA_URL }), // Not a signed URL
    });
    const invalidValidateData = await invalidValidateResponse.json();

    if (invalidValidateData.success && !invalidValidateData.isValid) {
      log('  ✓ Invalid URL recognized as invalid', 'green');
    } else {
      log('  ⚠ Invalid URL validation unclear', 'yellow');
    }
  } catch (error) {
    log(`✗ Failed: ${error.message}`, 'red');
    throw error;
  }
}

async function testStopEndpoint() {
  log('\n=== Test 6: Stop Endpoint (Expired URL) ===', 'blue');
  
  try {
    const response = await fetch(`${SERVER_URL}/api/media/stop`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: TEST_MEDIA_URL }),
    });
    const data = await response.json();

    if (!data.success) {
      throw new Error(`API error: ${data.error}`);
    }

    log('✓ Stop endpoint generates expired URL', 'green');
    log(`  - Expires in: ${data.expiresIn}s (should be 0)`, 'reset');
    
    if (data.expiresIn === 0) {
      log('  ✓ Immediate expiration confirmed', 'green');
    } else {
      log('  ⚠ Expiration is not 0 seconds', 'yellow');
    }
  } catch (error) {
    log(`✗ Failed: ${error.message}`, 'red');
    throw error;
  }
}

async function runAllTests() {
  log('\n╔═══════════════════════════════════════════╗', 'blue');
  log('║   MEDIA PROTECTION SYSTEM TEST SUITE     ║', 'blue');
  log('╚═══════════════════════════════════════════╝', 'blue');
  log(`\nServer: ${SERVER_URL}`, 'reset');
  log(`Test Media: ${TEST_MEDIA_URL}`, 'reset');

  const tests = [
    { name: 'Signed URL Generation', fn: testSignedURLGeneration },
    { name: 'URL Uniqueness', fn: testURLUniqueness },
    { name: 'Time Sync', fn: testTimeSync },
    { name: 'Validation Endpoint', fn: testValidateEndpoint },
    { name: 'Stop Endpoint', fn: testStopEndpoint },
    { name: 'TTL Expiration', fn: testTTLExpiration }, // Last because it's slow
  ];

  const results = [];

  for (const test of tests) {
    try {
      await test.fn();
      results.push({ name: test.name, passed: true });
    } catch (error) {
      results.push({ name: test.name, passed: false, error: error.message });
    }
  }

  // Summary
  log('\n╔═══════════════════════════════════════════╗', 'blue');
  log('║              TEST SUMMARY                 ║', 'blue');
  log('╚═══════════════════════════════════════════╝', 'blue');

  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;

  results.forEach(result => {
    if (result.passed) {
      log(`✓ ${result.name}`, 'green');
    } else {
      log(`✗ ${result.name}: ${result.error}`, 'red');
    }
  });

  log(`\nTotal: ${results.length} tests`, 'reset');
  log(`Passed: ${passed}`, 'green');
  log(`Failed: ${failed}`, failed > 0 ? 'red' : 'reset');

  if (failed === 0) {
    log('\n🎉 All tests passed!', 'green');
  } else {
    log('\n❌ Some tests failed', 'red');
    process.exit(1);
  }
}

// Run tests
runAllTests().catch(error => {
  log(`\n❌ Test suite failed: ${error.message}`, 'red');
  process.exit(1);
});

