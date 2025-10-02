#!/bin/bash
# Inode and Dentry Cache Monitoring Script for Linux/macOS
# Monitors inode usage and overlay2 performance

set -e

# Default values
CHECK=false
REPORT=false
ALERT=false
LOG_FILE="inode-monitor.log"
INODE_THRESHOLD_PERCENT=80
DENTRY_THRESHOLD_MB=100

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
        --check)
            CHECK=true
            shift
            ;;
        --report)
            REPORT=true
            shift
            ;;
        --alert)
            ALERT=true
            shift
            ;;
        --log-file)
            LOG_FILE="$2"
            shift 2
            ;;
        --inode-threshold)
            INODE_THRESHOLD_PERCENT="$2"
            shift 2
            ;;
        --dentry-threshold)
            DENTRY_THRESHOLD_MB="$2"
            shift 2
            ;;
        -h|--help)
            echo "Inode and Overlay2 Monitor"
            echo "Usage: $0 [OPTIONS]"
            echo ""
            echo "Options:"
            echo "  --check                    Run monitoring check"
            echo "  --report                   Show detailed report"
            echo "  --alert                    Check and exit with error code if alerts"
            echo "  --log-file FILE            Log file path (default: inode-monitor.log)"
            echo "  --inode-threshold PERCENT  Inode usage threshold (default: 80)"
            echo "  --dentry-threshold MB      Dentry threshold (default: 100)"
            echo "  -h, --help                 Show this help message"
            echo ""
            echo "Examples:"
            echo "  $0 --check                           # Run check and log results"
            echo "  $0 --report                          # Show comprehensive report"
            echo "  $0 --alert --inode-threshold 90      # Alert if inode > 90% used"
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

# Function to get inode usage
get_inode_usage() {
    if command -v df &> /dev/null; then
        df -i | awk 'NR>1 {print $1 "|" $2 "|" $3 "|" $4 "|" $5 "|" $6}' | while IFS='|' read -r filesystem inodes used available use_percent mounted_on; do
            # Remove % from use_percent
            local use_percent_clean=${use_percent%\%}
            echo "$filesystem|$inodes|$used|$available|$use_percent_clean|$mounted_on"
        done
    else
        write_log "df command not available" "ERROR"
        return 1
    fi
}

# Function to get Docker overlay2 info
get_docker_overlay2_info() {
    if ! command -v docker &> /dev/null; then
        write_log "Docker not available" "ERROR"
        return 1
    fi
    
    local docker_root=$(docker info --format "{{.DockerRootDir}}" 2>/dev/null)
    if [ -n "$docker_root" ]; then
        local overlay2_path="$docker_root/overlay2"
        if [ -d "$overlay2_path" ]; then
            local overlay2_size=$(du -s "$overlay2_path" 2>/dev/null | cut -f1)
            local overlay2_size_mb=$((overlay2_size / 1024))
            local file_count=$(find "$overlay2_path" -type f 2>/dev/null | wc -l)
            
            echo "$overlay2_path|$overlay2_size|$overlay2_size_mb|$file_count"
        else
            write_log "Docker overlay2 directory not found" "WARN"
            return 1
        fi
    else
        write_log "Docker root directory not found" "ERROR"
        return 1
    fi
}

# Function to get Docker layer info
get_docker_layer_info() {
    if ! command -v docker &> /dev/null; then
        return 1
    fi
    
    docker images --format "{{.Repository}}:{{.Tag}}|{{.Size}}|{{.CreatedAt}}" 2>/dev/null | while IFS='|' read -r image size created; do
        echo "$image|$size|$created"
    done
}

# Function to get Docker container layer usage
get_docker_container_layer_usage() {
    if ! command -v docker &> /dev/null; then
        return 1
    fi
    
    docker ps -a --format "{{.ID}}|{{.Names}}|{{.Image}}|{{.Status}}" 2>/dev/null | while IFS='|' read -r id name image status; do
        local layer_size=$(docker exec "$id" du -sh / 2>/dev/null | head -1 | cut -f1 || echo "N/A")
        echo "$id|$name|$image|$status|$layer_size"
    done
}

