#!/bin/bash

# VM Base Setup Script for Ubuntu/Debian (No GUI)
# This script prepares a VM with optimal settings for server workloads

set -e

echo "🚀 Starting VM base preparation for Ubuntu/Debian..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if running as root
if [[ $EUID -eq 0 ]]; then
   print_error "This script should not be run as root. Please run as a regular user with sudo privileges."
   exit 1
fi

# Check if sudo is available
if ! command -v sudo &> /dev/null; then
    print_error "sudo is not installed. Please install it first: apt update && apt install -y sudo"
    exit 1
fi

print_status "Updating system packages..."
sudo apt update && sudo apt upgrade -y

print_status "Installing essential packages..."
sudo apt install -y \
    curl \
    wget \
    git \
    htop \
    vim \
    nano \
    unzip \
    software-properties-common \
    apt-transport-https \
    ca-certificates \
    gnupg \
    lsb-release \
    net-tools \
    dnsutils \
    iotop \
    nethogs

print_status "Installing Docker Engine..."

# Add Docker's official GPG key
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg

# Add Docker repository
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \
https://download.docker.com/linux/ubuntu $(. /etc/os-release; echo $VERSION_CODENAME) stable" \
| sudo tee /etc/apt/sources.list.d/docker.list >/dev/null

# Update package index
sudo apt-get update

# Install Docker Engine
sudo apt-get install -y docker-ce docker-ce-cli containerd.io

print_success "Docker Engine installed"

print_status "Installing Docker Compose..."

# Install Docker Compose
DOCKER_COMPOSE_VERSION=$(curl -s https://api.github.com/repos/docker/compose/releases/latest | grep 'tag_name' | cut -d\" -f4)
sudo curl -L "https://github.com/docker/compose/releases/download/${DOCKER_COMPOSE_VERSION}/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

print_success "Docker Compose installed"

print_status "Setting up 8GB swap file..."

# Check if swap already exists
if swapon --show | grep -q "/swapfile"; then
    print_warning "Swap file already exists. Skipping swap creation."
else
    # Create 8GB swap file
    sudo fallocate -l 8G /swapfile
    sudo chmod 600 /swapfile
    sudo mkswap /swapfile
    
    # Enable swap
    sudo swapon /swapfile
    
    # Add to fstab for persistence
    echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
    
    print_success "8GB swap file created and enabled"
fi

print_status "Configuring kernel parameters for optimal performance..."

# Create sysctl configuration files
sudo tee /etc/sysctl.d/99-swappiness.conf > /dev/null <<EOF
# Less aggressive swapping - only swap when 70% of RAM is used
vm.swappiness=30
EOF

sudo tee /etc/sysctl.d/99-vfs-cache.conf > /dev/null <<EOF
# Don't reclaim page cache too aggressively
vm.vfs_cache_pressure=100
EOF

# Apply sysctl settings
sudo sysctl --system

print_success "Kernel parameters configured"

print_status "Verifying cgroups v2 support..."

# Check cgroups version
CGROUP_TYPE=$(stat -fc %T /sys/fs/cgroup 2>/dev/null || echo "unknown")

if [[ "$CGROUP_TYPE" == "cgroup2fs" ]]; then
    print_success "cgroups v2 is enabled"
elif [[ "$CGROUP_TYPE" == "tmpfs" ]]; then
    print_warning "cgroups v1 detected. Consider upgrading to Ubuntu 22.04+ for cgroups v2"
else
    print_warning "Could not determine cgroups version: $CGROUP_TYPE"
fi

print_status "Configuring Docker..."

# Add current user to docker group
sudo usermod -aG docker $USER

# Enable Docker service
sudo systemctl enable docker
sudo systemctl start docker

# Configure Docker daemon for better performance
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
  "experimental": false
}
EOF

# Restart Docker to apply configuration
sudo systemctl restart docker

print_success "Docker configured and started"

