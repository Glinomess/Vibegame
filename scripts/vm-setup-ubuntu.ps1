# VM Base Setup Script for Ubuntu/Debian (No GUI) - PowerShell Version
# This script helps prepare commands for VM setup

Write-Host "🚀 VM Base Setup Commands for Ubuntu/Debian" -ForegroundColor Blue
Write-Host ""

Write-Host "=== Resource Requirements ===" -ForegroundColor Yellow
Write-Host "RAM: 4-8 GB (recommended: 8 GB)"
Write-Host "vCPU: 2-4 cores (recommended: 4 cores)"
Write-Host "Disk: 20-40 GB (recommended: 40 GB SSD)"
Write-Host "Swap: 8 GB (will be configured)"
Write-Host ""

Write-Host "=== Step 1: Connect to your VM ===" -ForegroundColor Green
Write-Host "ssh username@your-vm-ip"
Write-Host ""

Write-Host "=== Step 2: Download and run the setup script ===" -ForegroundColor Green
Write-Host "wget https://raw.githubusercontent.com/your-repo/erudit-battle/main/scripts/vm-setup-ubuntu.sh"
Write-Host "chmod +x vm-setup-ubuntu.sh"
Write-Host "./vm-setup-ubuntu.sh"
Write-Host ""

Write-Host "=== Step 2.1: Docker Installation (if not using script) ===" -ForegroundColor Green
Write-Host "sudo apt-get update"
Write-Host "sudo apt-get install -y ca-certificates curl gnupg lsb-release"
Write-Host "sudo install -m 0755 -d /etc/apt/keyrings"
Write-Host "curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg"
Write-Host 'echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(. /etc/os-release; echo $VERSION_CODENAME) stable" | sudo tee /etc/apt/sources.list.d/docker.list >/dev/null'
Write-Host "sudo apt-get update"
Write-Host "sudo apt-get install -y docker-ce docker-ce-cli containerd.io"
Write-Host ""

Write-Host "# Install Docker Compose" -ForegroundColor Cyan
Write-Host "DOCKER_COMPOSE_VERSION=$(curl -s https://api.github.com/repos/docker/compose/releases/latest | grep 'tag_name' | cut -d\" -f4)"
Write-Host "sudo curl -L \"https://github.com/docker/compose/releases/download/${DOCKER_COMPOSE_VERSION}/docker-compose-$(uname -s)-$(uname -m)\" -o /usr/local/bin/docker-compose"
Write-Host "sudo chmod +x /usr/local/bin/docker-compose"
Write-Host ""

Write-Host "# Configure Docker" -ForegroundColor Cyan
Write-Host "sudo usermod -aG docker $USER"
Write-Host "sudo systemctl enable docker"
Write-Host "sudo systemctl start docker"
Write-Host ""

Write-Host "=== Step 3: Manual setup (alternative) ===" -ForegroundColor Green
Write-Host ""

Write-Host "# Update system" -ForegroundColor Cyan
Write-Host "sudo apt update && sudo apt upgrade -y"
Write-Host ""

Write-Host "# Install essential packages" -ForegroundColor Cyan
Write-Host "sudo apt install -y curl wget git htop vim nano unzip software-properties-common apt-transport-https ca-certificates gnupg lsb-release net-tools dnsutils iotop nethogs"
Write-Host ""

Write-Host "# Create 8GB swap file" -ForegroundColor Cyan
Write-Host "sudo fallocate -l 8G /swapfile"
Write-Host "sudo chmod 600 /swapfile"
Write-Host "sudo mkswap /swapfile"
Write-Host "sudo swapon /swapfile"
Write-Host "echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab"
Write-Host ""

Write-Host "# Configure kernel parameters" -ForegroundColor Cyan
Write-Host "echo 'vm.swappiness=30' | sudo tee /etc/sysctl.d/99-swappiness.conf"
Write-Host "echo 'vm.vfs_cache_pressure=100' | sudo tee /etc/sysctl.d/99-vfs-cache.conf"
Write-Host "sudo sysctl --system"
Write-Host ""

Write-Host "# Verify cgroups v2" -ForegroundColor Cyan
Write-Host "stat -fc %T /sys/fs/cgroup"
Write-Host ""

Write-Host "=== Step 4: Verification commands ===" -ForegroundColor Green
Write-Host "swapon --show"
Write-Host "free -h"
Write-Host "stat -fc %T /sys/fs/cgroup"
Write-Host "docker --version"
Write-Host "docker-compose --version"
Write-Host "docker-test"
Write-Host "sysctl vm.swappiness vm.vfs_cache_pressure"
Write-Host ""

Write-Host "=== Expected Results ===" -ForegroundColor Yellow
Write-Host "Swap: Should show /swapfile with 8G size"
Write-Host "Memory: Should show swap as 8.0Gi"
Write-Host "cgroups: Should show 'cgroup2fs'"
Write-Host "Docker: Should show version info"
Write-Host "Docker Compose: Should show version info"
Write-Host "docker-test: Should run hello-world container successfully"
Write-Host "Kernel params: swappiness=30, vfs_cache_pressure=100"
Write-Host ""

Write-Host "✅ VM setup commands ready!" -ForegroundColor Green
Write-Host "Copy and paste these commands into your Ubuntu/Debian VM terminal."
