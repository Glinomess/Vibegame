#!/bin/bash

# Docker Monitoring and Quick Diagnostics Script
# Provides comprehensive monitoring for Docker containers including stats, logs, OOM detection, and cgroup inspection

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
WHITE='\033[1;37m'
NC='\033[0m' # No Color

# Default values
CONTAINER_NAME=""
SHOW_STATS=false
SHOW_LOGS=false
SHOW_OOM=false
SHOW_MEMORY=false
SHOW_CGROUP=false
SHOW_CTOP=false
SHOW_ALL=false

# Function to print colored output
print_color() {
    local color=$1
    shift
    echo -e "${color}$@${NC}"
}

# Function to print section headers
print_header() {
    echo
    print_color $YELLOW "============================================================"
    print_color $YELLOW " $1"
    print_color $YELLOW "============================================================"
}

# Function to show usage
show_usage() {
    print_color $CYAN "Docker Monitoring and Quick Diagnostics Script"
    print_color $CYAN "Usage: $0 [options]"
    echo
    print_color $WHITE "Options:"
    print_color $WHITE "  -s, --stats              Show container statistics"
    print_color $WHITE "  -l, --logs               Analyze container log sizes"
    print_color $WHITE "  -o, --oom                Check for OOM kills"
    print_color $WHITE "  -m, --memory             Show memory and slab information"
    print_color $WHITE "  -c, --cgroup             Inspect cgroup information (requires --container)"
    print_color $WHITE "  -t, --ctop               Start ctop container monitor"
    print_color $WHITE "  -a, --all                Run all monitoring checks"
    print_color $WHITE "  --container <name>       Specify container name for cgroup inspection"
    print_color $WHITE "  -h, --help               Show this help message"
    echo
    print_color $WHITE "Examples:"
    print_color $WHITE "  $0 --all"
    print_color $WHITE "  $0 --stats --memory"
    print_color $WHITE "  $0 --cgroup --container app"
    print_color $WHITE "  $0 --ctop"
}

# Function to get container stats
get_container_stats() {
    print_header "DOCKER CONTAINER STATS"
    print_color $GREEN "Getting real-time container statistics..."
    
    if command -v docker &> /dev/null; then
        docker stats --no-stream --format "table {{.Container}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.MemPerc}}\t{{.NetIO}}\t{{.BlockIO}}\t{{.PIDs}}"
    else
        print_color $RED "Docker is not installed or not in PATH"
    fi
}

