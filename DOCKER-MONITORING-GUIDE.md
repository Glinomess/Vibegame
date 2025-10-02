# Docker Monitoring and Quick Diagnostics Guide

This guide provides comprehensive monitoring tools and quick diagnostics for Docker containers, including container stats, log analysis, OOM detection, and cgroup inspection.

## Overview

The monitoring system includes:
- **Container Statistics**: Real-time CPU, memory, network, and I/O usage
- **Log Analysis**: Identify containers consuming excessive disk space
- **OOM Detection**: Check for out-of-memory kills in kernel messages
- **Memory Monitoring**: System memory usage and kernel slab information
- **CGroup Inspection**: Detailed container resource limits and usage
- **CTop Integration**: Real-time container monitoring interface

## Quick Start

### Windows (PowerShell)
```powershell
# Run all monitoring checks
.\scripts\docker-monitoring.ps1 -All

# Run specific checks
.\scripts\docker-monitoring.ps1 -Stats -Memory

# Setup and run ctop
.\scripts\ctop-setup.ps1 -Install
.\scripts\ctop-setup.ps1 -Run
```

### Linux/macOS (Bash)
```bash
# Make script executable
chmod +x scripts/docker-monitoring.sh

# Run all monitoring checks
./scripts/docker-monitoring.sh --all

# Run specific checks
./scripts/docker-monitoring.sh --stats --memory

# Setup and run ctop
./scripts/ctop-setup.ps1 -Install
./scripts/ctop-setup.ps1 -Run
```

## Monitoring Commands

### 1. Container Statistics
```bash
# Real-time container stats
docker stats --no-stream

# PowerShell equivalent
.\scripts\docker-monitoring.ps1 -Stats
```

**What to look for:**
- High CPU usage (>80% sustained)
- Memory usage approaching limits
- High network I/O
- Block I/O patterns

### 2. Log Size Analysis
```bash
# Find containers with large log files
sudo du -h /var/lib/docker/containers/*/*-json.log | sort -hr | head

# PowerShell equivalent
.\scripts\docker-monitoring.ps1 -Logs
```

**What to look for:**
- Containers with logs >100MB
- Rapidly growing log files
- Containers that should be logging less

### 3. OOM Detection
```bash
# Check for out-of-memory kills
dmesg | egrep -i 'killed process|out of memory' | tail -n 50

# PowerShell equivalent
.\scripts\docker-monitoring.ps1 -OOM
```

**What to look for:**
- Recent OOM kills
- Containers being terminated due to memory limits
- Memory pressure indicators

### 4. Memory and Slab Information
```bash
# System memory overview
free -h

# Kernel slab information
slabtop -o

# PowerShell equivalent
.\scripts\docker-monitoring.ps1 -Memory
```

**What to look for:**
- Available memory
- Cached memory usage
- Growing dentry/inode_cache (indicates file churn)

### 5. CGroup Inspection
```bash
# Find container cgroup ID
docker inspect --format '{{.Id}}' <container_name>

# Check memory limits
cat /sys/fs/cgroup/<container_id>/memory.max
cat /sys/fs/cgroup/<container_id>/memory.current

# PowerShell equivalent
.\scripts\docker-monitoring.ps1 -CGroup -ContainerName <container_name>
```

**What to look for:**
- Memory limits vs. current usage
- CGroup memory pressure
- Resource constraints

### 6. Real-time Monitoring with CTop
```bash
# Start ctop
docker run --rm -ti --name ctop --net host \
  -v /var/run/docker.sock:/var/run/docker.sock \
  quay.io/vektorlab/ctop:latest

# PowerShell equivalent
.\scripts\docker-monitoring.ps1 -CTop
```

**CTop Controls:**
- `q` - Quit
- `s` - Sort by different columns
- Arrow keys - Navigate
- `h` - Help

## Monitoring Scripts

### docker-monitoring.ps1 (Windows)
Comprehensive monitoring script with multiple options:

