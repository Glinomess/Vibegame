#!/bin/bash
# CI/CD Docker Cleanup Script for Linux/macOS
# Automated cleanup for CI/CD pipelines

set -e

# Default values
PRE_BUILD=false
POST_BUILD=false
PRE_DEPLOY=false
POST_DEPLOY=false
EMERGENCY=false
LOG_FILE="ci-cleanup.log"
VERBOSE=false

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
        --pre-build)
            PRE_BUILD=true
            shift
            ;;
        --post-build)
            POST_BUILD=true
            shift
            ;;
        --pre-deploy)
            PRE_DEPLOY=true
            shift
            ;;
        --post-deploy)
            POST_DEPLOY=true
            shift
            ;;
        --emergency)
            EMERGENCY=true
            shift
            ;;
        --log-file)
            LOG_FILE="$2"
            shift 2
            ;;
        --verbose)
            VERBOSE=true
            shift
            ;;
        -h|--help)
            echo "CI/CD Docker Cleanup Script"
            echo "Usage: $0 [OPTIONS]"
            echo ""
            echo "Options:"
            echo "  --pre-build     Cleanup before build"
            echo "  --post-build    Cleanup after build"
            echo "  --pre-deploy    Cleanup before deployment"
            echo "  --post-deploy   Cleanup after deployment"
            echo "  --emergency     Emergency cleanup (removes everything)"
            echo "  --log-file FILE Log file path (default: ci-cleanup.log)"
            echo "  --verbose       Show detailed output"
            echo "  -h, --help      Show this help message"
            echo ""
            echo "Examples:"
            echo "  $0 --pre-build --verbose    # Pre-build cleanup with details"
            echo "  $0 --post-deploy            # Post-deployment cleanup"
            echo "  $0 --emergency              # Emergency cleanup"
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
    
    if [ "$VERBOSE" = true ]; then
        case $level in
            "ERROR") print_color $RED "$log_entry" ;;
            "WARN") print_color $YELLOW "$log_entry" ;;
            "INFO") print_color $GREEN "$log_entry" ;;
            *) print_color $NC "$log_entry" ;;
        esac
    fi
}

# Function to test if Docker is available
test_docker_available() {
    if command -v docker &> /dev/null; then
        return 0
    else
        write_log "Docker is not available" "ERROR"
        return 1
    fi
}

# Function to get Docker disk usage
get_docker_disk_usage() {
    if command -v docker &> /dev/null; then
        docker system df --format "{{.Type}}|{{.TotalCount}}|{{.Size}}|{{.Reclaimable}}" 2>/dev/null || echo "Docker not available"
    else
        echo "Docker not installed"
    fi
}

# Function to start pre-build cleanup
start_pre_build_cleanup() {
    print_color $BLUE "=== Pre-Build Cleanup ==="
    write_log "Starting pre-build cleanup" "INFO"
    
    if ! test_docker_available; then
        write_log "Docker not available, skipping cleanup" "WARN"
        return
    fi
    
    # Clean up dangling images and build cache
    print_color $YELLOW "Cleaning up dangling images and build cache..."
    if docker image prune -f 2>/dev/null; then
        write_log "Cleaned up dangling images" "INFO"
    else
        write_log "Failed to clean dangling images" "ERROR"
    fi
    
    # Clean up build cache
    if docker builder prune -f 2>/dev/null; then
        write_log "Cleaned up build cache" "INFO"
    else
        write_log "Failed to clean build cache" "ERROR"
    fi
    
    # Show disk usage after cleanup
    local disk_usage=$(get_docker_disk_usage)
    if [ -n "$disk_usage" ]; then
        print_color $CYAN "Docker disk usage after pre-build cleanup:"
        echo "$disk_usage" | while IFS='|' read -r type count size reclaimable; do
            print_color "  $type: $size ($count items, $reclaimable reclaimable)" $NC
        done
    fi
    
    write_log "Pre-build cleanup completed" "INFO"
}

