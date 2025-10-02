#!/bin/bash
# Docker Log Cleanup Script for Linux/macOS
# Specifically targets large log files and provides detailed log management

set -e

# Default values
CONTAINER_ID=""
ALL_CONTAINERS=false
RUNNING_ONLY=false
DRY_RUN=false
SIZE_THRESHOLD_MB=10
FORCE=false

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
        -c|--container)
            CONTAINER_ID="$2"
            shift 2
            ;;
        --all-containers)
            ALL_CONTAINERS=true
            shift
            ;;
        --running-only)
            RUNNING_ONLY=true
            shift
            ;;
        --dry-run)
            DRY_RUN=true
            shift
            ;;
        -s|--size-threshold)
            SIZE_THRESHOLD_MB="$2"
            shift 2
            ;;
        -f|--force)
            FORCE=true
            shift
            ;;
        -h|--help)
            echo "Docker Log Cleanup Script"
            echo "Usage: $0 [OPTIONS]"
            echo ""
            echo "Options:"
            echo "  -c, --container ID     Clean specific container"
            echo "  --all-containers       Clean all containers"
            echo "  --running-only         Clean running containers only"
            echo "  -s, --size-threshold   Clean logs larger than N MB (default: 10)"
            echo "  --dry-run              Show what would be cleaned"
            echo "  -f, --force            Run default cleanup"
            echo "  -h, --help             Show this help message"
            echo ""
            echo "Examples:"
            echo "  $0 -c abc123                    # Clean specific container"
            echo "  $0 --all-containers --dry-run   # See what would be cleaned"
            echo "  $0 -s 100                       # Clean logs > 100MB"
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

# Function to get container info
get_container_info() {
    local id=$1
    docker inspect "$id" --format '{{.Name}}|{{.State.Status}}|{{.Created}}|{{.State.StartedAt}}' 2>/dev/null || echo ""
}

# Function to get log file info
get_log_file_info() {
    local container_id=$1
    local log_path="/var/lib/docker/containers/$container_id/$container_id-json.log"
    
    if [ -f "$log_path" ]; then
        local size=$(stat -c%s "$log_path" 2>/dev/null || echo "0")
        local size_mb=$(echo "scale=2; $size / 1024 / 1024" | bc 2>/dev/null || echo "0")
        local last_write=$(stat -c%y "$log_path" 2>/dev/null || echo "Unknown")
        
        echo "$log_path|$size|$size_mb|$last_write"
    else
        echo "|0|0|Unknown"
    fi
}

# Function to show log statistics
show_log_statistics() {
    print_color $BLUE "=== Log File Statistics ==="
    
    local total_size=0
    local large_files=0
    local container_count=0
    
    local containers
    if [ -n "$CONTAINER_ID" ]; then
        containers=("$CONTAINER_ID")
    else
        mapfile -t containers < <(docker ps -a -q)
    fi
    
    for id in "${containers[@]}"; do
        local container_info=$(get_container_info "$id")
        if [ -n "$container_info" ]; then
            IFS='|' read -r name status created started <<< "$container_info"
            local log_info=$(get_log_file_info "$id")
            
            if [ "$log_info" != "|0|0|Unknown" ]; then
                IFS='|' read -r log_path size size_mb last_write <<< "$log_info"
                container_count=$((container_count + 1))
                total_size=$((total_size + size))
                
                # Convert size to MB for comparison
                local size_mb_int=$(echo "$size_mb" | cut -d. -f1)
                
                if [ "$size_mb_int" -gt "$SIZE_THRESHOLD_MB" ]; then
                    large_files=$((large_files + 1))
                    print_color $RED "LARGE: $name ($status) - ${size_mb}MB"
                else
                    print_color $GREEN "OK: $name ($status) - ${size_mb}MB"
                fi
            fi
        fi
    done
    
    local total_size_mb=$(echo "scale=2; $total_size / 1024 / 1024" | bc 2>/dev/null || echo "0")
    
    print_color $CYAN "Summary:"
    echo "  Total containers with logs: $container_count"
    echo "  Total log size: ${total_size_mb}MB"
    echo "  Large files (>${SIZE_THRESHOLD_MB}MB): $large_files"
}

# Function to clear container log
clear_container_log() {
    local container_id=$1
    local dry_run=$2
    
    local container_info=$(get_container_info "$container_id")
    if [ -z "$container_info" ]; then
        print_color $RED "Container $container_id not found"
        return 1
    fi
    
    IFS='|' read -r name status created started <<< "$container_info"
    local log_info=$(get_log_file_info "$container_id")
    
    if [ "$log_info" = "|0|0|Unknown" ]; then
        print_color $YELLOW "No log file found for $name"
        return 1
    fi
    
    IFS='|' read -r log_path size size_mb last_write <<< "$log_info"
    
    print_color $CYAN "Container: $name ($status)"
    print_color $YELLOW "  Log size: ${size_mb}MB"
    print_color $YELLOW "  Last write: $last_write"
    
    if [ "$dry_run" = true ]; then
        print_color $YELLOW "  [DRY RUN] Would truncate log file"
        return 0
    fi
    
    if sudo truncate -s 0 "$log_path" 2>/dev/null; then
        print_color $GREEN "  ✓ Log file truncated successfully"
        return 0
    else
        print_color $RED "  ✗ Failed to truncate log file"
        return 1
    fi
}