# Function to test inode threshold
test_inode_threshold() {
    local threshold=$1
    local alerts=()
    
    while IFS='|' read -r filesystem inodes used available use_percent mounted_on; do
        if [ "$use_percent" -gt "$threshold" ]; then
            alerts+=("Filesystem $filesystem inode usage: ${use_percent}% (threshold: ${threshold}%)")
        fi
    done <<< "$(get_inode_usage)"
    
    printf '%s\n' "${alerts[@]}"
}

# Function to test overlay2 size
test_overlay2_size() {
    local threshold=$1
    local alerts=()
    
    local overlay2_info=$(get_docker_overlay2_info)
    if [ -n "$overlay2_info" ]; then
        IFS='|' read -r path size size_mb file_count <<< "$overlay2_info"
        if [ "$size_mb" -gt "$threshold" ]; then
            alerts+=("Docker overlay2 size: ${size_mb}MB (threshold: ${threshold}MB)")
        fi
    fi
    
    printf '%s\n' "${alerts[@]}"
}

# Function to get dentry cache info
get_dentry_cache_info() {
    if [ -f "/proc/sys/fs/dentry-state" ]; then
        local dentry_state=$(cat /proc/sys/fs/dentry-state 2>/dev/null)
        if [ -n "$dentry_state" ]; then
            local values=($dentry_state)
            if [ ${#values[@]} -ge 4 ]; then
                echo "${values[0]}|${values[1]}|${values[2]}|${values[3]}"
            fi
        fi
    else
        write_log "Dentry state file not found" "WARN"
        return 1
    fi
}

# Function to optimize overlay2
optimize_overlay2() {
    print_color $BLUE "=== Overlay2 Optimization ==="
    write_log "Starting overlay2 optimization" "INFO"
    
    if ! command -v docker &> /dev/null; then
        write_log "Docker not available" "ERROR"
        return 1
    fi
    
    # Clean up unused layers
    print_color $YELLOW "Cleaning up unused layers..."
    if docker image prune -f 2>/dev/null; then
        write_log "Cleaned up unused layers" "INFO"
    else
        write_log "Failed to clean unused layers" "ERROR"
    fi
    
    # Clean up build cache
    print_color $YELLOW "Cleaning up build cache..."
    if docker builder prune -f 2>/dev/null; then
        write_log "Cleaned up build cache" "INFO"
    else
        write_log "Failed to clean build cache" "ERROR"
    fi
    
    # Clean up unused volumes
    print_color $YELLOW "Cleaning up unused volumes..."
    if docker volume prune -f 2>/dev/null; then
        write_log "Cleaned up unused volumes" "INFO"
    else
        write_log "Failed to clean unused volumes" "ERROR"
    fi
    
    write_log "Overlay2 optimization completed" "INFO"
}

# Function to show inode report
show_inode_report() {
    print_color $BLUE "=== Inode and Overlay2 Report ==="
    print_color $GREEN "Generated at: $(date)"
    
    # Inode usage
    print_color $CYAN "=== Inode Usage ==="
    while IFS='|' read -r filesystem inodes used available use_percent mounted_on; do
        local color=$GREEN
        if [ "$use_percent" -gt "$INODE_THRESHOLD_PERCENT" ]; then
            color=$RED
        fi
        print_color "$filesystem : ${use_percent}% used ($used/$inodes inodes)" $color
    done <<< "$(get_inode_usage)"
    
    # Docker overlay2 info
    print_color $CYAN "=== Docker Overlay2 Info ==="
    local overlay2_info=$(get_docker_overlay2_info)
    if [ -n "$overlay2_info" ]; then
        IFS='|' read -r path size size_mb file_count <<< "$overlay2_info"
        print_color "Path: $path" $NC
        print_color "Size: ${size_mb}MB" $NC
        print_color "File Count: $file_count" $NC
    else
        print_color "Docker overlay2 not found or not accessible" $YELLOW
    fi
    
    # Docker layer info
    print_color $CYAN "=== Docker Layer Info ==="
    local layer_count=0
    while IFS='|' read -r image size created; do
        if [ $layer_count -lt 10 ]; then
            print_color "$image : $size (created: $created)" $NC
            layer_count=$((layer_count + 1))
        fi
    done <<< "$(get_docker_layer_info)"
    
    if [ $layer_count -eq 0 ]; then
        print_color "No Docker images found" $YELLOW
    elif [ $layer_count -eq 10 ]; then
        print_color "... and more images" $YELLOW
    fi
    
    # Container layer usage
    print_color $CYAN "=== Container Layer Usage ==="
    local container_count=0
    while IFS='|' read -r id name image status layer_size; do
        print_color "$name ($status) : $layer_size" $NC
        container_count=$((container_count + 1))
    done <<< "$(get_docker_container_layer_usage)"
    
    if [ $container_count -eq 0 ]; then
        print_color "No containers found" $YELLOW
    fi
    
    # Dentry cache info
    print_color $CYAN "=== Dentry Cache Info ==="
    local dentry_info=$(get_dentry_cache_info)
    if [ -n "$dentry_info" ]; then
        IFS='|' read -r nr_dentry unused_dentry age_limit want_pages <<< "$dentry_info"
        print_color "Dentry entries: $nr_dentry" $NC
        print_color "Unused dentries: $unused_dentry" $NC
        print_color "Age limit: $age_limit" $NC
        print_color "Want pages: $want_pages" $NC
    else
        print_color "Dentry cache info not available" $YELLOW
    fi
}

# Function to start inode check
start_inode_check() {
    print_color $BLUE "=== Inode and Overlay2 Check ==="
    write_log "Starting inode and overlay2 check" "INFO"
    
    local alerts=()
    
    # Check inode usage
    local inode_alerts=$(test_inode_threshold "$INODE_THRESHOLD_PERCENT")
    if [ -n "$inode_alerts" ]; then
        while IFS= read -r alert; do
            alerts+=("$alert")
        done <<< "$inode_alerts"
    fi
    
    # Check overlay2 size
    local overlay2_alerts=$(test_overlay2_size "$DENTRY_THRESHOLD_MB")
    if [ -n "$overlay2_alerts" ]; then
        while IFS= read -r alert; do
            alerts+=("$alert")
        done <<< "$overlay2_alerts"
    fi
    
    # Send alerts
    if [ ${#alerts[@]} -gt 0 ]; then
        for alert in "${alerts[@]}"; do
            write_log "ALERT: $alert" "WARN"
            print_color "🚨 ALERT: $alert" $YELLOW
        done
    else
        write_log "No inode or overlay2 alerts triggered" "INFO"
    fi
    
    write_log "Inode and overlay2 check completed" "INFO"
    printf '%s\n' "${alerts[@]}"
}

# Main execution
if [ "$CHECK" = true ]; then
    start_inode_check
elif [ "$REPORT" = true ]; then
    show_inode_report
elif [ "$ALERT" = true ]; then
    alerts=$(start_inode_check)
    if [ -n "$alerts" ]; then
        exit 1
    else
        exit 0
    fi
else
    print_color $BLUE "Inode and Overlay2 Monitor"
    print_color $YELLOW "Usage: $0 [OPTIONS]"
    echo ""
    print_color $YELLOW "Options:"
    echo "  --check                    Run monitoring check"
    echo "  --report                   Show detailed report"
    echo "  --alert                    Check and exit with error code if alerts"
    echo "  --log-file FILE            Log file path (default: inode-monitor.log)"
    echo "  --inode-threshold PERCENT  Inode usage threshold (default: 80)"
    echo "  --dentry-threshold MB      Dentry threshold (default: 100)"
    echo "  -h, --help                 Show this help message"
    echo ""
    print_color $YELLOW "Examples:"
    echo "  $0 --check                           # Run check and log results"
    echo "  $0 --report                          # Show comprehensive report"
    echo "  $0 --alert --inode-threshold 90      # Alert if inode > 90% used"
fi