# Function to start post-build cleanup
start_post_build_cleanup() {
    print_color $BLUE "=== Post-Build Cleanup ==="
    write_log "Starting post-build cleanup" "INFO"
    
    if ! test_docker_available; then
        write_log "Docker not available, skipping cleanup" "WARN"
        return
    fi
    
    # Clean up intermediate build layers
    print_color $YELLOW "Cleaning up intermediate build layers..."
    if docker image prune -f 2>/dev/null; then
        write_log "Cleaned up intermediate images" "INFO"
    else
        write_log "Failed to clean intermediate images" "ERROR"
    fi
    
    # Clean up build cache
    if docker builder prune -f 2>/dev/null; then
        write_log "Cleaned up build cache" "INFO"
    else
        write_log "Failed to clean build cache" "ERROR"
    fi
    
    # Clean up unused networks
    if docker network prune -f 2>/dev/null; then
        write_log "Cleaned up unused networks" "INFO"
    else
        write_log "Failed to clean unused networks" "ERROR"
    fi
    
    write_log "Post-build cleanup completed" "INFO"
}

# Function to start pre-deploy cleanup
start_pre_deploy_cleanup() {
    print_color $BLUE "=== Pre-Deploy Cleanup ==="
    write_log "Starting pre-deploy cleanup" "INFO"
    
    if ! test_docker_available; then
        write_log "Docker not available, skipping cleanup" "WARN"
        return
    fi
    
    # Stop and remove old containers
    print_color $YELLOW "Stopping and removing old containers..."
    local old_containers=$(docker ps -a --filter "status=exited" -q 2>/dev/null)
    if [ -n "$old_containers" ]; then
        if docker rm $old_containers 2>/dev/null; then
            local count=$(echo "$old_containers" | wc -w)
            write_log "Removed $count old containers" "INFO"
        else
            write_log "Failed to remove old containers" "ERROR"
        fi
    fi
    
    # Clean up old images (keep last 3 versions)
    print_color $YELLOW "Cleaning up old images..."
    local images=$(docker images --format "{{.Repository}}:{{.Tag}}|{{.CreatedAt}}" 2>/dev/null | sort)
    local grouped_images=$(echo "$images" | awk -F'|' '{print $1}' | sed 's/:[0-9]*$//' | sort | uniq)
    
    for image_base in $grouped_images; do
        local image_versions=$(echo "$images" | grep "^$image_base:" | sort -t'|' -k2 -r)
        local version_count=$(echo "$image_versions" | wc -l)
        
        if [ "$version_count" -gt 3 ]; then
            local to_remove=$(echo "$image_versions" | tail -n +4 | cut -d'|' -f1)
            for image in $to_remove; do
                if docker rmi "$image" -f 2>/dev/null; then
                    write_log "Removed old image: $image" "INFO"
                fi
            done
        fi
    done
    
    # Clean up unused volumes
    if docker volume prune -f 2>/dev/null; then
        write_log "Cleaned up unused volumes" "INFO"
    else
        write_log "Failed to clean unused volumes" "ERROR"
    fi
    
    write_log "Pre-deploy cleanup completed" "INFO"
}

# Function to start post-deploy cleanup
start_post_deploy_cleanup() {
    print_color $BLUE "=== Post-Deploy Cleanup ==="
    write_log "Starting post-deploy cleanup" "INFO"
    
    if ! test_docker_available; then
        write_log "Docker not available, skipping cleanup" "WARN"
        return
    fi
    
    # Clean up dangling images
    print_color $YELLOW "Cleaning up dangling images..."
    if docker image prune -f 2>/dev/null; then
        write_log "Cleaned up dangling images" "INFO"
    else
        write_log "Failed to clean dangling images" "ERROR"
    fi
    
    # Clean up build cache
    if docker builder prune -f 2>/dev/null; then
        write_log "Cleaned up build cache" "INFO"
    else
        write_log "Failed to clean build cache" "ERROR"
    fi
    
    # Clean up unused networks
    if docker network prune -f 2>/dev/null; then
        write_log "Cleaned up unused networks" "INFO"
    else
        write_log "Failed to clean unused networks" "ERROR"
    fi
    
    # Show final disk usage
    local disk_usage=$(get_docker_disk_usage)
    if [ -n "$disk_usage" ]; then
        print_color $CYAN "Docker disk usage after post-deploy cleanup:"
        echo "$disk_usage" | while IFS='|' read -r type count size reclaimable; do
            print_color "  $type: $size ($count items, $reclaimable reclaimable)" $NC
        done
    fi
    
    write_log "Post-deploy cleanup completed" "INFO"
}

