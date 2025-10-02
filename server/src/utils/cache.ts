import { LRUCache } from 'lru-cache';

// LRU Cache configuration for file operations
const cache = new LRUCache<string, Buffer>({
  max: 500, // Maximum number of items
  ttl: 1000 * 60, // Time to live: 1 minute
  updateAgeOnGet: true, // Update age when accessed
  updateAgeOnHas: true, // Update age when checked
});

// Cache for file metadata
const metadataCache = new LRUCache<string, { size: number; mtime: Date; contentType?: string }>({
  max: 1000, // More metadata entries
  ttl: 1000 * 60 * 5, // 5 minutes for metadata
  updateAgeOnGet: true,
  updateAgeOnHas: true,
});

export class FileCache {
  /**
   * Get file content from cache
   */
  static get(key: string): Buffer | undefined {
    return cache.get(key);
  }

  /**
   * Set file content in cache
   */
  static set(key: string, value: Buffer): void {
    cache.set(key, value);
  }

  /**
   * Check if file exists in cache
   */
  static has(key: string): boolean {
    return cache.has(key);
  }

  /**
   * Delete file from cache
   */
  static delete(key: string): boolean {
    return cache.delete(key);
  }

  /**
   * Clear all cache
   */
  static clear(): void {
    cache.clear();
    metadataCache.clear();
  }

  /**
   * Get cache statistics
   */
  static getStats() {
    return {
      content: {
        size: cache.size,
        max: cache.max,
        ttl: cache.ttl,
      },
      metadata: {
        size: metadataCache.size,
        max: metadataCache.max,
        ttl: metadataCache.ttl,
      }
    };
  }

  /**
   * Get file metadata from cache
   */
  static getMetadata(key: string): { size: number; mtime: Date; contentType?: string } | undefined {
    return metadataCache.get(key);
  }

  /**
   * Set file metadata in cache
   */
  static setMetadata(key: string, metadata: { size: number; mtime: Date; contentType?: string }): void {
    metadataCache.set(key, metadata);
  }

  /**
   * Generate cache key for file
   */
  static generateKey(filePath: string): string {
    return `file:${filePath}`;
  }

  /**
   * Generate cache key for metadata
   */
  static generateMetadataKey(filePath: string): string {
    return `meta:${filePath}`;
  }
}

export default FileCache;

