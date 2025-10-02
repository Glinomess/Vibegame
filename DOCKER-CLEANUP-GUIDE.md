# Docker Cleanup Implementation Guide

## Overview
This guide provides comprehensive Docker cleanup solutions to prevent memory and disk space issues in containerized applications. The implementation includes automated cleanup scripts, monitoring, and CI/CD integration.

## 🧹 Cleanup Scripts

### 1. Docker System Cleanup (`docker-cleanup.ps1` / `docker-cleanup.sh`)
**Purpose**: Comprehensive Docker system cleanup including images, containers, volumes, and networks.

**Usage**:
```bash
# Windows PowerShell
.\scripts\docker-cleanup.ps1 -All          # Full cleanup
.\scripts\docker-cleanup.ps1 -LogsOnly     # Clear logs only
.\scripts\docker-cleanup.ps1 -ImagesOnly   # Remove unused images
.\scripts\docker-cleanup.ps1 -DryRun       # Preview changes

# Linux/macOS
./scripts/docker-cleanup.sh --all          # Full cleanup
./scripts/docker-cleanup.sh --logs-only    # Clear logs only
./scripts/docker-cleanup.sh --images-only  # Remove unused images
./scripts/docker-cleanup.sh --dry-run      # Preview changes
```

**Features**:
- ✅ Removes dangling images and unused containers
- ✅ Cleans up unused volumes and networks
- ✅ Logs cleanup operations with timestamps
- ✅ Dry-run mode for safe testing
- ✅ Colored output for better visibility

### 2. Log Cleanup (`log-cleanup.ps1` / `log-cleanup.sh`)
**Purpose**: Specialized log file cleanup with size-based filtering.

**Usage**:
```bash
# Windows PowerShell
.\scripts\log-cleanup.ps1 -AllContainers                    # Clean all containers
.\scripts\log-cleanup.ps1 -ContainerId abc123               # Clean specific container
.\scripts\log-cleanup.ps1 -SizeThresholdMB 100              # Clean logs > 100MB
.\scripts\log-cleanup.ps1 -DryRun                           # Preview changes

# Linux/macOS
./scripts/log-cleanup.sh --all-containers                   # Clean all containers
./scripts/log-cleanup.sh -c abc123                          # Clean specific container
./scripts/log-cleanup.sh -s 100                             # Clean logs > 100MB
./scripts/log-cleanup.sh --dry-run                          # Preview changes
```

**Features**:
- ✅ Size-based log filtering
- ✅ Container-specific cleanup
- ✅ Detailed log statistics
- ✅ Safe truncation using `truncate` command

### 3. Automated Scheduling (`setup-cleanup-schedule.ps1` / `setup-cleanup-schedule.sh`)
**Purpose**: Sets up automated cleanup scheduling using Windows Task Scheduler or cron.

**Usage**:
```bash
# Windows PowerShell (Run as Administrator)
.\scripts\setup-cleanup-schedule.ps1 -Force                 # Install scheduled tasks
.\scripts\setup-cleanup-schedule.ps1 -List                  # View current tasks
.\scripts\setup-cleanup-schedule.ps1 -Remove                # Remove scheduled tasks

# Linux/macOS
./scripts/setup-cleanup-schedule.sh                         # Install cron jobs
./scripts/setup-cleanup-schedule.sh --list                  # View current jobs
./scripts/setup-cleanup-schedule.sh --remove                # Remove cron jobs
```

**Scheduled Jobs**:
- **Daily**: Log cleanup at 2:00 AM
- **Weekly**: Full system cleanup on Sundays at 3:00 AM
- **Hourly**: Log size monitoring every 6 hours
- **Daily**: Dry-run check at 1:00 AM

### 4. Monitoring & Alerts (`cleanup-monitor.ps1` / `cleanup-monitor.sh`)
**Purpose**: Monitors cleanup effectiveness and system health.

