#!/bin/bash
# Docker Cleanup Monitoring Script for Linux/macOS
# Monitors cleanup effectiveness and sends alerts

set -e

# Default values
CHECK=false
ALERT=false
REPORT=false
LOG_FILE="cleanup-monitor.log"
DISK_THRESHOLD_PERCENT=80
LOG_SIZE_THRESHOLD_MB=100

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
        --alert)
            ALERT=true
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
        --disk-threshold)
            DISK_THRESHOLD_PERCENT="$2"
            shift 2
            ;;
        --log-size-threshold)
            LOG_SIZE_THRESHOLD_MB="$2"
            shift 2
            ;;
        -h|--help)
            echo "Docker Cleanup Monitor"
            echo "Usage: $0 [OPTIONS]"
            echo ""
            echo "Options:"
            echo "  --check                    Run monitoring check"
            echo "  --report                   Show detailed report"
            echo "  --alert                    Check and exit with error code if alerts"
            echo "  --log-file FILE            Log file path (default: cleanup-monitor.log)"
            echo "  --disk-threshold PERCENT   Disk usage threshold (default: 80)"
            echo "  --log-size-threshold MB    Log size threshold (default: 100)"
            echo "  -h, --help                 Show this help message"
            echo ""
            echo "Examples:"
            echo "  $0 --check                           # Run check and log results"
            echo "  $0 --report                          # Show comprehensive report"
            echo "  $0 --alert --disk-threshold 90       # Alert if disk > 90% full"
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

# Function to get Docker disk usage
get_docker_disk_usage() {
    if command -v docker &> /dev/null; then
        docker system df --format "table {{.Type}}\t{{.TotalCount}}\t{{.Size}}\t{{.Reclaimable}}" 2>/dev/null || echo "Docker not available"
    else
        echo "Docker not installed"
    fi
}

# Function to get Docker disk usage parsed
get_docker_disk_usage_parsed() {
    if ! command -v docker &> /dev/null; then
        return 1
    fi
    
    local df_output=$(docker system df --format "{{.Type}}|{{.TotalCount}}|{{.Size}}|{{.Reclaimable}}" 2>/dev/null)
    
    while IFS= read -r line; do
        if [[ $line =~ ^(.+)\|(.+)\|(.+)\|(.+)$ ]]; then
            local type="${BASH_REMATCH[1]}"
            local count="${BASH_REMATCH[2]}"
            local size="${BASH_REMATCH[3]}"
            local reclaimable="${BASH_REMATCH[4]}"
            
            echo "$type|$count|$size|$reclaimable"
        fi
    done <<< "$df_output"
}

# Function to get system disk usage
get_system_disk_usage() {
    df -h | awk 'NR>1 {print $1 "|" $2 "|" $3 "|" $4 "|" $5}' | while IFS='|' read -r filesystem size used avail percent; do
        # Remove % from percent
        percent=${percent%\%}
        echo "$filesystem|$size|$used|$avail|$percent"
    done
}

# Function to get container log sizes
get_container_log_sizes() {
    if ! command -v docker &> /dev/null; then
        return 1
    fi
    
    local containers=$(docker ps -a --format "{{.ID}}|{{.Names}}|{{.Status}}" 2>/dev/null)
    
    while IFS='|' read -r id name status; do
        local log_path="/var/lib/docker/containers/$id/$id-json.log"
        if [ -f "$log_path" ]; then
            local size_bytes=$(stat -c%s "$log_path" 2>/dev/null || echo "0")
            local size_mb=$(echo "scale=2; $size_bytes / 1024 / 1024" | bc 2>/dev/null || echo "0")
            local last_write=$(stat -c%y "$log_path" 2>/dev/null || echo "Unknown")
            
            echo "$id|$name|$status|$size_mb|$last_write"
        fi
    done <<< "$containers"
}

# Function to test disk space alert
test_disk_space_alert() {
    local threshold=$1
    local alerts=()
    
    while IFS='|' read -r filesystem size used avail percent; do
        if [ "$percent" -gt "$threshold" ]; then
            alerts+=("Filesystem $filesystem is ${percent}% full ($used used of $size)")
        fi
    done <<< "$(get_system_disk_usage)"
    
    printf '%s\n' "${alerts[@]}"
}

# Function to test log size alert
test_log_size_alert() {
    local threshold=$1
    local alerts=()
    
    while IFS='|' read -r id name status size_mb last_write; do
        local size_mb_int=$(echo "$size_mb" | cut -d. -f1)
        if [ "$size_mb_int" -gt "$threshold" ]; then
            alerts+=("Container $name has large log file: ${size_mb}MB")
        fi
    done <<< "$(get_container_log_sizes)"
    
    printf '%s\n' "${alerts[@]}"
}

# Function to test Docker reclaimable space
test_docker_reclaimable_space() {
    local alerts=()
    
    while IFS='|' read -r type count size reclaimable; do
        if [ -n "$reclaimable" ] && [ "$reclaimable" != "0B" ]; then
            alerts+=("$type has reclaimable space: $reclaimable")
        fi
    done <<< "$(get_docker_disk_usage_parsed)"
    
    printf '%s\n' "${alerts[@]}"
}

# Function to send alert
send_alert() {
    local message=$1
    local level=${2:-"WARN"}
    
    write_log "ALERT: $message" "$level"
    
    # Here you can add email, Slack, or other notification methods
    # For now, we'll just log and display
    
    case $level in
        "ERROR") print_color $RED "🚨 ALERT: $message" ;;
        "WARN") print_color $YELLOW "🚨 ALERT: $message" ;;
        "INFO") print_color $GREEN "🚨 ALERT: $message" ;;
        *) print_color $NC "🚨 ALERT: $message" ;;
    esac
}