```powershell
# Available options
-Stats              # Show container statistics
-Logs               # Analyze container log sizes
-OOM                # Check for OOM kills
-Memory             # Show memory and slab information
-CGroup             # Inspect cgroup information
-CTop               # Start ctop container monitor
-All                # Run all monitoring checks
-ContainerName      # Specify container for cgroup inspection
```

### docker-monitoring.sh (Linux/macOS)
Bash equivalent with same functionality:

```bash
# Available options
-s, --stats         # Show container statistics
-l, --logs          # Analyze container log sizes
-o, --oom           # Check for OOM kills
-m, --memory        # Show memory and slab information
-c, --cgroup        # Inspect cgroup information
-t, --ctop          # Start ctop container monitor
-a, --all           # Run all monitoring checks
--container <name>  # Specify container for cgroup inspection
```

### ctop-setup.ps1
CTop container monitor setup and management:

```powershell
-Install    # Install and setup ctop
-Run        # Run ctop container monitor
-Remove     # Remove ctop and cleanup
```

## Common Monitoring Scenarios

### 1. Performance Investigation
```powershell
# Quick performance overview
.\scripts\docker-monitoring.ps1 -Stats -Memory

# Detailed analysis
.\scripts\docker-monitoring.ps1 -All
```

### 2. Memory Issues
```powershell
# Check for OOM and memory usage
.\scripts\docker-monitoring.ps1 -OOM -Memory -CGroup -ContainerName app

# Real-time monitoring
.\scripts\docker-monitoring.ps1 -CTop
```

### 3. Log Management
```powershell
# Identify log-heavy containers
.\scripts\docker-monitoring.ps1 -Logs

# Clean up large logs (manual)
docker logs <container_name> > /dev/null
```

### 4. Resource Limits Investigation
```powershell
# Inspect specific container limits
.\scripts\docker-monitoring.ps1 -CGroup -ContainerName app
```

## Troubleshooting

### Permission Issues
Some commands require elevated permissions:
- Windows: Run PowerShell as Administrator
- Linux: Use `sudo` for log analysis and cgroup inspection

### Docker Socket Access
Ensure Docker daemon is running and accessible:
```bash
docker version
```

### CGroup Access
On some systems, cgroup inspection may require:
- Root permissions
- Specific cgroup v2 setup
- Docker daemon running with cgroup v2 support

## Best Practices

### 1. Regular Monitoring
- Run full monitoring checks daily
- Use ctop for real-time investigation
- Set up alerts for critical metrics

### 2. Log Management
- Monitor log sizes regularly
- Implement log rotation
- Clean up old logs periodically

### 3. Memory Management
- Set appropriate memory limits
- Monitor for OOM conditions
- Use memory profiling tools

### 4. Performance Tuning
- Identify resource bottlenecks
- Optimize container configurations
- Monitor trends over time

## Integration with Existing Tools

### Docker Compose
Add monitoring to your docker-compose.yml:
```yaml
services:
  monitor:
    image: quay.io/vektorlab/ctop:latest
    container_name: ctop
    network_mode: host
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
    command: ctop
```

### CI/CD Integration
Include monitoring in your deployment pipeline:
```yaml
- name: Monitor containers
  run: ./scripts/docker-monitoring.sh --all
```

### Alerting
Set up alerts based on monitoring output:
- High memory usage (>90%)
- OOM kills detected
- Large log files (>100MB)
- Container restarts

## Advanced Usage

### Custom Monitoring Scripts
Extend the monitoring scripts for specific needs:
```powershell
# Custom container check
$containers = docker ps --format "{{.Names}}"
foreach ($container in $containers) {
    $stats = docker stats --no-stream --format "{{.CPUPerc}}" $container
    if ([int]$stats.TrimEnd('%') -gt 80) {
        Write-Warning "High CPU usage in $container: $stats"
    }
}
```

### Automated Cleanup
Create automated log cleanup:
```powershell
# Clean logs older than 7 days
Get-ChildItem /var/lib/docker/containers/*/*-json.log | 
Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-7) } | 
Remove-Item
```

This monitoring system provides comprehensive visibility into your Docker container environment, helping you identify issues quickly and maintain optimal performance.