# Function to analyze log sizes
get_log_analysis() {
    print_header "LOG SIZE ANALYSIS"
    print_color $GREEN "Analyzing container log sizes (sorted by size)..."
    
    if [ -d "/var/lib/docker/containers" ]; then
        echo "Container Log Sizes (MB):"
        echo "========================="
        sudo du -h /var/lib/docker/containers/*/*-json.log 2>/dev/null | sort -hr | head -20
    else
        print_color $YELLOW "Docker containers directory not found. This may require elevated permissions."
    fi
}

# Function to check for OOM kills
get_oom_detection() {
    print_header "OUT OF MEMORY (OOM) DETECTION"
    print_color $GREEN "Checking for OOM kills in kernel messages..."
    
    if command -v dmesg &> /dev/null; then
        OOM_MESSAGES=$(dmesg | grep -i "killed process\|out of memory" | tail -50)
        if [ -n "$OOM_MESSAGES" ]; then
            print_color $RED "Found OOM-related messages:"
            echo "$OOM_MESSAGES"
        else
            print_color $GREEN "No recent OOM kills detected."
        fi
    else
        print_color $YELLOW "dmesg command not available"
    fi
}

# Function to get memory and slab information
get_memory_info() {
    print_header "MEMORY AND SLAB INFORMATION"
    print_color $GREEN "Checking system memory and kernel slabs..."
    
    echo
    print_color $CYAN "System Memory:"
    if command -v free &> /dev/null; then
        free -h
    else
        print_color $YELLOW "free command not available"
    fi
    
    echo
    print_color $CYAN "Kernel Slab Information (top consumers):"
    if command -v slabtop &> /dev/null; then
        slabtop -o | head -20
    else
        print_color $YELLOW "slabtop command not available"
    fi
}

# Function to inspect cgroup information
get_cgroup_info() {
    print_header "CGROUP INSPECTION"
    
    if [ -z "$CONTAINER_NAME" ]; then
        print_color $YELLOW "No container name specified. Available containers:"
        docker ps --format "table {{.Names}}\t{{.ID}}\t{{.Status}}"
        print_color $YELLOW "Please specify a container name with --container parameter"
        return
    fi
    
    print_color $GREEN "Inspecting cgroup information for container: $CONTAINER_NAME"
    
    # Get container ID
    CONTAINER_ID=$(docker inspect --format '{{.Id}}' "$CONTAINER_NAME" 2>/dev/null)
    if [ -z "$CONTAINER_ID" ]; then
        print_color $RED "Container '$CONTAINER_NAME' not found or not running."
        return
    fi
    
    print_color $CYAN "Container ID: $CONTAINER_ID"
    
    # Find cgroup path
    CGROUP_PATH="/sys/fs/cgroup"
    MEMORY_PATH="$CGROUP_PATH/memory"
    
    # Try to find the container's cgroup
    CONTAINER_CGROUP=$(find "$MEMORY_PATH" -type d -name "*$CONTAINER_ID*" 2>/dev/null | head -1)
    
    if [ -n "$CONTAINER_CGROUP" ]; then
        print_color $CYAN "Cgroup path: $CONTAINER_CGROUP"
        
        # Check memory limits
        MEMORY_MAX="$CONTAINER_CGROUP/memory.max"
        MEMORY_CURRENT="$CONTAINER_CGROUP/memory.current"
        
        if [ -f "$MEMORY_MAX" ]; then
            MAX_MEM=$(cat "$MEMORY_MAX")
            MAX_MEM_MB=$((MAX_MEM / 1024 / 1024))
            print_color $GREEN "Memory limit: $MAX_MEM bytes (${MAX_MEM_MB} MB)"
        fi
        
        if [ -f "$MEMORY_CURRENT" ]; then
            CURRENT_MEM=$(cat "$MEMORY_CURRENT")
            CURRENT_MEM_MB=$((CURRENT_MEM / 1024 / 1024))
            print_color $GREEN "Current memory usage: $CURRENT_MEM bytes (${CURRENT_MEM_MB} MB)"
        fi
        
        # Show other relevant cgroup files
        print_color $CYAN "Other cgroup information:"
        find "$CONTAINER_CGROUP" -name "memory.*" -type f | while read -r file; do
            if [ -r "$file" ]; then
                content=$(cat "$file" 2>/dev/null)
                if [ -n "$content" ]; then
                    filename=$(basename "$file")
                    print_color $WHITE "$filename: $content"
                fi
            fi
        done
    else
        print_color $YELLOW "Could not find cgroup information for container. This may require elevated permissions."
    fi
}

# Function to start ctop
start_ctop() {
    print_header "CTOP CONTAINER MONITOR"
    print_color $GREEN "Starting ctop for real-time container monitoring..."
    print_color $YELLOW "Press 'q' to quit ctop when done monitoring."
    
    if command -v docker &> /dev/null; then
        docker run --rm -ti --name ctop --net host \
            -v /var/run/docker.sock:/var/run/docker.sock \
            quay.io/vektorlab/ctop:latest
    else
        print_color $RED "Docker is not installed or not in PATH"
    fi
}

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        -s|--stats)
            SHOW_STATS=true
            shift
            ;;
        -l|--logs)
            SHOW_LOGS=true
            shift
            ;;
        -o|--oom)
            SHOW_OOM=true
            shift
            ;;
        -m|--memory)
            SHOW_MEMORY=true
            shift
            ;;
        -c|--cgroup)
            SHOW_CGROUP=true
            shift
            ;;
        -t|--ctop)
            SHOW_CTOP=true
            shift
            ;;
        -a|--all)
            SHOW_ALL=true
            shift
            ;;
        --container)
            CONTAINER_NAME="$2"
            shift 2
            ;;
        -h|--help)
            show_usage
            exit 0
            ;;
        *)
            print_color $RED "Unknown option: $1"
            show_usage
            exit 1
            ;;
    esac
done

# Main execution logic
if [ "$SHOW_ALL" = true ] || [ "$SHOW_STATS" = false ] && [ "$SHOW_LOGS" = false ] && [ "$SHOW_OOM" = false ] && [ "$SHOW_MEMORY" = false ] && [ "$SHOW_CGROUP" = false ] && [ "$SHOW_CTOP" = false ]; then
    # Run all checks if --all is specified or no specific options are provided
    get_container_stats
    get_log_analysis
    get_oom_detection
    get_memory_info
    if [ -n "$CONTAINER_NAME" ]; then
        get_cgroup_info
    fi
    print_color $YELLOW "Note: Use --ctop to start real-time monitoring with ctop"
    print_color $YELLOW "Use --container <name> with --cgroup to inspect specific container cgroups"
else
    # Run only specified checks
    [ "$SHOW_STATS" = true ] && get_container_stats
    [ "$SHOW_LOGS" = true ] && get_log_analysis
    [ "$SHOW_OOM" = true ] && get_oom_detection
    [ "$SHOW_MEMORY" = true ] && get_memory_info
    [ "$SHOW_CGROUP" = true ] && get_cgroup_info
    [ "$SHOW_CTOP" = true ] && start_ctop
fi

print_color $GREEN "Monitoring complete!"
