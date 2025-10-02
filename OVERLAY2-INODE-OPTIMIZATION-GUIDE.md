# Overlay2 and Inode Optimization Guide

## Overview
This guide provides comprehensive optimization for Docker overlay2 storage driver and inode management, specifically designed for applications with millions of small files and CI/build processes.

## 🎯 Key Optimizations

### 1. **Inode Monitoring** (`inode-monitor.ps1` / `inode-monitor.sh`)
**Purpose**: Monitors inode usage and dentry cache to prevent filesystem exhaustion.

**Usage**:
```bash
# Windows PowerShell
.\scripts\inode-monitor.ps1 -Check                    # Check inode usage
.\scripts\inode-monitor.ps1 -Report                   # Detailed report
.\scripts\inode-monitor.ps1 -Alert                    # Alert if thresholds exceeded

# Linux/macOS
./scripts/inode-monitor.sh --check                    # Check inode usage
./scripts/inode-monitor.sh --report                   # Detailed report
./scripts/inode-monitor.sh --alert                    # Alert if thresholds exceeded
```

**Features**:
- ✅ **Inode Usage Monitoring**: `df -i` equivalent for Windows/Linux
- ✅ **Dentry Cache Analysis**: Monitors `/proc/sys/fs/dentry-state`
- ✅ **Docker Overlay2 Size Tracking**: Monitors overlay2 directory size
- ✅ **Container Layer Analysis**: Tracks individual container layer usage
- ✅ **Threshold-based Alerts**: Configurable inode and size thresholds

### 2. **Overlay2 Optimization** (`overlay2-optimizer.ps1` / `overlay2-optimizer.sh`)
**Purpose**: Optimizes Docker overlay2 storage driver for better performance with small files.

**Usage**:
```bash
# Windows PowerShell
.\scripts\overlay2-optimizer.ps1 -Optimize            # Optimize overlay2 layers
.\scripts\overlay2-optimizer.ps1 -Check               # Check overlay2 status
.\scripts\overlay2-optimizer.ps1 -Report              # Detailed report

# Linux/macOS
./scripts/overlay2-optimizer.sh --optimize            # Optimize overlay2 layers
./scripts/overlay2-optimizer.sh --check               # Check overlay2 status
./scripts/overlay2-optimizer.sh --report              # Detailed report
```

**Features**:
- ✅ **Layer Cleanup**: Removes unused and dangling images
- ✅ **Build Cache Optimization**: Cleans Docker build cache
- ✅ **Volume Management**: Removes unused volumes and networks
- ✅ **Storage Driver Verification**: Ensures overlay2 is being used

### 3. **Bind Mount Caching** (`bind-mount-cache.ps1` / `bind-mount-cache.sh`)
**Purpose**: Creates bind mounts for CI build dependency caching to prevent overlay2 bloat.

**Usage**:
```bash
# Windows PowerShell
.\scripts\bind-mount-cache.ps1 -Setup                 # Set up bind mount cache
.\scripts\bind-mount-cache.ps1 -Status                # Check cache status
.\scripts\bind-mount-cache.ps1 -Clean                 # Clean cache

# Linux/macOS
./scripts/bind-mount-cache.sh --setup                 # Set up bind mount cache
./scripts/bind-mount-cache.sh --status                # Check cache status
./scripts/bind-mount-cache.sh --clean                 # Clean cache
```

**Features**:
- ✅ **Dependency Caching**: Caches node_modules, npm, pnpm, yarn, pip, apt
- ✅ **Docker Compose Generation**: Creates optimized docker-compose.cache.yml
- ✅ **Dockerfile Optimization**: Creates Dockerfile.cache with cache mounts
- ✅ **Multi-platform Support**: Works on Windows, Linux, and macOS

### 4. **Docker Daemon Optimization** (`docker-daemon-optimizer.ps1`)
**Purpose**: Optimizes Docker daemon configuration for overlay2 and inode performance.

