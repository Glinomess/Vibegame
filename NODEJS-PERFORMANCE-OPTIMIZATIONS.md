# Node.js Performance Optimizations

## Overview
This document outlines the comprehensive Node.js performance optimizations implemented to improve file watching, memory usage, and file operations efficiency.

## 1. File Watcher Optimizations

### Vite Configuration (`vite.config.ts`)
Enhanced the file watcher to ignore heavy directories that don't need to be monitored:

```typescript
server: {
  watch: {
    ignored: [
      '**/node_modules/**', 
      '**/dist/**', 
      '**/.git/**',
      '**/temp/**',
      '**/media/**',
      '**/uploads/**',
      '**/cypress/**',
      '**/k6/**',
      '**/docs/**',
      '**/patches/**',
      '**/__mocks__/**',
      '**/coverage/**',
      '**/.nyc_output/**',
      '**/logs/**',
      '**/cache/**'
    ]
  }
}
```

### Server Development Watcher (`server/package.json`)
Updated tsx watch command to ignore heavy directories:

```json
"dev": "tsx watch --ignore '**/node_modules/**' --ignore '**/dist/**' --ignore '**/.git/**' --ignore '**/temp/**' --ignore '**/media/**' --ignore '**/uploads/**' --env-file .env src/index.ts"
```

## 2. LRU Cache Implementation

### Cache Utility (`server/src/utils/cache.ts`)
Implemented a comprehensive LRU cache system with the following features:

- **File Content Cache**: 500 items max, 1-minute TTL
- **Metadata Cache**: 1000 items max, 5-minute TTL
- **Automatic age updates** on access
- **Cache statistics** for monitoring
- **Memory-efficient** key generation

```typescript
const cache = new LRUCache<string, Buffer>({
  max: 500,
  ttl: 1000 * 60, // 1 minute
  updateAgeOnGet: true,
  updateAgeOnHas: true,
});
```

## 3. Stream-Based File Operations

### Stream Utilities (`server/src/utils/stream-utils.ts`)
Created a comprehensive stream utility class with:

- **Stream-based file reading** with caching
- **Stream-based file writing**
- **File copying using streams**
- **Metadata caching** for file stats
- **Size-limited file reading**
- **Chunk-based file processing**

### Key Features:
- **Memory efficient**: Uses streams instead of loading entire files into memory
- **Caching integration**: Automatically caches file content and metadata
- **Error handling**: Proper error handling for stream operations
- **Content type detection**: Automatic MIME type detection

## 4. Updated File Operations

### Media Routes (`server/src/routes/media.ts`)
- Replaced `readFileSync` with `StreamUtils.readFileStream`
- Added caching for file operations
- Improved memory efficiency for large media files

### Admin Routes (`server/src/routes/admin.ts`)
- Updated file upload handling to use streams
- Implemented caching for file metadata
- Reduced memory footprint for file operations

### Media Utils (`server/src/utils/media-utils.ts`)
- Converted synchronous file operations to async stream-based operations
- Added caching for file metadata
- Improved performance for file operations

### Pack Linter (`server/src/scripts/pack-linter.ts`)
- Updated to use stream-based file reading
- Improved memory efficiency for large pack files
- Added proper error handling

### Database Seeding (`server/prisma/seed.ts`)
- Converted to async stream-based file loading
- Improved memory efficiency for large JSON files
- Better error handling

## 5. Dependencies Added

### Client Dependencies (`package.json`)
```json
"lru-cache": "^10.2.0"
```

### Server Dependencies (`server/package.json`)
```json
"lru-cache": "^10.2.0"
```

## 6. Performance Benefits

### Memory Usage
- **Reduced memory footprint** by using streams instead of loading entire files
- **LRU caching** prevents memory bloat from repeated file access
- **Automatic cache eviction** based on TTL and size limits

### File Watching
- **Faster startup** by ignoring heavy directories
- **Reduced CPU usage** during development
- **Better responsiveness** of the development server

### File Operations
- **Stream-based processing** for large files
- **Caching** reduces repeated file system access
- **Better error handling** and resource management

## 7. Usage Examples

### Using Stream Utils
```typescript
import { StreamUtils } from '../utils/stream-utils.js';

// Read file with caching
const buffer = await StreamUtils.readFileStream('/path/to/file');

// Write file using stream
await StreamUtils.writeFileStream('/path/to/output', buffer);

// Get file metadata with caching
const metadata = StreamUtils.getFileMetadata('/path/to/file');
```

### Using File Cache
```typescript
import { FileCache } from '../utils/cache.js';

// Cache file content
FileCache.set('file:path/to/file', buffer);

// Get cached content
const cached = FileCache.get('file:path/to/file');

// Get cache statistics
const stats = FileCache.getStats();
```

## 8. Monitoring

### Cache Statistics
The cache system provides detailed statistics:
- Current cache size vs maximum
- TTL settings
- Hit/miss ratios (via LRU cache internal stats)

### Memory Monitoring
- Use existing memory profiling scripts
- Monitor cache size and eviction patterns
- Track file operation performance

## 9. Configuration

### Cache Settings
- **Content cache**: 500 items, 1-minute TTL
- **Metadata cache**: 1000 items, 5-minute TTL
- **Automatic cleanup**: Based on LRU and TTL

### Watcher Settings
- **Ignored directories**: All heavy directories excluded
- **Development mode**: Optimized for fast rebuilds
- **Production mode**: Minimal watching overhead

## 10. Best Practices

### File Operations
1. Always use `StreamUtils` for file operations
2. Enable caching for frequently accessed files
3. Use size limits for large file operations
4. Handle errors properly in stream operations

### Cache Management
1. Monitor cache statistics regularly
2. Adjust cache sizes based on usage patterns
3. Clear cache when needed for testing
4. Use appropriate TTL values for different file types

### Development
1. Use the optimized development scripts
2. Monitor memory usage during development
3. Clear caches when switching branches
4. Use memory profiling tools for optimization

## Conclusion

These optimizations provide significant improvements in:
- **Memory efficiency** through streaming and caching
- **Development experience** through optimized file watching
- **Performance** through reduced I/O operations
- **Scalability** through proper resource management

The implementation follows Node.js best practices and provides a solid foundation for high-performance file operations and development workflows.