# Function to get cleanup effectiveness
get_cleanup_effectiveness() {
    local log_file=$1
    
    if [ ! -f "$log_file" ]; then
        echo "No cleanup log found"
        return
    fi
    
    local cleanup_entries=$(grep -i "cleanup" "$log_file" 2>/dev/null | tail -1)
    local cleanup_count=$(grep -i "cleanup" "$log_file" 2>/dev/null | wc -l)
    
    echo "Recent cleanups: $cleanup_count"
    if [ -n "$cleanup_entries" ]; then
        echo "Last cleanup: $cleanup_entries"
    fi
}

# Function to show monitoring report
show_monitoring_report() {
    print_color $BLUE "=== Docker Cleanup Monitoring Report ==="
    print_color $GREEN "Generated at: $(date)"
    
    # System disk usage
    print_color $CYAN "=== System Disk Usage ==="
    while IFS='|' read -r filesystem size used avail percent; do
        local color=$GREEN
        if [ "$percent" -gt "$DISK_THRESHOLD_PERCENT" ]; then
            color=$RED
        fi
        print_color "$filesystem : ${percent}% used ($used / $size)" $color
    done <<< "$(get_system_disk_usage)"
    
    # Docker disk usage
    print_color $CYAN "=== Docker Disk Usage ==="
    while IFS='|' read -r type count size reclaimable; do
        print_color "$type : $size ($count items, $reclaimable reclaimable)" $NC
    done <<< "$(get_docker_disk_usage_parsed)"
    
    # Container log sizes
    print_color $CYAN "=== Container Log Sizes ==="
    local large_logs=()
    while IFS='|' read -r id name status size_mb last_write; do
        local size_mb_int=$(echo "$size_mb" | cut -d. -f1)
        if [ "$size_mb_int" -gt "$LOG_SIZE_THRESHOLD_MB" ]; then
            large_logs+=("$name : ${size_mb}MB")
        fi
    done <<< "$(get_container_log_sizes)"
    
    if [ ${#large_logs[@]} -gt 0 ]; then
        print_color "Large log files (>${LOG_SIZE_THRESHOLD_MB}MB):" $RED
        for log in "${large_logs[@]}"; do
            print_color "  $log" $RED
        done
    else
        print_color "No large log files found" $GREEN
    fi
    
    # Cleanup effectiveness
    print_color $CYAN "=== Cleanup Effectiveness ==="
    local effectiveness=$(get_cleanup_effectiveness "$LOG_FILE")
    if [ -n "$effectiveness" ]; then
        echo "$effectiveness"
    else
        print_color "No cleanup data available" $YELLOW
    fi
}

# Function to start monitoring check
start_monitoring_check() {
    print_color $BLUE "=== Docker Cleanup Monitoring Check ==="
    write_log "Starting monitoring check" "INFO"
    
    local alerts=()
    
    # Check system disk space
    local disk_alerts=$(test_disk_space_alert "$DISK_THRESHOLD_PERCENT")
    if [ -n "$disk_alerts" ]; then
        while IFS= read -r alert; do
            alerts+=("$alert")
        done <<< "$disk_alerts"
    fi
    
    # Check Docker disk usage
    local docker_alerts=$(test_docker_reclaimable_space)
    if [ -n "$docker_alerts" ]; then
        while IFS= read -r alert; do
            alerts+=("$alert")
        done <<< "$docker_alerts"
    fi
    
    # Check container log sizes
    local log_alerts=$(test_log_size_alert "$LOG_SIZE_THRESHOLD_MB")
    if [ -n "$log_alerts" ]; then
        while IFS= read -r alert; do
            alerts+=("$alert")
        done <<< "$log_alerts"
    fi
    
    # Send alerts
    if [ ${#alerts[@]} -gt 0 ]; then
        for alert in "${alerts[@]}"; do
            send_alert "$alert" "WARN"
        done
    else
        write_log "No alerts triggered - system is healthy" "INFO"
    fi
    
    write_log "Monitoring check completed" "INFO"
    printf '%s\n' "${alerts[@]}"
}

# Main execution
if [ "$CHECK" = true ]; then
    start_monitoring_check
elif [ "$REPORT" = true ]; then
    show_monitoring_report
elif [ "$ALERT" = true ]; then
    alerts=$(start_monitoring_check)
    if [ -n "$alerts" ]; then
        exit 1
    else
        exit 0
    fi
else
    print_color $BLUE "Docker Cleanup Monitor"
    print_color $YELLOW "Usage: $0 [OPTIONS]"
    echo ""
    print_color $YELLOW "Options:"
    echo "  --check                    Run monitoring check"
    echo "  --report                   Show detailed report"
    echo "  --alert                    Check and exit with error code if alerts"
    echo "  --log-file FILE            Log file path (default: cleanup-monitor.log)"
    echo "  --disk-threshold PERCENT   Disk usage threshold (default: 80)"
    echo "  --log-size-threshold MB    Log size threshold (default: 100)"
    echo "  -h, --help                 Show this help message"
    echo ""
    print_color $YELLOW "Examples:"
    echo "  $0 --check                           # Run check and log results"
    echo "  $0 --report                          # Show comprehensive report"
    echo "  $0 --alert --disk-threshold 90       # Alert if disk > 90% full"
fi
