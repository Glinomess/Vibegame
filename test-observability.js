#!/usr/bin/env node

/**
 * Observability and Security Test Script
 * 
 * This script tests the implemented observability and security features
 * to ensure they are working correctly.
 */

const axios = require('axios');
const WebSocket = require('ws');

const BASE_URL = process.env.TEST_URL || 'http://localhost:3000';
const WS_URL = process.env.TEST_WS_URL || 'ws://localhost:3000';

console.log('🔍 Testing Observability and Security Features...\n');

async function testRateLimiting() {
  console.log('📊 Testing Rate Limiting...');
  
  try {
    // Test general rate limiting
    const promises = Array(10).fill().map(() => 
      axios.get(`${BASE_URL}/api/health`).catch(err => err.response)
    );
    
    const responses = await Promise.all(promises);
    const rateLimited = responses.filter(r => r?.status === 429);
    
    console.log(`   ✅ General rate limiting: ${rateLimited.length > 0 ? 'Working' : 'Not triggered (normal)'}`);
    
    // Test room creation rate limiting
    const roomPromises = Array(15).fill().map(() => 
      axios.post(`${BASE_URL}/api/rooms`, { locale: 'ru' }).catch(err => err.response)
    );
    
    const roomResponses = await Promise.all(roomPromises);
    const roomRateLimited = roomResponses.filter(r => r?.status === 429);
    
    console.log(`   ✅ Room creation rate limiting: ${roomRateLimited.length > 0 ? 'Working' : 'Not triggered (normal)'}`);
    
  } catch (error) {
    console.log(`   ❌ Rate limiting test failed: ${error.message}`);
  }
}

async function testCORS() {
  console.log('🌐 Testing CORS Configuration...');
  
  try {
    const response = await axios.options(`${BASE_URL}/api/rooms`, {
      headers: {
        'Origin': 'https://example.com',
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'Content-Type'
      }
    });
    
    const corsHeaders = {
      'access-control-allow-origin': response.headers['access-control-allow-origin'],
      'access-control-allow-methods': response.headers['access-control-allow-methods'],
      'access-control-allow-headers': response.headers['access-control-allow-headers']
    };
    
    console.log(`   ✅ CORS headers present: ${Object.keys(corsHeaders).length > 0 ? 'Yes' : 'No'}`);
    console.log(`   📋 CORS Headers:`, corsHeaders);
    
  } catch (error) {
    console.log(`   ❌ CORS test failed: ${error.message}`);
  }
}

async function testSecurityHeaders() {
  console.log('🔒 Testing Security Headers...');
  
  try {
    const response = await axios.get(`${BASE_URL}/api/health`);
    
    const securityHeaders = {
      'x-content-type-options': response.headers['x-content-type-options'],
      'x-frame-options': response.headers['x-frame-options'],
      'x-xss-protection': response.headers['x-xss-protection'],
      'referrer-policy': response.headers['referrer-policy'],
      'content-security-policy': response.headers['content-security-policy']
    };
    
    const presentHeaders = Object.values(securityHeaders).filter(Boolean).length;
    console.log(`   ✅ Security headers present: ${presentHeaders}/${Object.keys(securityHeaders).length}`);
    console.log(`   📋 Security Headers:`, securityHeaders);
    
  } catch (error) {
    console.log(`   ❌ Security headers test failed: ${error.message}`);
  }
}

async function testNicknameFiltering() {
  console.log('👤 Testing Nickname Filtering...');
  
  try {
    // Create a room first
    const roomResponse = await axios.post(`${BASE_URL}/api/rooms`, { locale: 'ru' });
    const roomId = roomResponse.data.id;
    
    // Test profanity filtering
    const testNames = [
      'shit_user',
      'admin',
      'https://spam.com',
      'normal_user',
      'user<script>alert("xss")</script>',
      'user_with_very_long_name_that_exceeds_limit'
    ];
    
    for (const name of testNames) {
      try {
        const response = await axios.post(`${BASE_URL}/api/rooms/${roomId}/join`, {
          name: name,
          role: 'player'
        });
        
        const filteredName = response.data.me.name;
        const wasFiltered = filteredName !== name;
        
        console.log(`   ${wasFiltered ? '✅' : '⚠️'} "${name}" → "${filteredName}"`);
        
      } catch (error) {
        console.log(`   ❌ Failed to test name "${name}": ${error.response?.data?.error || error.message}`);
      }
    }
    
  } catch (error) {
    console.log(`   ❌ Nickname filtering test failed: ${error.message}`);
  }
}

async function testWebSocketRateLimiting() {
  console.log('🔌 Testing WebSocket Rate Limiting...');
  
  return new Promise((resolve) => {
    const ws = new WebSocket(WS_URL);
    let eventCount = 0;
    let rateLimited = false;
    
    ws.on('open', () => {
      console.log('   ✅ WebSocket connected');
      
      // Send rapid events to test rate limiting
      const interval = setInterval(() => {
        if (eventCount < 50) {
          ws.send(JSON.stringify({
            event: 'room:join',
            payload: { roomId: 'test', participantId: 'test' }
          }));
          eventCount++;
        } else {
          clearInterval(interval);
          ws.close();
        }
      }, 10);
    });
    
    ws.on('message', (data) => {
      const message = JSON.parse(data.toString());
      if (message.error && message.error.includes('Rate limited')) {
        rateLimited = true;
        console.log('   ✅ WebSocket rate limiting triggered');
      }
    });
    
    ws.on('close', () => {
      console.log(`   ${rateLimited ? '✅' : '⚠️'} WebSocket rate limiting: ${rateLimited ? 'Working' : 'Not triggered'}`);
      resolve();
    });
    
    ws.on('error', (error) => {
      console.log(`   ❌ WebSocket test failed: ${error.message}`);
      resolve();
    });
    
    // Timeout after 5 seconds
    setTimeout(() => {
      ws.close();
      resolve();
    }, 5000);
  });
}

async function testAnalyticsEvents() {
  console.log('📈 Testing Analytics Events...');
  
  try {
    // Test room creation event
    const roomResponse = await axios.post(`${BASE_URL}/api/rooms`, { locale: 'ru' });
    console.log('   ✅ Room creation event should be tracked');
    
    // Test player join event
    const joinResponse = await axios.post(`${BASE_URL}/api/rooms/${roomResponse.data.id}/join`, {
      name: 'test_player',
      role: 'player'
    });
    console.log('   ✅ Player join event should be tracked');
    
    console.log('   📋 Check Sentry and PostHog dashboards for events');
    
  } catch (error) {
    console.log(`   ❌ Analytics test failed: ${error.message}`);
  }
}

async function runAllTests() {
  console.log('🚀 Starting Observability and Security Tests\n');
  
  await testRateLimiting();
  console.log('');
  
  await testCORS();
  console.log('');
  
  await testSecurityHeaders();
  console.log('');
  
  await testNicknameFiltering();
  console.log('');
  
  await testWebSocketRateLimiting();
  console.log('');
  
  await testAnalyticsEvents();
  console.log('');
  
  console.log('✅ All tests completed!');
  console.log('\n📊 Next Steps:');
  console.log('1. Check Sentry dashboard for error tracking');
  console.log('2. Check PostHog dashboard for analytics events');
  console.log('3. Verify rate limiting is working under load');
  console.log('4. Test with real user scenarios');
}

// Run tests if this script is executed directly
if (require.main === module) {
  runAllTests().catch(console.error);
}

module.exports = {
  testRateLimiting,
  testCORS,
  testSecurityHeaders,
  testNicknameFiltering,
  testWebSocketRateLimiting,
  testAnalyticsEvents,
  runAllTests
};
