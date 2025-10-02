# VM Base Setup Guide - Ubuntu/Debian (No GUI)

This guide provides comprehensive instructions for setting up a base Ubuntu/Debian VM optimized for server workloads.

## Resource Requirements

### Minimum Recommended Configuration
- **RAM**: 4-8 GB
- **vCPU**: 2-4 cores
- **Disk**: 20-40 GB (dynamic allocation)
- **Swap**: 8 GB (configured by script)

### Production Configuration
- **RAM**: 8-16 GB
- **vCPU**: 4-8 cores
- **Disk**: 40-100 GB (SSD recommended)
- **Swap**: 8-16 GB

## Quick Setup

### 1. Run the Setup Script

```bash
# Make the script executable
chmod +x scripts/vm-setup-ubuntu.sh

# Run the setup script
./scripts/vm-setup-ubuntu.sh
```

### 2. Manual Setup (Alternative)

If you prefer manual setup or need to customize the configuration:

#### Swap Configuration
```bash
# Create 8GB swap file
sudo fallocate -l 8G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile

# Enable swap
sudo swapon /swapfile

# Make it persistent
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

#### Kernel Parameters
```bash
# Configure swappiness (less aggressive swapping)
echo 'vm.swappiness=30' | sudo tee /etc/sysctl.d/99-swappiness.conf

# Configure VFS cache pressure (don't reclaim page cache too early)
echo 'vm.vfs_cache_pressure=100' | sudo tee /etc/sysctl.d/99-vfs-cache.conf

# Apply settings
sudo sysctl --system
```

#### cgroups v2 Verification
```bash
# Check cgroups version
stat -fc %T /sys/fs/cgroup
# Should output: cgroup2fs
```

## What the Script Does

### System Updates
- Updates all packages to latest versions
- Installs essential development and monitoring tools

### Docker Installation
- Installs Docker Engine (latest stable version)
- Installs Docker Compose (latest version from GitHub)
- Adds current user to docker group
- Configures Docker daemon with optimized settings
- Enables Docker service to start on boot

### Swap Configuration
- Creates 8GB swap file using `fallocate` (faster than `dd`)
- Sets proper permissions (600)
- Enables swap immediately
- Makes swap persistent across reboots

### Kernel Optimization
- **swappiness=30**: Only swap when 70% of RAM is used (default is 60)
- **vfs_cache_pressure=100**: Don't reclaim page cache too aggressively

### Security Setup
- Configures UFW firewall (if available)
- Opens port 2376 for Docker daemon
- Disables unnecessary services (snapd, ModemManager, bluetooth)
- Sets up basic security limits

### Monitoring & Maintenance
- Creates system status script at `/usr/local/bin/system-status`
- Creates Docker test script at `/usr/local/bin/docker-test`
- Configures log rotation
- Increases file descriptor limits

## Verification Commands

After setup, verify everything is working correctly:

```bash
# Check swap status
swapon --show

# Check memory usage
free -h

# Check cgroups version
stat -fc %T /sys/fs/cgroup

# Check Docker installation
docker --version
docker-compose --version

# Test Docker functionality
docker-test

# Check kernel parameters
sysctl vm.swappiness vm.vfs_cache_pressure

# Run system status
system-status

# Check system load
htop
```

## Expected Outputs

### Swap Verification
```bash
$ swapon --show
NAME      TYPE SIZE USED PRIO
/swapfile file   8G   0B   -2
```

### Memory Check
```bash
$ free -h
               total        used        free      shared  buff/cache   available
Mem:           7.8Gi       1.2Gi       4.1Gi       1.0Mi       2.5Gi       6.2Gi
Swap:          8.0Gi          0B       8.0Gi
```

### cgroups Check
```bash
$ stat -fc %T /sys/fs/cgroup
cgroup2fs
```

### Kernel Parameters
```bash
$ sysctl vm.swappiness vm.vfs_cache_pressure
vm.swappiness = 30
vm.vfs_cache_pressure = 100
```

### Docker Verification
```bash
$ docker --version
Docker version 24.0.7, build afdd53b

$ docker-compose --version
Docker Compose version v2.21.0

