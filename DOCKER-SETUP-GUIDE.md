# Docker Setup Guide for Ubuntu/Debian VMs

This guide provides detailed instructions for installing and configuring Docker Engine and Docker Compose on Ubuntu/Debian VMs.

## Quick Installation

### Automated Setup (Recommended)
```bash
# Run the complete VM setup script (includes Docker)
chmod +x scripts/vm-setup-ubuntu.sh
./scripts/vm-setup-ubuntu.sh
```

### Manual Docker Installation
```bash
# Update package index
sudo apt-get update

# Install prerequisites
sudo apt-get install -y ca-certificates curl gnupg lsb-release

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

# Install Docker Compose
DOCKER_COMPOSE_VERSION=$(curl -s https://api.github.com/repos/docker/compose/releases/latest | grep 'tag_name' | cut -d\" -f4)
sudo curl -L "https://github.com/docker/compose/releases/download/${DOCKER_COMPOSE_VERSION}/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose
```

## Post-Installation Configuration

### 1. Add User to Docker Group
```bash
# Add current user to docker group
sudo usermod -aG docker $USER

# Log out and log back in for changes to take effect
# Or use newgrp to apply group changes immediately
newgrp docker
```

### 2. Configure Docker Daemon
```bash
# Create Docker daemon configuration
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
```

### 3. Enable Docker Service
```bash
# Enable Docker to start on boot
sudo systemctl enable docker

# Start Docker service
sudo systemctl start docker

# Check Docker status
sudo systemctl status docker
```

## Verification

### Basic Docker Test
```bash
# Check Docker version
docker --version

# Check Docker Compose version
docker-compose --version

# Test Docker with hello-world container
docker run --rm hello-world

# Check Docker info
docker info
```

### Advanced Testing
```bash
# Run the built-in Docker test script
docker-test

# Test Docker Compose
echo 'version: "3.8"
services:
  test:
    image: hello-world' > docker-compose.test.yml

docker-compose -f docker-compose.test.yml up
rm docker-compose.test.yml
```

## Docker Configuration Options

### Production Configuration
```bash
# Optimized Docker daemon configuration for production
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
  },
  "default-address-pools": [
    {
      "base": "172.17.0.0/12",
      "size": 24
    }
  ]
}
EOF
```

### Development Configuration
```bash
# Docker daemon configuration for development
sudo tee /etc/docker/daemon.json > /dev/null <<EOF
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "50m",
    "max-file": "5"
  },
  "storage-driver": "overlay2",
  "live-restore": true,
  "userland-proxy": false,
  "experimental": true,
  "features": {
    "buildkit": true
  }
}
EOF
```

## Common Docker Commands

### Container Management
```bash
# List running containers
docker ps

# List all containers (including stopped)
docker ps -a

# Stop a container
docker stop <container_id>

# Remove a container
docker rm <container_id>

# Remove all stopped containers
docker container prune
```

### Image Management
```bash
# List images
docker images

# Remove an image
docker rmi <image_id>

# Remove unused images
docker image prune

# Pull an image
docker pull nginx:latest
```

### Docker Compose
```bash
# Start services
docker-compose up

# Start services in background
docker-compose up -d

# Stop services
docker-compose down

# View logs
docker-compose logs

# Scale services
docker-compose up --scale web=3
```

## Troubleshooting

### Docker Permission Denied
```bash
# Check if user is in docker group
groups $USER

# Add user to docker group
sudo usermod -aG docker $USER

# Log out and log back in
# Or use newgrp
newgrp docker
```

### Docker Service Not Running
```bash
# Check Docker service status
sudo systemctl status docker

# Start Docker service
sudo systemctl start docker

# Enable Docker service
sudo systemctl enable docker

# Check Docker logs
journalctl -u docker.service
```

### Docker Daemon Issues
```bash
# Check Docker daemon configuration
cat /etc/docker/daemon.json

# Validate JSON configuration
python3 -m json.tool /etc/docker/daemon.json

# Restart Docker daemon
sudo systemctl restart docker
```

### Storage Issues
```bash
# Check Docker storage usage
docker system df

# Clean up unused resources
docker system prune

# Clean up everything (including volumes)
docker system prune -a --volumes
```

## Security Best Practices

### 1. Run Containers as Non-Root
```bash
# Create a non-root user in Dockerfile
RUN adduser --disabled-password --gecos '' appuser
USER appuser
```

### 2. Use Specific Image Tags
```bash
# Instead of 'latest', use specific versions
docker run nginx:1.21.6
```

### 3. Scan Images for Vulnerabilities
```bash
# Install Docker Scout (if available)
docker scout quickview nginx:latest
```

### 4. Limit Container Resources
```bash
# Run container with resource limits
docker run --memory=512m --cpus=1 nginx:latest
```

## Performance Optimization

### 1. Use Multi-Stage Builds
```dockerfile
# Build stage
FROM node:16 AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production

# Production stage
FROM node:16-alpine
WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
COPY . .
CMD ["node", "index.js"]
```

### 2. Optimize Image Layers
```dockerfile
# Copy package files first for better caching
COPY package*.json ./
RUN npm ci --only=production

# Copy application code last
COPY . .
```

### 3. Use .dockerignore
```bash
# Create .dockerignore file
echo "node_modules
.git
*.md
.env" > .dockerignore
```

## Monitoring and Logging

### 1. Container Logs
```bash
# View container logs
docker logs <container_id>

# Follow logs in real-time
docker logs -f <container_id>

# View logs with timestamps
docker logs -t <container_id>
```

### 2. Resource Monitoring
```bash
# Monitor container resource usage
docker stats

# Monitor specific container
docker stats <container_id>
```

### 3. System Monitoring
```bash
# Check Docker system status
docker system df

# Check Docker events
docker events

# Run system status script
system-status
```

## Backup and Recovery

### 1. Backup Docker Volumes
```bash
# Create backup of volume
docker run --rm -v myvolume:/data -v $(pwd):/backup alpine tar czf /backup/volume-backup.tar.gz -C /data .
```

### 2. Backup Docker Images
```bash
# Save image to tar file
docker save -o nginx.tar nginx:latest

# Load image from tar file
docker load -i nginx.tar
```

### 3. Export Container
```bash
# Export container to tar file
docker export <container_id> > container-backup.tar

# Import container from tar file
docker import container-backup.tar myimage:latest
```

## Next Steps

After Docker setup:

1. **Container Orchestration**: Consider Docker Swarm or Kubernetes
2. **Container Registry**: Set up private registry or use cloud registry
3. **CI/CD Pipeline**: Integrate Docker with your build pipeline
4. **Monitoring**: Set up container monitoring with Prometheus/Grafana
5. **Security**: Implement container security scanning
6. **Backup Strategy**: Automate container and volume backups