print_status "Setting up basic security..."

# Configure firewall (if ufw is available)
if command -v ufw &> /dev/null; then
    sudo ufw --force reset
    sudo ufw default deny incoming
    sudo ufw default allow outgoing
    sudo ufw allow ssh
    sudo ufw allow 2376/tcp  # Docker daemon
    sudo ufw --force enable
    print_success "UFW firewall configured"
fi

# Disable unnecessary services
print_status "Disabling unnecessary services..."
sudo systemctl disable snapd.service 2>/dev/null || true
sudo systemctl disable ModemManager.service 2>/dev/null || true
sudo systemctl disable bluetooth.service 2>/dev/null || true

print_status "Optimizing system limits..."

# Increase file descriptor limits
sudo tee -a /etc/security/limits.conf > /dev/null <<EOF
* soft nofile 65536
* hard nofile 65536
* soft nproc 65536
* hard nproc 65536
EOF

print_status "Setting up log rotation..."

# Configure logrotate for better log management
sudo tee /etc/logrotate.d/custom > /dev/null <<EOF
/var/log/*.log {
    daily
    missingok
    rotate 7
    compress
    delaycompress
    notifempty
    create 644 root root
}
EOF

print_status "Creating system monitoring script..."

# Create a simple system monitoring script
sudo tee /usr/local/bin/system-status > /dev/null <<'EOF'
#!/bin/bash
echo "=== System Status ==="
echo "Date: $(date)"
echo "Uptime: $(uptime)"
echo "Memory: $(free -h)"
echo "Disk: $(df -h /)"
echo "Load: $(cat /proc/loadavg)"
echo "Swap: $(swapon --show)"
echo "Docker: $(docker --version 2>/dev/null || echo 'Not installed')"
echo "Docker Compose: $(docker-compose --version 2>/dev/null || echo 'Not installed')"
echo "===================="
EOF

sudo chmod +x /usr/local/bin/system-status

print_status "Creating Docker test script..."

# Create Docker test script
sudo tee /usr/local/bin/docker-test > /dev/null <<'EOF'
#!/bin/bash
echo "=== Docker Test ==="
echo "Docker version: $(docker --version)"
echo "Docker Compose version: $(docker-compose --version)"
echo "Docker info:"
docker info
echo ""
echo "Testing Docker with hello-world..."
docker run --rm hello-world
echo "=== Test Complete ==="
EOF

sudo chmod +x /usr/local/bin/docker-test

print_status "Cleaning up..."

# Clean package cache
sudo apt autoremove -y
sudo apt autoclean

print_success "VM base setup completed successfully!"

echo ""
echo "=== Setup Summary ==="
echo "✅ System updated and essential packages installed"
echo "✅ Docker Engine and Docker Compose installed"
echo "✅ Docker configured with optimized settings"
echo "✅ 8GB swap file created and configured"
echo "✅ Kernel parameters optimized (swappiness=30, vfs_cache_pressure=100)"
echo "✅ cgroups v2 status checked"
echo "✅ Basic security configured"
echo "✅ System limits increased"
echo "✅ Log rotation configured"
echo "✅ System monitoring script created at /usr/local/bin/system-status"
echo "✅ Docker test script created at /usr/local/bin/docker-test"
echo ""

echo "=== Verification Commands ==="
echo "Check swap: swapon --show"
echo "Check memory: free -h"
echo "Check cgroups: stat -fc %T /sys/fs/cgroup"
echo "Check Docker: docker --version"
echo "Check Docker Compose: docker-compose --version"
echo "Check system status: system-status"
echo "Test Docker: docker-test"
echo "Check kernel params: sysctl vm.swappiness vm.vfs_cache_pressure"
echo ""

print_warning "IMPORTANT: You need to log out and log back in for Docker group membership to take effect!"
print_warning "After re-login, run 'docker-test' to verify Docker is working correctly."

print_success "VM is ready for containerized application deployment!"