$ docker-test
=== Docker Test ===
Docker version: Docker version 24.0.7, build afdd53b
Docker Compose version: Docker Compose version v2.21.0
Docker info:
[Detailed Docker info output]
Testing Docker with hello-world...
Hello from Docker!
=== Test Complete ===
```

## Troubleshooting

### Swap Not Working
```bash
# Check if swap is enabled
sudo swapon --show

# If not enabled, try:
sudo swapon /swapfile

# Check fstab entry
cat /etc/fstab | grep swapfile
```

### cgroups v1 Instead of v2
- Ubuntu 22.04+ has cgroups v2 by default
- For older versions, consider upgrading
- Some container runtimes work with both versions

### High Memory Usage
```bash
# Check what's using memory
htop
# or
ps aux --sort=-%mem | head

# Check swap usage
free -h
```

### Kernel Parameters Not Applied
```bash
# Check if files exist
ls -la /etc/sysctl.d/99-*.conf

# Manually apply
sudo sysctl -p /etc/sysctl.d/99-swappiness.conf
sudo sysctl -p /etc/sysctl.d/99-vfs-cache.conf
```

### Docker Issues
```bash
# Check Docker service status
sudo systemctl status docker

# Start Docker if not running
sudo systemctl start docker

# Check Docker daemon configuration
cat /etc/docker/daemon.json

# Test Docker without sudo (after re-login)
docker run --rm hello-world

# Check Docker group membership
groups $USER

# Add user to docker group if needed
sudo usermod -aG docker $USER
# Then log out and log back in
```

### Docker Permission Denied
```bash
# If you get "permission denied" errors with Docker
# Make sure you're in the docker group
groups $USER

# If not in docker group, add yourself
sudo usermod -aG docker $USER

# Log out and log back in, then test
docker run --rm hello-world
```

## Performance Tuning

### For High-Memory Workloads
```bash
# Increase swappiness for more aggressive swapping
echo 'vm.swappiness=60' | sudo tee /etc/sysctl.d/99-swappiness.conf
```

### For Database Workloads
```bash
# Reduce swappiness to keep data in memory
echo 'vm.swappiness=10' | sudo tee /etc/sysctl.d/99-swappiness.conf
```

### For Container Workloads
```bash
# Ensure cgroups v2 is working
stat -fc %T /sys/fs/cgroup
# Should be: cgroup2fs

# Optimize Docker for production
sudo tee /etc/docker/daemon.json > /dev/null <<EOF
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  },
  "storage-driver": "overlay2",
  "live-restore": true,
  "userland-proxy": false,
  "experimental": false,
  "default-ulimits": {
    "memlock": {
      "Hard": -1,
      "Name": "memlock",
      "Soft": -1
    }
  }
}
EOF

# Restart Docker
sudo systemctl restart docker
```

## Security Considerations

1. **Firewall**: UFW is configured with basic rules
2. **Services**: Unnecessary services are disabled
3. **Limits**: File descriptor limits are increased
4. **Updates**: System is updated to latest packages

## Next Steps

After VM setup, consider:

1. **Container Orchestration**: Docker Swarm or Kubernetes for production
2. **SSL Certificates**: For HTTPS services (Let's Encrypt with certbot)
3. **Monitoring**: Prometheus, Grafana, or similar
4. **Backup Strategy**: Automated backups for Docker volumes
5. **Application Deployment**: Your specific application stack
6. **Docker Compose**: For multi-container applications
7. **Container Registry**: Docker Hub, AWS ECR, or private registry

## Support

For issues with this setup:

1. Check the verification commands above
2. Review system logs: `journalctl -xe`
3. Check swap status: `swapon --show`
4. Verify kernel parameters: `sysctl vm.swappiness`
5. Check Docker status: `sudo systemctl status docker`
6. Test Docker: `docker-test`
7. Check Docker logs: `journalctl -u docker.service`

## Script Features

- ✅ Non-interactive execution
- ✅ Colored output for better readability
- ✅ Error handling and validation
- ✅ Comprehensive logging
- ✅ Verification commands
- ✅ Security hardening
- ✅ Performance optimization
- ✅ Monitoring setup
- ✅ Docker Engine and Docker Compose installation
- ✅ Docker daemon optimization
- ✅ Docker group configuration
- ✅ Docker testing utilities
