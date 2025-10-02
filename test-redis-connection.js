#!/usr/bin/env node

/**
 * Redis Connection Test Script
 * Tests Redis connectivity and basic operations
 */

import { Redis } from 'ioredis';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

console.log('🔍 Testing Redis Connection...');
console.log(`📍 Redis URL: ${redisUrl}`);
console.log('─'.repeat(50));

async function testRedisConnection() {
  let redis = null;
  
  try {
    // Create Redis instance
    redis = new Redis(redisUrl, {
      maxRetriesPerRequest: 3,
      lazyConnect: true,
      connectTimeout: 5000,
      commandTimeout: 3000,
      retryDelayOnFailover: 100,
      onError: (err) => {
        console.error('❌ Redis connection error:', err.message);
      },
      onConnect: () => {
        console.log('✅ Redis connected successfully');
      },
      onReady: () => {
        console.log('✅ Redis ready for commands');
      }
    });

    // Test connection
    console.log('🔄 Testing connection...');
    await redis.ping();
    console.log('✅ PING successful');

    // Test basic operations
    console.log('🔄 Testing basic operations...');
    
    // Set a test key
    await redis.set('test:connection', 'Hello Redis!', 'EX', 60);
    console.log('✅ SET operation successful');

    // Get the test key
    const value = await redis.get('test:connection');
    console.log(`✅ GET operation successful: ${value}`);

    // Test cache operations
    console.log('🔄 Testing cache operations...');
    
    // Set with TTL
    await redis.setex('test:cache', 30, JSON.stringify({ 
      message: 'Cache test', 
      timestamp: Date.now() 
    }));
    console.log('✅ SETEX operation successful');

    // Get and parse JSON
    const cached = await redis.get('test:cache');
    const parsed = JSON.parse(cached);
    console.log(`✅ JSON cache operation successful:`, parsed);

    // Test Redis info
    console.log('🔄 Getting Redis info...');
    const info = await redis.info('memory');
    const memoryMatch = info.match(/used_memory_human:([^\r\n]+)/);
    const maxMemoryMatch = info.match(/maxmemory_human:([^\r\n]+)/);
    
    console.log(`📊 Used Memory: ${memoryMatch ? memoryMatch[1] : 'Unknown'}`);
    console.log(`📊 Max Memory: ${maxMemoryMatch ? maxMemoryMatch[1] : 'Unknown'}`);

    // Test database size
    const dbSize = await redis.dbsize();
    console.log(`📊 Database Size: ${dbSize} keys`);

    // Cleanup test keys
    console.log('🔄 Cleaning up test keys...');
    await redis.del('test:connection', 'test:cache');
    console.log('✅ Cleanup successful');

    console.log('─'.repeat(50));
    console.log('🎉 All Redis tests passed successfully!');
    console.log('✅ Redis is properly configured and working');

  } catch (error) {
    console.error('─'.repeat(50));
    console.error('❌ Redis connection test failed:');
    console.error(`   Error: ${error.message}`);
    console.error(`   Code: ${error.code || 'N/A'}`);
    
    if (error.code === 'ECONNREFUSED') {
      console.error('\n💡 Troubleshooting tips:');
      console.error('   1. Make sure Redis server is running');
      console.error('   2. Check if Redis is listening on the correct port');
      console.error('   3. Verify the REDIS_URL in your .env file');
      console.error('   4. Try running: docker-compose up redis');
    } else if (error.code === 'ENOTFOUND') {
      console.error('\n💡 Troubleshooting tips:');
      console.error('   1. Check if the Redis host is correct');
      console.error('   2. Verify network connectivity');
      console.error('   3. Check DNS resolution');
    }
    
    process.exit(1);
  } finally {
    if (redis) {
      await redis.quit();
      console.log('🔌 Redis connection closed');
    }
  }
}

// Run the test
testRedisConnection().catch(console.error);


