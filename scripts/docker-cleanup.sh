#!/bin/bash
# Docker System Cleanup Script for Linux/macOS
# Cleans up dangling images, unused networks, volumes, and containers

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Default values
FORCE=false
DRY_RUN=false
LOGS_ONLY=false
IMAGES_ONLY=false
VOLUMES_ONLY=false
ALL=false

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        -f|--force)
            FORCE=true
            shift
            ;;
        --dry-run)
            DRY_RUN=true
            shift
            ;;
        --logs-only)
            LOGS_ONLY=true
            shift
            ;;
        --images-only)
            IMAGES_ONLY=true
            shift
            ;;
        --volumes-only)
            VOLUMES_ONLY=true
            shift
            ;;
        --all)
            ALL=true
            shift
            ;;
        -h|--help)
            echo "Docker Cleanup Script"
            echo "Usage: $0 [OPTIONS]"
            echo ""
            echo "Options:"
            echo "  --all          Full cleanup (logs + system + images + volumes)"
            echo "  --logs-only    Clear container logs only"
            echo "  --images-only  Remove unused images only"
            echo "  --volumes-only Remove unused volumes only"
            echo "  --dry-run      Show what would be removed"
            echo "  --force        Run default cleanup"
            echo "  -h, --help     Show this help message"
            echo ""
            echo "Add --dry-run to any command to see what would be removed without making changes"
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

# Function to get Docker disk usage
get_docker_disk_usage() {
    print_color $BLUE "=== Docker Disk Usage ==="
    docker system df
}

# Function to get container log sizes
get_container_log_sizes() {
    print_color $BLUE "=== Container Log Sizes ==="
    docker ps -a --format "table {{.ID}}\t{{.Names}}\t{{.Status}}"
    
    print_color $YELLOW "=== Large Log Files ==="
    # Find large log files
    local log_files=$(find /var/lib/docker/containers -name "*-json.log" -size +10M 2>/dev/null | head -10)
    
    if [ -n "$log_files" ]; then
        echo "Large log files found:"
        for log_file in $log_files; do
            local size=$(du -h "$log_file" | cut -f1)
            local container_id=$(basename $(dirname "$log_file"))
            echo "  $container_id: $size - $log_file"
        done
    else
        print_color $GREEN "No large log files found"
    fi
}

# Function to clear container logs
clear_container_logs() {
    local all_containers=$1
    
    print_color $YELLOW "=== Clearing Container Logs ==="
    
    if [ "$all_containers" = true ]; then
        # Clear logs for all containers
        local containers=$(docker ps -a -q)
        for container in $containers; do
            local container_name=$(docker inspect --format='{{.Name}}' "$container" | sed 's/\///')
            print_color $YELLOW "Clearing logs for container: $container_name"
            
            # Truncate log file
            local log_path="/var/lib/docker/containers/$container/$container-json.log"
            if [ -f "$log_path" ]; then
                sudo truncate -s 0 "$log_path"
                print_color $GREEN "✓ Cleared logs for $container_name"
            fi
        done
    else
        # Clear logs for running containers only
        local running_containers=$(docker ps -q)
        for container in $running_containers; do
            local container_name=$(docker inspect --format='{{.Name}}' "$container" | sed 's/\///')
            print_color $YELLOW "Clearing logs for running container: $container_name"
            
            # Truncate log file
            local log_path="/var/lib/docker/containers/$container/$container-json.log"
            if [ -f "$log_path" ]; then
                sudo truncate -s 0 "$log_path"
                print_color $GREEN "✓ Cleared logs for $container_name"
            fi
        done
    fi
}

# Function to remove Docker system
remove_docker_system() {
    local dry_run=$1
    
    print_color $BLUE "=== Docker System Cleanup ==="
    
    if [ "$dry_run" = true ]; then
        print_color $YELLOW "DRY RUN - Would remove:"
        docker system df
        return
    fi
    
    # Remove unused containers, networks, images, and build cache
    print_color $YELLOW "Removing unused containers, networks, images, and build cache..."
    docker system prune -af
    
    # Remove unused volumes
    print_color $YELLOW "Removing unused volumes..."
    docker volume prune -f
    
    # Remove unused networks
    print_color $YELLOW "Removing unused networks..."
    docker network prune -f
}

# Function to remove Docker images
remove_docker_images() {
    local dry_run=$1
    
    print_color $BLUE "=== Docker Images Cleanup ==="
    
    if [ "$dry_run" = true ]; then
        print_color $YELLOW "DRY RUN - Would remove:"
        docker images --filter "dangling=true"
        return
    fi
    
    # Remove dangling images
    print_color $YELLOW "Removing dangling images..."
    docker image prune -f
    
    # Remove unused images (not just dangling)
    print_color $YELLOW "Removing unused images..."
    docker image prune -a -f
}

# Function to remove Docker volumes
remove_docker_volumes() {
    local dry_run=$1
    
    print_color $BLUE "=== Docker Volumes Cleanup ==="
    
    if [ "$dry_run" = true ]; then
        print_color $YELLOW "DRY RUN - Would remove:"
        docker volume ls -f dangling=true
        return
    fi
    
    # Remove unused volumes
    print_color $YELLOW "Removing unused volumes..."
    docker volume prune -f
}

# Main cleanup function
start_cleanup() {
    print_color $BLUE "=== Docker Cleanup Script ==="
    print_color $GREEN "Started at: $(date)"
    
    # Show current disk usage
    get_docker_disk_usage
    
    # Show log sizes
    get_container_log_sizes
    
    if [ "$DRY_RUN" = true ]; then
        print_color $YELLOW "=== DRY RUN MODE ==="
        print_color $YELLOW "No changes will be made"
    fi
    
    # Perform cleanup based on parameters
    if [ "$LOGS_ONLY" = true ]; then
        clear_container_logs true
    elif [ "$IMAGES_ONLY" = true ]; then
        remove_docker_images $DRY_RUN
    elif [ "$VOLUMES_ONLY" = true ]; then
        remove_docker_volumes $DRY_RUN
    elif [ "$ALL" = true ]; then
        clear_container_logs true
        remove_docker_system $DRY_RUN
        remove_docker_images $DRY_RUN
        remove_docker_volumes $DRY_RUN
    else
        # Default cleanup
        clear_container_logs false
        remove_docker_system $DRY_RUN
    fi
    
    # Show final disk usage
    print_color $BLUE "=== Final Disk Usage ==="
    get_docker_disk_usage
    
    print_color $GREEN "Cleanup completed at: $(date)"
}

# Main execution
if [ "$FORCE" = true ] || [ "$ALL" = true ] || [ "$LOGS_ONLY" = true ] || [ "$IMAGES_ONLY" = true ] || [ "$VOLUMES_ONLY" = true ] || [ "$DRY_RUN" = true ]; then
    start_cleanup
else
    print_color $BLUE "Docker Cleanup Script"
    print_color $YELLOW "Usage: $0 [OPTIONS]"
    echo ""
    print_color $YELLOW "Options:"
    echo "  --all          Full cleanup (logs + system + images + volumes)"
    echo "  --logs-only    Clear container logs only"
    echo "  --images-only  Remove unused images only"
    echo "  --volumes-only Remove unused volumes only"
    echo "  --dry-run      Show what would be removed"
    echo "  --force        Run default cleanup"
    echo "  -h, --help     Show this help message"
    echo ""
    print_color $YELLOW "Add --dry-run to any command to see what would be removed without making changes"
fi
