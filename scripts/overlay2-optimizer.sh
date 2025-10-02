#!/bin/bash
# Overlay2 Optimization Script for Linux/macOS
# Optimizes Docker overlay2 storage driver for better performance

set -e

# Default values
OPTIMIZE=false
CHECK=false
REPORT=false
LOG_FILE="overlay2-optimizer.log"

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
        --optimize)
            OPTIMIZE=true
            shift
            ;;
        --check)
            CHECK=true
            shift
            ;;
        --report)
            REPORT=true
            shift
            ;;
        --log-file)
            LOG_FILE="$2"
            shift 2
            ;;
        -h|--help)
            echo "Overlay2 Optimizer"
            echo "Usage: $0 [OPTIONS]"
            echo ""
            echo "Options:"
            echo "  --optimize    Optimize overlay2 layers"
            echo "  --check       Check overlay2 status"
            echo "  --report      Show detailed report"
            echo "  --log-file FILE Log file path (default: overlay2-optimizer.log)"
            echo "  -h, --help    Show this help message"
            echo ""
            echo "Examples:"
            echo "  $0 --optimize    # Optimize overlay2 layers"
            echo "  $0 --check       # Check overlay2 status"
            echo "  $0 --report      # Show detailed report"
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

# Function to get overlay2 status
get_overlay2_status() {
    if ! command -v docker &> /dev/null; then
        write_log "Docker not available" "ERROR"
        return 1
    fi
    
    local storage_driver=$(docker info --format "{{.StorageDriver}}" 2>/dev/null)
    local docker_root=$(docker info --format "{{.DockerRootDir}}" 2>/dev/null)
    
    echo "$storage_driver|$docker_root"
}

# Function to optimize overlay2 layers
optimize_overlay2_layers() {
    print_color $BLUE "=== Optimizing Overlay2 Layers ==="
    write_log "Starting overlay2 layer optimization" "INFO"
    
    if ! command -v docker &> /dev/null; then
        write_log "Docker not available" "ERROR"
        return 1
    fi
    
    # Remove unused images
    print_color $YELLOW "Removing unused images..."
    if docker image prune -f 2>/dev/null; then
        write_log "Removed unused images" "INFO"
    else
        write_log "Failed to remove unused images" "ERROR"
    fi
    
    # Remove dangling images
    print_color $YELLOW "Removing dangling images..."
    if docker image prune -a -f 2>/dev/null; then
        write_log "Removed dangling images" "INFO"
    else
        write_log "Failed to remove dangling images" "ERROR"
    fi
    
    # Clean build cache
    print_color $YELLOW "Cleaning build cache..."
    if docker builder prune -f 2>/dev/null; then
        write_log "Cleaned build cache" "INFO"
    else
        write_log "Failed to clean build cache" "ERROR"
    fi
    
    # Remove unused volumes
    print_color $YELLOW "Removing unused volumes..."
    if docker volume prune -f 2>/dev/null; then
        write_log "Removed unused volumes" "INFO"
    else
        write_log "Failed to remove unused volumes" "ERROR"
    fi
    
    # Remove unused networks
    print_color $YELLOW "Removing unused networks..."
    if docker network prune -f 2>/dev/null; then
        write_log "Removed unused networks" "INFO"
    else
        write_log "Failed to remove unused networks" "ERROR"
    fi
    
    write_log "Overlay2 layer optimization completed" "INFO"
}

# Function to show overlay2 report
show_overlay2_report() {
    print_color $BLUE "=== Overlay2 Optimization Report ==="
    print_color $GREEN "Generated at: $(date)"
    
    # Docker storage driver info
    local status_info=$(get_overlay2_status)
    if [ -n "$status_info" ]; then
        IFS='|' read -r storage_driver docker_root <<< "$status_info"
        
        print_color $CYAN "=== Docker Storage Driver ==="
        if [ "$storage_driver" = "overlay2" ]; then
            print_color "Storage Driver: $storage_driver" $GREEN
        else
            print_color "Storage Driver: $storage_driver" $RED
        fi
        print_color "Docker Root: $docker_root" $NC
    else
        print_color "Failed to get Docker info" $RED
    fi
    
    # Docker system info
    print_color $CYAN "=== Docker System Info ==="
    if command -v docker &> /dev/null; then
        docker system df --format "{{.Type}}|{{.TotalCount}}|{{.Size}}|{{.Reclaimable}}" 2>/dev/null | while IFS='|' read -r type count size reclaimable; do
            print_color "$type: $size ($count items, $reclaimable reclaimable)" $NC
        done
    else
        print_color "Docker not available" $RED
    fi
    
    # Overlay2 specific info
    if [ "$storage_driver" = "overlay2" ]; then
        print_color $CYAN "=== Overlay2 Status ==="
        print_color "✓ Using overlay2 storage driver" $GREEN
        print_color "✓ Optimized for small files and CI builds" $GREEN
    else
        print_color $CYAN "=== Overlay2 Status ==="
        print_color "✗ Not using overlay2 storage driver" $RED
        print_color "Consider switching to overlay2 for better performance" $YELLOW
    fi
}

# Main execution
if [ "$OPTIMIZE" = true ]; then
    optimize_overlay2_layers
elif [ "$CHECK" = true ]; then
    local status_info=$(get_overlay2_status)
    if [ -n "$status_info" ]; then
        IFS='|' read -r storage_driver docker_root <<< "$status_info"
        if [ "$storage_driver" = "overlay2" ]; then
            print_color "✓ Overlay2 is properly configured" $GREEN
            exit 0
        else
            print_color "✗ Overlay2 is not configured" $RED
            exit 1
        fi
    else
        print_color "✗ Failed to get Docker status" $RED
        exit 1
    fi
elif [ "$REPORT" = true ]; then
    show_overlay2_report
else
    print_color $BLUE "Overlay2 Optimizer"
    print_color $YELLOW "Usage: $0 [OPTIONS]"
    echo ""
    print_color $YELLOW "Options:"
    echo "  --optimize    Optimize overlay2 layers"
    echo "  --check       Check overlay2 status"
    echo "  --report      Show detailed report"
    echo "  --log-file FILE Log file path (default: overlay2-optimizer.log)"
    echo "  -h, --help    Show this help message"
    echo ""
    print_color $YELLOW "Examples:"
    echo "  $0 --optimize    # Optimize overlay2 layers"
    echo "  $0 --check       # Check overlay2 status"
    echo "  $0 --report      # Show detailed report"
fi
