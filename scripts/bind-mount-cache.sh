#!/bin/bash
# Bind Mount Cache Script for Linux/macOS
# Creates bind mounts for CI build dependency caching

set -e

# Default values
SETUP=false
CLEAN=false
STATUS=false
CACHE_DIR="/var/lib/docker-cache"
LOG_FILE="bind-mount-cache.log"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --setup)
            SETUP=true
            shift
            ;;
        --clean)
            CLEAN=true
            shift
            ;;
        --status)
            STATUS=true
            shift
            ;;
        --cache-dir)
            CACHE_DIR="$2"
            shift 2
            ;;
        --log-file)
            LOG_FILE="$2"
            shift 2
            ;;
        -h|--help)
            echo "Bind Mount Cache Manager"
            echo "Usage: $0 [OPTIONS]"
            echo ""
            echo "Options:"
            echo "  --setup              Set up bind mount cache"
            echo "  --clean              Clean cache and generated files"
            echo "  --status             Show cache status"
            echo "  --cache-dir DIR      Cache directory (default: /var/lib/docker-cache)"
            echo "  --log-file FILE      Log file path (default: bind-mount-cache.log)"
            echo "  -h, --help           Show this help message"
            echo ""
            echo "Examples:"
            echo "  $0 --setup                    # Set up cache"
            echo "  $0 --status                   # Check status"
            echo "  $0 --clean                    # Clean everything"
            echo "  $0 --cache-dir /tmp/cache     # Use custom cache directory"
            exit 0
            ;;
        *)
            echo "Unknown option $1"
            exit 1
            ;;
    esac
done

# Function to print colored output
print_color() {
    local color=$1
    local message=$2
    echo -e "${color}${message}${NC}"
}

# Function to write to log
write_log() {
    local message=$1
    local level=${2:-"INFO"}
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    local log_entry="[$timestamp] [$level] $message"
    
    echo "$log_entry" >> "$LOG_FILE"
    
    case $level in
        "ERROR") print_color $RED "$log_entry" ;;
        "WARN") print_color $YELLOW "$log_entry" ;;
        "INFO") print_color $GREEN "$log_entry" ;;
        *) print_color $NC "$log_entry" ;;
    esac
}

# Function to create cache directory
create_cache_directory() {
    local cache_dir=$1
    
    if [ ! -d "$cache_dir" ]; then
        if sudo mkdir -p "$cache_dir" 2>/dev/null; then
            write_log "Created cache directory: $cache_dir" "INFO"
        else
            write_log "Failed to create cache directory: $cache_dir" "ERROR"
            return 1
        fi
    fi
    
    # Create subdirectories for different cache types
    local subdirs=("node_modules" "npm-cache" "pnpm-cache" "yarn-cache" "pip-cache" "apt-cache")
    for subdir in "${subdirs[@]}"; do
        local subdir_path="$cache_dir/$subdir"
        if [ ! -d "$subdir_path" ]; then
            if sudo mkdir -p "$subdir_path" 2>/dev/null; then
                write_log "Created cache subdirectory: $subdir_path" "INFO"
            else
                write_log "Failed to create cache subdirectory: $subdir_path" "ERROR"
            fi
        fi
    done
    
    # Set proper permissions
    sudo chown -R $(whoami):$(whoami) "$cache_dir" 2>/dev/null || true
    sudo chmod -R 755 "$cache_dir" 2>/dev/null || true
    
    return 0
}

# Function to get cache status
get_cache_status() {
    local cache_dir=$1
    
    local status=""
    if [ -d "$cache_dir" ]; then
        local size=$(du -s "$cache_dir" 2>/dev/null | cut -f1)
        local size_mb=$((size / 1024))
        local last_modified=$(stat -c%y "$cache_dir" 2>/dev/null || echo "Unknown")
        local subdirs=$(ls -1 "$cache_dir" 2>/dev/null | tr '\n' ',' | sed 's/,$//')
        
        echo "exists|$size_mb|$last_modified|$subdirs"
    else
        echo "missing|0|Unknown|"
    fi
}

# Function to create Docker Compose with cache
create_docker_compose_with_cache() {
    local cache_dir=$1
    
    local compose_content="version: '3.9'
services:
  app:
    build: .
    volumes:
      # Bind mount caches to prevent overlay2 bloat
      - ${cache_dir}/node_modules:/app/node_modules
      - ${cache_dir}/npm-cache:/root/.npm
      - ${cache_dir}/pnpm-cache:/root/.pnpm
      - ${cache_dir}/yarn-cache:/root/.yarn
      - ${cache_dir}/pip-cache:/root/.cache/pip
      - ${cache_dir}/apt-cache:/var/cache/apt
    environment:
      - NODE_ENV=production
      - NPM_CONFIG_CACHE=/root/.npm
      - PNPM_CACHE_DIR=/root/.pnpm
      - YARN_CACHE_FOLDER=/root/.yarn
    # Overlay2 optimization
    tmpfs:
      - /tmp:size=1g,noexec,nosuid,nodev
      - /var/tmp:size=512m,noexec,nosuid,nodev"
    
    local compose_file="docker-compose.cache.yml"
    echo "$compose_content" > "$compose_file"
    write_log "Created Docker Compose file with cache bind mounts: $compose_file" "INFO"
    echo "$compose_file"
}

