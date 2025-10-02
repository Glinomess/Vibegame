import { Redis } from 'ioredis';

const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379';

// Check if Redis is disabled for development
const isRedisDisabled = !redisUrl || redisUrl.trim() === '';

export const redis = isRedisDisabled ? null : (() => {
  try {
    return new Redis(redisUrl, {
      maxRetriesPerRequest: null,
      lazyConnect: true,
      keepAlive: 30000,
      // Connection pool settings
      family: 4,
      connectTimeout: 10000,
      commandTimeout: 5000,
      // Retry settings
      retryDelayOnFailover: 100,
      // Memory management
      onError: (err: any) => {
        console.error('Redis connection error:', err);
      },
      onConnect: () => {
        console.log('Redis connected successfully');
      },
      onReady: () => {
        console.log('Redis ready for commands');
      }
    });
  } catch (error) {
    console.error('Failed to create Redis instance:', error);
    return null;
  }
})();

if (isRedisDisabled) {
  console.log('Redis disabled for development mode');
}

// Cache management utilities
export class CacheManager {
  private static readonly DEFAULT_TTL = 3600; // 1 hour
  private static readonly MAX_CACHE_SIZE = 1000; // Maximum number of keys to track
  private static memoryCache = new Map<string, { value: any; expires: number }>();
  
  // Set cache with TTL and size management
  static async set(key: string, value: any, ttl: number = this.DEFAULT_TTL): Promise<void> {
    try {
      if (redis) {
        await redis?.setex(key, ttl, JSON.stringify(value));
        // Track cache size and evict if necessary
        await this.manageCacheSize();
      } else {
        // Use in-memory cache for development
        const expires = Date.now() + (ttl * 1000);
        this.memoryCache.set(key, { value, expires });
        this.cleanupExpiredKeys();
      }
    } catch (error) {
      console.error('Cache set error:', error);
    }
  }
  
  // Get cache value
  static async get<T>(key: string): Promise<T | null> {
    try {
      if (redis) {
        const value = await redis?.get(key);
        return value ? JSON.parse(value) : null;
      } else {
        // Use in-memory cache for development
        const cached = this.memoryCache.get(key);
        if (cached && cached.expires > Date.now()) {
          return cached.value;
        } else if (cached) {
          this.memoryCache.delete(key);
        }
        return null;
      }
    } catch (error) {
      console.error('Cache get error:', error);
      return null;
    }
  }
  
  // Delete cache key
  static async del(key: string): Promise<void> {
    try {
      if (redis) {
        await redis?.del(key);
      } else {
        this.memoryCache.delete(key);
      }
    } catch (error) {
      console.error('Cache delete error:', error);
    }
  }
  
  // Clear all cache
  static async clear(): Promise<void> {
    try {
      if (redis) {
        await redis?.flushdb();
      } else {
        this.memoryCache.clear();
      }
    } catch (error) {
      console.error('Cache clear error:', error);
    }
  }
  
  // Cleanup expired keys from memory cache
  private static cleanupExpiredKeys(): void {
    const now = Date.now();
    for (const [key, cached] of this.memoryCache.entries()) {
      if (cached.expires <= now) {
        this.memoryCache.delete(key);
      }
    }
  }

  // Get cache statistics
  static async getStats(): Promise<{
    usedMemory: string;
    maxMemory: string;
    keysCount: number;
    hitRate: number;
  }> {
    try {
      if (redis) {
        const info = await redis?.info('memory');
        const keysCount = await redis?.dbsize();
        
        const memoryMatch = info.match(/used_memory_human:([^\r\n]+)/);
        const maxMemoryMatch = info.match(/maxmemory_human:([^\r\n]+)/);
        
        return {
          usedMemory: memoryMatch ? memoryMatch[1] : 'Unknown',
          maxMemory: maxMemoryMatch ? maxMemoryMatch[1] : 'Unknown',
          keysCount,
          hitRate: 0 // Would need to track hits/misses for accurate rate
        };
      } else {
        // Return memory cache stats for development
        this.cleanupExpiredKeys();
        return {
          usedMemory: 'In-memory cache',
          maxMemory: 'Unlimited',
          keysCount: this.memoryCache.size,
          hitRate: 0
        };
      }
    } catch (error) {
      console.error('Cache stats error:', error);
      return {
        usedMemory: 'Unknown',
        maxMemory: 'Unknown',
        keysCount: 0,
        hitRate: 0
      };
    }
  }
  
  // Manage cache size by evicting old keys
  private static async manageCacheSize(): Promise<void> {
    try {
      const keysCount = await redis?.dbsize() || 0;
      
      if (keysCount > this.MAX_CACHE_SIZE) {
        // Get all keys and sort by TTL (evict those expiring soonest)
        const keys = await redis?.keys('*') || [];
        const keyTtls = await Promise.all(
          keys.map(async (key) => ({
            key,
            ttl: await redis?.ttl(key) || 0
          }))
        );
        
        // Sort by TTL (negative TTL means expired, positive means time remaining)
        const sortedKeys = keyTtls
          .filter(k => k.ttl > 0) // Only non-expired keys
          .sort((a, b) => a.ttl - b.ttl)
          .slice(0, Math.floor(keysCount - this.MAX_CACHE_SIZE * 0.8)); // Keep 80% of max
        
        // Delete excess keys
        if (sortedKeys.length > 0) {
          await redis?.del(...sortedKeys.map(k => k.key));
          console.log(`Evicted ${sortedKeys.length} cache keys to manage memory`);
        }
      }
    } catch (error) {
      console.error('Cache size management error:', error);
    }
  }
}

// Room state cache with TTL
export class RoomStateCache {
  private static readonly ROOM_TTL = 1800; // 30 minutes
  private static readonly MEMBER_TTL = 300; // 5 minutes
  
  static async setRoom(roomId: string, state: any): Promise<void> {
    await CacheManager.set(`room:${roomId}`, state, this.ROOM_TTL);
  }
  
  static async getRoom(roomId: string): Promise<any> {
    return await CacheManager.get(`room:${roomId}`);
  }
  
  static async setMember(roomId: string, memberId: string, member: any): Promise<void> {
    await CacheManager.set(`member:${roomId}:${memberId}`, member, this.MEMBER_TTL);
  }
  
  static async getMember(roomId: string, memberId: string): Promise<any> {
    return await CacheManager.get(`member:${roomId}:${memberId}`);
  }
  
  static async clearRoom(roomId: string): Promise<void> {
    if (redis) {
      await Promise.all([
        CacheManager.del(`room:${roomId}`),
        // Clear all members for this room
        redis.keys(`member:${roomId}:*`).then((keys: string[]) => 
          keys.length > 0 ? redis.del(...keys).then(() => {}) : Promise.resolve()
        )
      ]);
    } else {
      // For in-memory cache, we need to manually clear room-related keys
      const keysToDelete: string[] = [`room:${roomId}`];
      
      // Find all member keys for this room
      for (const key of (CacheManager as any).memoryCache.keys()) {
        if (key.startsWith(`member:${roomId}:`)) {
          keysToDelete.push(key);
        }
      }
      
      await Promise.all(keysToDelete.map(key => CacheManager.del(key)));
    }
  }
}