# Function to clear logs by size
clear_logs_by_size() {
    local threshold_mb=$1
    local dry_run=$2
    
    print_color $BLUE "=== Clearing Logs Larger Than ${threshold_mb}MB ==="
    
    local cleared_count=0
    local total_cleared_size=0
    
    local containers
    if [ -n "$CONTAINER_ID" ]; then
        containers=("$CONTAINER_ID")
    else
        mapfile -t containers < <(docker ps -a -q)
    fi
    
    for id in "${containers[@]}"; do
        local log_info=$(get_log_file_info "$id")
        if [ "$log_info" != "|0|0|Unknown" ]; then
            IFS='|' read -r log_path size size_mb last_write <<< "$log_info"
            
            # Convert size to MB for comparison
            local size_mb_int=$(echo "$size_mb" | cut -d. -f1)
            
            if [ "$size_mb_int" -gt "$threshold_mb" ]; then
                local container_info=$(get_container_info "$id")
                if [ -n "$container_info" ]; then
                    IFS='|' read -r name status created started <<< "$container_info"
                    print_color $CYAN "Processing: $name"
                    
                    if clear_container_log "$id" "$dry_run"; then
                        cleared_count=$((cleared_count + 1))
                        total_cleared_size=$((total_cleared_size + size))
                    fi
                fi
            fi
        fi
    done
    
    local total_cleared_size_mb=$(echo "scale=2; $total_cleared_size / 1024 / 1024" | bc 2>/dev/null || echo "0")
    
    print_color $BLUE "=== Cleanup Summary ==="
    if [ "$dry_run" = true ]; then
        print_color $YELLOW "Would clear $cleared_count log files"
        print_color $YELLOW "Would free ${total_cleared_size_mb}MB"
    else
        print_color $GREEN "Cleared $cleared_count log files"
        print_color $GREEN "Freed ${total_cleared_size_mb}MB"
    fi
}

# Function to clear all logs
clear_all_logs() {
    local dry_run=$1
    
    print_color $BLUE "=== Clearing All Container Logs ==="
    
    local cleared_count=0
    local total_cleared_size=0
    
    local containers
    if [ -n "$CONTAINER_ID" ]; then
        containers=("$CONTAINER_ID")
    else
        mapfile -t containers < <(docker ps -a -q)
    fi
    
    for id in "${containers[@]}"; do
        local log_info=$(get_log_file_info "$id")
        if [ "$log_info" != "|0|0|Unknown" ]; then
            IFS='|' read -r log_path size size_mb last_write <<< "$log_info"
            
            local container_info=$(get_container_info "$id")
            if [ -n "$container_info" ]; then
                IFS='|' read -r name status created started <<< "$container_info"
                print_color $CYAN "Processing: $name"
                
                if clear_container_log "$id" "$dry_run"; then
                    cleared_count=$((cleared_count + 1))
                    total_cleared_size=$((total_cleared_size + size))
                fi
            fi
        fi
    done
    
    local total_cleared_size_mb=$(echo "scale=2; $total_cleared_size / 1024 / 1024" | bc 2>/dev/null || echo "0")
    
    print_color $BLUE "=== Cleanup Summary ==="
    if [ "$dry_run" = true ]; then
        print_color $YELLOW "Would clear $cleared_count log files"
        print_color $YELLOW "Would free ${total_cleared_size_mb}MB"
    else
        print_color $GREEN "Cleared $cleared_count log files"
        print_color $GREEN "Freed ${total_cleared_size_mb}MB"
    fi
}

# Main cleanup function
start_log_cleanup() {
    print_color $BLUE "=== Docker Log Cleanup Script ==="
    print_color $GREEN "Started at: $(date)"
    
    # Show current log statistics
    show_log_statistics
    
    if [ "$DRY_RUN" = true ]; then
        print_color $YELLOW "=== DRY RUN MODE ==="
        print_color $YELLOW "No changes will be made"
    fi
    
    # Perform cleanup based on parameters
    if [ -n "$CONTAINER_ID" ]; then
        print_color $BLUE "=== Cleaning Specific Container ==="
        clear_container_log "$CONTAINER_ID" "$DRY_RUN"
    elif [ "$ALL_CONTAINERS" = true ]; then
        clear_all_logs "$DRY_RUN"
    else
        clear_logs_by_size "$SIZE_THRESHOLD_MB" "$DRY_RUN"
    fi
    
    # Show final statistics
    print_color $BLUE "=== Final Log Statistics ==="
    show_log_statistics
    
    print_color $GREEN "Log cleanup completed at: $(date)"
}

# Main execution
if [ "$FORCE" = true ] || [ -n "$CONTAINER_ID" ] || [ "$ALL_CONTAINERS" = true ] || [ "$RUNNING_ONLY" = true ] || [ "$DRY_RUN" = true ]; then
    start_log_cleanup
else
    print_color $BLUE "Docker Log Cleanup Script"
    print_color $YELLOW "Usage: $0 [OPTIONS]"
    echo ""
    print_color $YELLOW "Options:"
    echo "  -c, --container ID     Clean specific container"
    echo "  --all-containers       Clean all containers"
    echo "  --running-only         Clean running containers only"
    echo "  -s, --size-threshold   Clean logs larger than N MB (default: 10)"
    echo "  --dry-run              Show what would be cleaned"
    echo "  -f, --force            Run default cleanup"
    echo "  -h, --help             Show this help message"
    echo ""
    print_color $YELLOW "Examples:"
    echo "  $0 -c abc123                    # Clean specific container"
    echo "  $0 --all-containers --dry-run   # See what would be cleaned"
    echo "  $0 -s 100                       # Clean logs > 100MB"
fi
