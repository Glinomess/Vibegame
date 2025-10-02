# Memory Optimization Implementation Guide

## Overview
This document outlines the comprehensive memory optimization implementation for the Erudit Battle application, addressing common causes of memory consumption in containerized Node.js applications.

## Implemented Optimizations

### 1. Node.js Heap Size Limits
- **Application**: Limited Node.js heap to 384MB using `--max-old-space-size=384`
- **Build Process**: Limited build heap to 1024MB for client, 512MB for server
- **Environment Variables**: Set `NODE_OPTIONS="--max-old-space-size=384 --optimize-for-size"`

### 2. Container Memory Limits
- **App Container**: 512MB limit with 384MB reservation
- **PostgreSQL**: 1GB limit with 768MB reservation
- **Redis**: 256MB limit with 192MB reservation
- **Swap Limits**: Configured to prevent excessive swap usage

### 3. Log Rotation Configuration
- **Docker Compose**: Reduced log size to 5MB with 2 file rotation and compression
- **Docker Daemon**: Created `docker-daemon.json` with optimized log settings
- **Log Compression**: Enabled to reduce disk space usage

### 4. Shared Memory Configuration
- **App Container**: 1GB shared memory for browser/Chromium operations
- **PostgreSQL**: 256MB shared memory for database operations
- **Redis**: 64MB shared memory for cache operations

### 5. Dockerfile Optimizations
- **Multi-stage Build**: Separate build and production stages
- **Cache Cleanup**: Removed package manager caches and temporary files
- **Non-root User**: Added security with proper user permissions
- **Memory-efficient Build**: Limited memory usage during build process

### 6. Cache Management System
- **Redis Configuration**: Implemented LRU eviction policy with 200MB limit
- **Cache Manager**: Added TTL-based cache with automatic eviction
- **Room State Cache**: Optimized room and member caching with appropriate TTLs
- **Memory Monitoring**: Real-time cache statistics and cleanup

### 7. OOM Score Adjustment
- **App Container**: `oom_score_adj: -1000` (least likely to be killed)
- **PostgreSQL**: `oom_score_adj: -500` (medium priority)
- **Redis**: `oom_score_adj: -200` (lower priority)

## Memory Monitoring

### Real-time Monitoring
```typescript
import { MemoryMonitor } from './utils/memory-monitor.js';

// Start monitoring every 30 seconds
const monitor = MemoryMonitor.startMonitoring(30000);

// Get current memory report
const report = await MemoryMonitor.getMemoryReport();
console.log(report);
```

### Emergency Cleanup
```typescript
// Trigger emergency cleanup when memory is critical
if (MemoryMonitor.isMemoryCritical()) {
  await MemoryMonitor.emergencyCleanup();
}
```

## Configuration Files

### Docker Compose (`docker-compose.yml`)
- Memory limits for all services
- OOM score adjustments
- Shared memory configuration
- Log rotation settings

### Docker Daemon (`docker-daemon.json`)
- Global log rotation settings
- Storage driver optimization
- Default ulimits configuration

### Dockerfile (`Dockerfile.staging`)
- Multi-stage build optimization
- Memory-efficient build process
- Non-root user security
- Proper signal handling

## Best Practices Implemented

### 1. Application Level
- Heap size limits prevent memory leaks
- Cache eviction policies prevent unbounded growth
- Memory monitoring with automatic cleanup
- Optimized build process

### 2. Container Level
- Resource limits prevent container memory abuse
- OOM score adjustment prioritizes critical services
- Shared memory for performance-critical operations
- Log rotation prevents disk space issues

### 3. System Level
- Docker daemon configuration for optimal performance
- Proper signal handling for graceful shutdowns
- Security improvements with non-root users

## Monitoring and Alerting

### Memory Thresholds
- **Warning**: 80% of max memory usage
- **Critical**: 95% of max memory usage
- **Emergency**: Automatic cleanup triggered

### Cache Management
- **Max Keys**: 1000 keys tracked
- **Eviction**: LRU policy with TTL-based cleanup
- **Monitoring**: Real-time cache statistics

## Usage Instructions

### Development
```bash
# Run with memory optimization
npm run dev:memory-optimized

# Monitor memory usage
npm run dev:memory
```

### Production
```bash
# Build optimized image
docker build -f Dockerfile.staging -t erudit-battle:optimized .

# Run with memory limits
docker-compose up -d
```

### Monitoring
```bash
# Check container memory usage
docker stats

# Check application memory
curl http://localhost:3000/health/memory

# View cache statistics
curl http://localhost:3000/api/cache/stats
```

## Troubleshooting

### High Memory Usage
1. Check container limits: `docker stats`
2. Monitor application heap: Use memory monitoring utilities
3. Check cache size: Review Redis memory usage
4. Trigger cleanup: Use emergency cleanup if needed

### OOM Kills
1. Check OOM score adjustments
2. Verify memory limits are appropriate
3. Monitor swap usage
4. Review application memory patterns

### Performance Issues
1. Check shared memory configuration
2. Verify cache eviction policies
3. Monitor garbage collection frequency
4. Review build optimization settings

## Future Improvements

### Planned Enhancements
1. **Memory Profiling**: Add detailed memory profiling tools
2. **Cache Analytics**: Implement cache hit/miss ratio tracking
3. **Auto-scaling**: Add memory-based auto-scaling triggers
4. **Alerting**: Integrate with monitoring systems

### Monitoring Integration
1. **Prometheus**: Export memory metrics
2. **Grafana**: Create memory usage dashboards
3. **AlertManager**: Set up memory-based alerts
4. **Logging**: Structured logging for memory events

## Conclusion

This implementation provides comprehensive memory optimization for the Erudit Battle application, addressing common causes of memory consumption in containerized Node.js applications. The solution includes both preventive measures and reactive monitoring to ensure optimal memory usage and application stability.