# Function to create Dockerfile with cache
create_dockerfile_with_cache() {
    local dockerfile_content="# Multi-stage build with cache optimization
FROM node:18-alpine AS base

# Install pnpm
RUN npm install -g pnpm@9.0.0

# Set working directory
WORKDIR /app

# Copy package files
COPY package.json pnpm-lock.yaml ./
COPY server/package.json server/pnpm-lock.yaml ./server/

# Install dependencies with cache mount
RUN --mount=type=cache,target=/root/.pnpm \\
    pnpm install --frozen-lockfile

# Copy source code
COPY . .

# Build the application
RUN pnpm build

# Production stage
FROM node:18-alpine AS production

# Install pnpm and curl
RUN npm install -g pnpm@9.0.0 && apk add --no-cache curl

# Set working directory
WORKDIR /app

# Copy built application
COPY --from=base /app/dist ./dist
COPY --from=base /app/server/dist ./server/dist
COPY --from=base /app/server/prisma ./server/prisma
COPY --from=base /app/server/node_modules ./server/node_modules
COPY --from=base /app/server/package.json ./server/package.json

# Set environment
ENV NODE_ENV=production
ENV PORT=3000

# Expose port
EXPOSE 3000

# Start the application
CMD [\"node\", \"server/dist/index.js\"]"
    
    local dockerfile_file="Dockerfile.cache"
    echo "$dockerfile_content" > "$dockerfile_file"
    write_log "Created optimized Dockerfile with cache mounts: $dockerfile_file" "INFO"
    echo "$dockerfile_file"
}

# Function to start cache setup
start_cache_setup() {
    print_color $BLUE "=== Bind Mount Cache Setup ==="
    write_log "Starting bind mount cache setup" "INFO"
    
    # Create cache directory
    if ! create_cache_directory "$CACHE_DIR"; then
        print_color "Failed to create cache directory" $RED
        return 1
    fi
    
    # Create Docker Compose file with cache
    local compose_file=$(create_docker_compose_with_cache "$CACHE_DIR")
    
    # Create optimized Dockerfile
    local dockerfile_file=$(create_dockerfile_with_cache)
    
    print_color $GREEN "=== Cache Setup Complete ==="
    print_color "Cache directory: $CACHE_DIR" $CYAN
    print_color "Docker Compose: $compose_file" $CYAN
    print_color "Dockerfile: $dockerfile_file" $CYAN
    
    print_color $YELLOW "=== Usage ==="
    print_color "To use the cache:" $NC
    print_color "  docker-compose -f $compose_file up --build" $NC
    print_color "  docker build -f $dockerfile_file -t myapp ." $NC
    
    write_log "Bind mount cache setup completed" "INFO"
    return 0
}

# Function to start cache clean
start_cache_clean() {
    print_color $BLUE "=== Cleaning Bind Mount Cache ==="
    write_log "Starting cache cleanup" "INFO"
    
    if [ -d "$CACHE_DIR" ]; then
        if sudo rm -rf "$CACHE_DIR" 2>/dev/null; then
            write_log "Removed cache directory: $CACHE_DIR" "INFO"
        else
            write_log "Failed to remove cache directory: $CACHE_DIR" "ERROR"
        fi
    fi
    
    # Remove generated files
    local files=("docker-compose.cache.yml" "Dockerfile.cache")
    for file in "${files[@]}"; do
        if [ -f "$file" ]; then
            rm -f "$file"
            write_log "Removed file: $file" "INFO"
        fi
    done
    
    write_log "Cache cleanup completed" "INFO"
}

# Function to show cache status
show_cache_status() {
    print_color $BLUE "=== Bind Mount Cache Status ==="
    print_color $GREEN "Generated at: $(date)"
    
    local status_info=$(get_cache_status "$CACHE_DIR")
    IFS='|' read -r exists size_mb last_modified subdirs <<< "$status_info"
    
    print_color $CYAN "=== Cache Directory Status ==="
    print_color "Path: $CACHE_DIR" $NC
    if [ "$exists" = "exists" ]; then
        print_color "Exists: Yes" $GREEN
        print_color "Size: ${size_mb}MB" $NC
        print_color "Last Modified: $last_modified" $NC
        print_color "Subdirectories: $subdirs" $NC
    else
        print_color "Exists: No" $RED
    fi
    
    # Check for generated files
    print_color $CYAN "=== Generated Files ==="
    local files=("docker-compose.cache.yml" "Dockerfile.cache")
    for file in "${files[@]}"; do
        if [ -f "$file" ]; then
            print_color "$file : Exists" $GREEN
        else
            print_color "$file : Not found" $YELLOW
        fi
    done
}

# Main execution
if [ "$SETUP" = true ]; then
    start_cache_setup
elif [ "$CLEAN" = true ]; then
    start_cache_clean
elif [ "$STATUS" = true ]; then
    show_cache_status
else
    print_color $BLUE "Bind Mount Cache Manager"
    print_color $YELLOW "Usage: $0 [OPTIONS]"
    echo ""
    print_color $YELLOW "Options:"
    echo "  --setup              Set up bind mount cache"
    echo "  --clean              Clean cache and generated files"
    echo "  --status             Show cache status"
    echo "  --cache-dir DIR      Cache directory (default: /var/lib/docker-cache)"
    echo "  --log-file FILE      Log file path (default: bind-mount-cache.log)"
    echo "  -h, --help           Show this help message"
    echo ""
    print_color $YELLOW "Examples:"
    echo "  $0 --setup                    # Set up cache"
    echo "  $0 --status                   # Check status"
    echo "  $0 --clean                    # Clean everything"
    echo "  $0 --cache-dir /tmp/cache     # Use custom cache directory"
fi