**Usage**:
```bash
# Windows PowerShell
.\scripts\cleanup-monitor.ps1 -Check                       # Run monitoring check
.\scripts\cleanup-monitor.ps1 -Report                      # Show detailed report
.\scripts\cleanup-monitor.ps1 -Alert                       # Check and alert if issues

# Linux/macOS
./scripts/cleanup-monitor.sh --check                       # Run monitoring check
./scripts/cleanup-monitor.sh --report                      # Show detailed report
./scripts/cleanup-monitor.sh --alert                       # Check and alert if issues
```

**Monitoring Features**:
- ✅ Disk space monitoring
- ✅ Docker resource usage tracking
- ✅ Log file size alerts
- ✅ Cleanup effectiveness analysis
- ✅ Automated alerting system

### 5. CI/CD Integration (`ci-cleanup.ps1` / `ci-cleanup.sh`)
**Purpose**: Automated cleanup for CI/CD pipelines.

**Usage**:
```bash
# Windows PowerShell
.\scripts\ci-cleanup.ps1 -PreBuild                         # Pre-build cleanup
.\scripts\ci-cleanup.ps1 -PostBuild                        # Post-build cleanup
.\scripts\ci-cleanup.ps1 -PreDeploy                        # Pre-deployment cleanup
.\scripts\ci-cleanup.ps1 -PostDeploy                       # Post-deployment cleanup
.\scripts\ci-cleanup.ps1 -Emergency                        # Emergency cleanup

# Linux/macOS
./scripts/ci-cleanup.sh --pre-build                        # Pre-build cleanup
./scripts/ci-cleanup.sh --post-build                       # Post-build cleanup
./scripts/ci-cleanup.sh --pre-deploy                       # Pre-deployment cleanup
./scripts/ci-cleanup.sh --post-deploy                      # Post-deployment cleanup
./scripts/ci-cleanup.sh --emergency                        # Emergency cleanup
```

## 📊 Monitoring & Alerts

### Disk Space Monitoring
- **Threshold**: 80% disk usage (configurable)
- **Alerts**: Automatic notifications when threshold exceeded
- **Actions**: Automatic cleanup triggers

### Log Size Monitoring
- **Threshold**: 100MB per log file (configurable)
- **Alerts**: Notifications for large log files
- **Actions**: Automatic log truncation

### Docker Resource Monitoring
- **Images**: Tracks unused and dangling images
- **Containers**: Monitors stopped containers
- **Volumes**: Tracks unused volumes
- **Networks**: Monitors unused networks

## 🔧 Configuration

### Environment Variables
```bash
# Docker cleanup settings
DOCKER_CLEANUP_LOG_FILE="cleanup.log"
DOCKER_CLEANUP_DISK_THRESHOLD=80
DOCKER_CLEANUP_LOG_SIZE_THRESHOLD=100

# Monitoring settings
CLEANUP_MONITOR_LOG_FILE="cleanup-monitor.log"
CLEANUP_MONITOR_ALERT_EMAIL="admin@example.com"
```

### Docker Daemon Configuration
```json
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "5m",
    "max-file": "2",
    "compress": "true"
  }
}
```

## 🚀 Quick Start

### 1. Install Cleanup Scripts
```bash
# Make scripts executable (Linux/macOS)
chmod +x scripts/*.sh

# Windows - scripts are already executable
```

### 2. Set Up Automated Cleanup
```bash
# Windows (Run as Administrator)
.\scripts\setup-cleanup-schedule.ps1 -Force

# Linux/macOS
./scripts/setup-cleanup-schedule.sh
```

### 3. Run Initial Cleanup
```bash
# Full system cleanup
.\scripts\docker-cleanup.ps1 -All          # Windows
./scripts/docker-cleanup.sh --all          # Linux/macOS
```

### 4. Monitor System Health
```bash
# Check system status
.\scripts\cleanup-monitor.ps1 -Report      # Windows
./scripts/cleanup-monitor.sh --report      # Linux/macOS
```