**Usage**:
```bash
# Windows PowerShell
.\scripts\docker-daemon-optimizer.ps1 -Optimize       # Create optimized config
.\scripts\docker-daemon-optimizer.ps1 -Check          # Check current config
.\scripts\docker-daemon-optimizer.ps1 -Report         # Detailed report
```

**Features**:
- ✅ **Overlay2 Configuration**: Optimized storage driver settings
- ✅ **Log Rotation**: Prevents log file bloat
- ✅ **Ulimit Settings**: Optimized file descriptor limits
- ✅ **Shared Memory**: Configured for application needs

## 🔧 Configuration Files

### Docker Daemon Configuration (`docker-daemon-overlay2.json`)
```json
{
  "storage-driver": "overlay2",
  "storage-opts": [
    "overlay2.override_kernel_check=true",
    "overlay2.size=20G"
  ],
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "5m",
    "max-file": "2",
    "compress": "true"
  },
  "default-ulimits": {
    "nofile": {
      "Hard": 65536,
      "Soft": 65536
    }
  },
  "default-shm-size": "1g"
}
```

### Bind Mount Cache Docker Compose (`docker-compose.cache.yml`)
```yaml
version: '3.9'
services:
  app:
    build: .
    volumes:
      # Bind mount caches to prevent overlay2 bloat
      - /var/lib/docker-cache/node_modules:/app/node_modules
      - /var/lib/docker-cache/npm-cache:/root/.npm
      - /var/lib/docker-cache/pnpm-cache:/root/.pnpm
      - /var/lib/docker-cache/yarn-cache:/root/.yarn
      - /var/lib/docker-cache/pip-cache:/root/.cache/pip
      - /var/lib/docker-cache/apt-cache:/var/cache/apt
    tmpfs:
      - /tmp:size=1g,noexec,nosuid,nodev
      - /var/tmp:size=512m,noexec,nosuid,nodev
```

## 📊 Monitoring and Alerts

### Inode Thresholds
- **Default**: 80% inode usage
- **Critical**: 95% inode usage
- **Action**: Automatic cleanup triggers

### Dentry Cache Monitoring
- **Dentry Entries**: Tracks total dentry count
- **Unused Dentries**: Monitors unused dentry cleanup
- **Age Limit**: Tracks dentry age limit
- **Want Pages**: Monitors memory pressure

### Overlay2 Size Monitoring
- **Default Threshold**: 100MB
- **Action**: Automatic layer cleanup
- **Optimization**: Regular pruning of unused layers

## 🚀 Quick Start

### 1. **Set Up Inode Monitoring**
```bash
# Windows
.\scripts\inode-monitor.ps1 -Check

# Linux/macOS
./scripts/inode-monitor.sh --check
```

### 2. **Optimize Overlay2**
```bash
# Windows
.\scripts\overlay2-optimizer.ps1 -Optimize

# Linux/macOS
./scripts/overlay2-optimizer.sh --optimize
```

### 3. **Set Up Bind Mount Caching**
```bash
# Windows
.\scripts\bind-mount-cache.ps1 -Setup

# Linux/macOS
./scripts/bind-mount-cache.sh --setup
```

### 4. **Optimize Docker Daemon**
```bash
# Windows
.\scripts\docker-daemon-optimizer.ps1 -Optimize
```

## 🎯 CI/Build Optimization

### For CI Pipelines
```yaml
# GitHub Actions example
name: Optimized Build
on: [push, pull_request]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - name: Set up bind mount cache
        run: ./scripts/bind-mount-cache.sh --setup
      - name: Build with cache
        run: docker-compose -f docker-compose.cache.yml up --build
      - name: Cleanup
        run: ./scripts/overlay2-optimizer.sh --optimize
```

### For Jenkins
```groovy
pipeline {
    agent any
    stages {
        stage('Setup Cache') {
            steps {
                sh './scripts/bind-mount-cache.sh --setup'
            }
        }
        stage('Build') {
            steps {
                sh 'docker-compose -f docker-compose.cache.yml up --build'
            }
        }
        stage('Cleanup') {
            steps {
                sh './scripts/overlay2-optimizer.sh --optimize'
            }
        }
    }
}
```