# Function to start emergency cleanup
start_emergency_cleanup() {
    print_color $RED "=== Emergency Cleanup ==="
    write_log "Starting emergency cleanup" "WARN"
    
    if ! test_docker_available; then
        write_log "Docker not available, skipping cleanup" "WARN"
        return
    fi
    
    # Stop all containers
    print_color $YELLOW "Stopping all containers..."
    local running_containers=$(docker ps -q 2>/dev/null)
    if [ -n "$running_containers" ]; then
        if docker stop $running_containers 2>/dev/null; then
            write_log "Stopped all containers" "INFO"
        else
            write_log "Failed to stop containers" "ERROR"
        fi
    fi
    
    # Remove all containers
    print_color $YELLOW "Removing all containers..."
    local all_containers=$(docker ps -a -q 2>/dev/null)
    if [ -n "$all_containers" ]; then
        if docker rm $all_containers 2>/dev/null; then
            write_log "Removed all containers" "INFO"
        else
            write_log "Failed to remove containers" "ERROR"
        fi
    fi
    
    # Remove all images
    print_color $YELLOW "Removing all images..."
    local all_images=$(docker images -q 2>/dev/null)
    if [ -n "$all_images" ]; then
        if docker rmi $all_images -f 2>/dev/null; then
            write_log "Removed all images" "INFO"
        else
            write_log "Failed to remove images" "ERROR"
        fi
    fi
    
    # Remove all volumes
    print_color $YELLOW "Removing all volumes..."
    local all_volumes=$(docker volume ls -q 2>/dev/null)
    if [ -n "$all_volumes" ]; then
        if docker volume rm $all_volumes 2>/dev/null; then
            write_log "Removed all volumes" "INFO"
        else
            write_log "Failed to remove volumes" "ERROR"
        fi
    fi
    
    # Remove all networks
    print_color $YELLOW "Removing all networks..."
    local all_networks=$(docker network ls -q 2>/dev/null)
    if [ -n "$all_networks" ]; then
        if docker network rm $all_networks 2>/dev/null; then
            write_log "Removed all networks" "INFO"
        else
            write_log "Failed to remove networks" "ERROR"
        fi
    fi
    
    # System prune
    print_color $YELLOW "Running system prune..."
    if docker system prune -af --volumes 2>/dev/null; then
        write_log "Completed system prune" "INFO"
    else
        write_log "Failed to run system prune" "ERROR"
    fi
    
    write_log "Emergency cleanup completed" "WARN"
}

# Function to show cleanup summary
show_cleanup_summary() {
    print_color $BLUE "=== Cleanup Summary ==="
    print_color $CYAN "Log file: $LOG_FILE"
    
    if [ -f "$LOG_FILE" ]; then
        print_color $YELLOW "Recent log entries:"
        tail -20 "$LOG_FILE" | while IFS= read -r line; do
            print_color "  $line" $NC
        done
    fi
    
    # Show current Docker disk usage
    if test_docker_available; then
        local disk_usage=$(get_docker_disk_usage)
        if [ -n "$disk_usage" ]; then
            print_color $CYAN "Current Docker disk usage:"
            echo "$disk_usage" | while IFS='|' read -r type count size reclaimable; do
                print_color "  $type: $size ($count items, $reclaimable reclaimable)" $NC
            done
        fi
    fi
}

# Main execution
if [ "$PRE_BUILD" = true ]; then
    start_pre_build_cleanup
elif [ "$POST_BUILD" = true ]; then
    start_post_build_cleanup
elif [ "$PRE_DEPLOY" = true ]; then
    start_pre_deploy_cleanup
elif [ "$POST_DEPLOY" = true ]; then
    start_post_deploy_cleanup
elif [ "$EMERGENCY" = true ]; then
    start_emergency_cleanup
else
    print_color $BLUE "CI/CD Docker Cleanup Script"
    print_color $YELLOW "Usage: $0 [OPTIONS]"
    echo ""
    print_color $YELLOW "Options:"
    echo "  --pre-build     Cleanup before build"
    echo "  --post-build    Cleanup after build"
    echo "  --pre-deploy    Cleanup before deployment"
    echo "  --post-deploy   Cleanup after deployment"
    echo "  --emergency     Emergency cleanup (removes everything)"
    echo "  --log-file FILE Log file path (default: ci-cleanup.log)"
    echo "  --verbose       Show detailed output"
    echo "  -h, --help      Show this help message"
    echo ""
    print_color $YELLOW "Examples:"
    echo "  $0 --pre-build --verbose    # Pre-build cleanup with details"
    echo "  $0 --post-deploy            # Post-deployment cleanup"
    echo "  $0 --emergency              # Emergency cleanup"
    exit 0
fi

show_cleanup_summary