## 📈 Best Practices

### 1. Regular Maintenance
- **Daily**: Run log cleanup
- **Weekly**: Full system cleanup
- **Monthly**: Review and optimize cleanup policies

### 2. Monitoring
- **Set up alerts** for disk space and log size
- **Monitor cleanup effectiveness** regularly
- **Review logs** for any cleanup issues

### 3. CI/CD Integration
- **Pre-build**: Clean up build cache and dangling images
- **Post-build**: Remove intermediate layers
- **Pre-deploy**: Clean up old containers and images
- **Post-deploy**: Final cleanup of unused resources

### 4. Emergency Procedures
- **Emergency cleanup**: Use `-Emergency` flag to remove everything
- **Manual intervention**: Check logs and system status
- **Recovery**: Restart services after emergency cleanup

## 🛠️ Troubleshooting

### Common Issues

#### 1. Cleanup Scripts Not Working
```bash
# Check permissions
ls -la scripts/*.sh                    # Linux/macOS
Get-ExecutionPolicy                    # Windows

# Check Docker availability
docker --version
docker system df
```

#### 2. Scheduled Tasks Not Running
```bash
# Windows - Check Task Scheduler
Get-ScheduledTask -TaskName "*Docker*"

# Linux/macOS - Check cron
crontab -l
systemctl status cron
```

#### 3. High Disk Usage Despite Cleanup
```bash
# Check for large files
docker system df -v
find /var/lib/docker -type f -size +100M

# Run emergency cleanup
.\scripts\docker-cleanup.ps1 -All -Force
```

#### 4. Log Files Not Being Cleaned
```bash
# Check log file permissions
ls -la /var/lib/docker/containers/*/

# Manual log truncation
sudo truncate -s 0 /var/lib/docker/containers/<id>/<id>-json.log
```

### Debug Mode
```bash
# Enable verbose output
.\scripts\docker-cleanup.ps1 -All -Verbose
./scripts/docker-cleanup.sh --all --verbose
```

## 📋 Maintenance Checklist

### Daily
- [ ] Check disk usage
- [ ] Review cleanup logs
- [ ] Monitor container health

### Weekly
- [ ] Run full system cleanup
- [ ] Review cleanup effectiveness
- [ ] Check for large log files

### Monthly
- [ ] Review cleanup policies
- [ ] Update cleanup scripts
- [ ] Analyze resource usage patterns

## 🔗 Integration Examples

### GitHub Actions
```yaml
name: Docker Cleanup
on: [push, pull_request]
jobs:
  cleanup:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - name: Pre-build cleanup
        run: ./scripts/ci-cleanup.sh --pre-build
      - name: Build
        run: docker build -t myapp .
      - name: Post-build cleanup
        run: ./scripts/ci-cleanup.sh --post-build
```

### Jenkins Pipeline
```groovy
pipeline {
    agent any
    stages {
        stage('Pre-build Cleanup') {
            steps {
                sh './scripts/ci-cleanup.sh --pre-build'
            }
        }
        stage('Build') {
            steps {
                sh 'docker build -t myapp .'
            }
        }
        stage('Post-build Cleanup') {
            steps {
                sh './scripts/ci-cleanup.sh --post-build'
            }
        }
    }
}
```

## 📚 Additional Resources

- [Docker System Prune Documentation](https://docs.docker.com/engine/reference/commandline/system_prune/)
- [Docker Logging Drivers](https://docs.docker.com/config/containers/logging/)
- [Cron Job Scheduling](https://crontab.guru/)
- [Windows Task Scheduler](https://docs.microsoft.com/en-us/windows/win32/taskschd/task-scheduler-start-page)

## 🆘 Support

For issues or questions:
1. Check the troubleshooting section
2. Review cleanup logs
3. Run monitoring scripts
4. Check system resources

---

**Note**: Always test cleanup scripts in a non-production environment before deploying to production systems.