## 📈 Performance Benefits

### Overlay2 Optimizations
- **Small Files**: Better performance for millions of small files
- **Layer Efficiency**: Reduced layer bloat from dependency changes
- **Build Speed**: Faster builds with proper caching
- **Disk Usage**: Reduced disk space usage

### Inode Management
- **Filesystem Health**: Prevents inode exhaustion
- **Dentry Cache**: Optimized directory entry caching
- **Memory Usage**: Better memory management for file operations
- **Performance**: Improved file system performance

### Bind Mount Caching
- **CI Efficiency**: Faster CI builds with persistent caches
- **Layer Reduction**: Prevents overlay2 layer bloat
- **Dependency Management**: Persistent dependency caches
- **Build Consistency**: Consistent builds across environments

## 🛠️ Troubleshooting

### Common Issues

#### 1. **Inode Exhaustion**
```bash
# Check inode usage
df -i

# Clean up small files
find /var/lib/docker -type f -size -1k -delete

# Run inode monitoring
./scripts/inode-monitor.sh --check
```

#### 2. **Overlay2 Performance Issues**
```bash
# Check overlay2 status
docker system info | grep Storage

# Optimize overlay2
./scripts/overlay2-optimizer.sh --optimize

# Check layer usage
docker system df -v
```

#### 3. **Bind Mount Cache Issues**
```bash
# Check cache status
./scripts/bind-mount-cache.sh --status

# Recreate cache
./scripts/bind-mount-cache.sh --clean
./scripts/bind-mount-cache.sh --setup
```

#### 4. **Docker Daemon Configuration**
```bash
# Check current config
docker system info

# Apply optimized config
# Copy docker-daemon-overlay2.json to Docker daemon config location
# Restart Docker daemon
```

## 📋 Best Practices

### 1. **Regular Monitoring**
- **Daily**: Check inode usage and overlay2 size
- **Weekly**: Run full optimization
- **Monthly**: Review and adjust thresholds

### 2. **CI/Build Optimization**
- **Use bind mounts** for dependency caches
- **Implement layer caching** in Dockerfiles
- **Clean up** after each build
- **Monitor** build performance

### 3. **Production Deployment**
- **Set appropriate thresholds** for your workload
- **Monitor** inode usage regularly
- **Implement alerts** for critical thresholds
- **Plan for scaling** inode limits

### 4. **Maintenance**
- **Regular cleanup** of unused layers
- **Monitor** dentry cache health
- **Optimize** Docker daemon configuration
- **Update** scripts as needed

## 🔗 Integration with Existing Tools

### Package.json Scripts
```json
{
  "scripts": {
    "inode:check": "scripts/inode-monitor.sh --check",
    "inode:report": "scripts/inode-monitor.sh --report",
    "overlay2:optimize": "scripts/overlay2-optimizer.sh --optimize",
    "cache:setup": "scripts/bind-mount-cache.sh --setup",
    "cache:status": "scripts/bind-mount-cache.sh --status"
  }
}
```

### Docker Compose Integration
```yaml
version: '3.9'
services:
  app:
    build: .
    volumes:
      - cache-node_modules:/app/node_modules
      - cache-npm:/root/.npm
    tmpfs:
      - /tmp:size=1g

volumes:
  cache-node_modules:
    driver: local
    driver_opts:
      type: none
      o: bind
      device: /var/lib/docker-cache/node_modules
```

## 📚 Additional Resources

- [Docker Overlay2 Storage Driver](https://docs.docker.com/storage/storagedriver/overlayfs-driver/)
- [Linux Inode Management](https://www.kernel.org/doc/Documentation/filesystems/inotify.txt)
- [Dentry Cache Optimization](https://www.kernel.org/doc/Documentation/filesystems/dentry-state)
- [Docker Build Cache](https://docs.docker.com/develop/dev-best-practices/dockerfile_best-practices/#leverage-build-cache)

---

**Note**: Always test optimizations in a non-production environment before deploying to production systems. Monitor system performance after applying changes to ensure optimal results.
