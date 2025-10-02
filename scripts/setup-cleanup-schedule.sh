#!/bin/bash
# Setup Automated Docker Cleanup Scheduling for Linux/macOS
# Creates cron jobs for regular Docker cleanup

set -e

# Default values
REMOVE=false
LIST=false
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
        --remove)
            REMOVE=true
            shift
            ;;
        --list)
            LIST=true
            shift
            ;;
        --force)
            FORCE=true
            shift
            ;;
        -h|--help)
            echo "Docker Cleanup Scheduler Setup"
            echo "Usage: $0 [OPTIONS]"
            echo ""
            echo "Options:"
            echo "  --remove    Remove all cleanup cron jobs"
            echo "  --list      List current cleanup cron jobs"
            echo "  --force     Skip confirmation prompts"
            echo "  -h, --help  Show this help message"
            echo ""
            echo "This script creates cron jobs for automatic Docker cleanup:"
            echo "  - Daily log cleanup at 2:00 AM"
            echo "  - Weekly full cleanup on Sundays at 3:00 AM"
            echo "  - Hourly log size monitoring"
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

# Function to get script directory
get_script_dir() {
    local script_path="${BASH_SOURCE[0]}"
    local script_dir
    while [ -L "$script_path" ]; do
        script_dir="$(cd -P "$(dirname "$script_path")" >/dev/null 2>&1 && pwd)"
        script_path="$(readlink "$script_path")"
        [[ $script_path != /* ]] && script_path="$script_dir/$script_path"
    done
    script_dir="$(cd -P "$(dirname "$script_path")" >/dev/null 2>&1 && pwd)"
    echo "$script_dir"
}

# Function to check if cron is available
check_cron() {
    if ! command -v crontab &> /dev/null; then
        print_color $RED "crontab command not found. Please install cron."
        exit 1
    fi
}

# Function to create cron job entry
create_cron_entry() {
    local script_path=$1
    local schedule=$2
    local args=$3
    local description=$4
    
    echo "$schedule $script_path $args # $description"
}

# Function to install cleanup cron jobs
install_cleanup_cron() {
    print_color $BLUE "=== Installing Docker Cleanup Cron Jobs ==="
    
    local script_dir=$(get_script_dir)
    local docker_cleanup_script="$script_dir/docker-cleanup.sh"
    local log_cleanup_script="$script_dir/log-cleanup.sh"
    
    # Check if scripts exist
    if [ ! -f "$docker_cleanup_script" ]; then
        print_color $RED "Docker cleanup script not found: $docker_cleanup_script"
        return 1
    fi
    
    if [ ! -f "$log_cleanup_script" ]; then
        print_color $RED "Log cleanup script not found: $log_cleanup_script"
        return 1
    fi
    
    # Make scripts executable
    chmod +x "$docker_cleanup_script"
    chmod +x "$log_cleanup_script"
    
    # Create temporary cron file
    local temp_cron=$(mktemp)
    crontab -l 2>/dev/null > "$temp_cron" || touch "$temp_cron"
    
    # Remove existing Docker cleanup entries
    grep -v "# Docker cleanup" "$temp_cron" > "${temp_cron}.new" || true
    mv "${temp_cron}.new" "$temp_cron"
    
    # Add new cron jobs
    {
        echo ""
        echo "# Docker cleanup jobs - Generated $(date)"
        create_cron_entry "$log_cleanup_script" "0 2 * * *" "--all-containers" "Daily Docker log cleanup"
        create_cron_entry "$docker_cleanup_script" "0 3 * * 0" "--all" "Weekly full Docker cleanup"
        create_cron_entry "$log_cleanup_script" "0 */6 * * *" "--size-threshold 50" "Every 6 hours - clean logs > 50MB"
        create_cron_entry "$docker_cleanup_script" "0 1 * * *" "--dry-run" "Daily dry run check"
    } >> "$temp_cron"
    
    # Install new cron jobs
    if crontab "$temp_cron"; then
        print_color $GREEN "✓ Docker cleanup cron jobs installed successfully!"
        print_color $GREEN "Cron jobs will run automatically according to their schedules."
    else
        print_color $RED "✗ Failed to install cron jobs"
        rm -f "$temp_cron"
        return 1
    fi
    
    rm -f "$temp_cron"
    return 0
}

# Function to remove cleanup cron jobs
remove_cleanup_cron() {
    print_color $BLUE "=== Removing Docker Cleanup Cron Jobs ==="
    
    # Create temporary cron file without Docker cleanup entries
    local temp_cron=$(mktemp)
    crontab -l 2>/dev/null | grep -v "# Docker cleanup" | grep -v "docker-cleanup.sh" | grep -v "log-cleanup.sh" > "$temp_cron" || touch "$temp_cron"
    
    # Install cleaned cron jobs
    if crontab "$temp_cron"; then
        print_color $GREEN "✓ Docker cleanup cron jobs removed successfully!"
    else
        print_color $RED "✗ Failed to remove cron jobs"
        rm -f "$temp_cron"
        return 1
    fi
    
    rm -f "$temp_cron"
    return 0
}

# Function to list cleanup cron jobs
list_cleanup_cron() {
    print_color $BLUE "=== Docker Cleanup Cron Jobs ==="
    
    local cron_jobs=$(crontab -l 2>/dev/null | grep -E "(docker-cleanup|log-cleanup)" || true)
    
    if [ -n "$cron_jobs" ]; then
        echo "$cron_jobs" | while IFS= read -r line; do
            if [[ $line == *"# Docker cleanup"* ]]; then
                print_color $CYAN "$line"
            elif [[ $line == *"docker-cleanup.sh"* ]] || [[ $line == *"log-cleanup.sh"* ]]; then
                print_color $GREEN "$line"
            fi
        done
    else
        print_color $YELLOW "No Docker cleanup cron jobs found"
    fi
    
    print_color $BLUE "`n=== Current Cron Jobs ==="
    crontab -l 2>/dev/null || print_color $YELLOW "No cron jobs found"
}

# Function to test cron jobs
test_cron_jobs() {
    print_color $BLUE "=== Testing Docker Cleanup Scripts ==="
    
    local script_dir=$(get_script_dir)
    local docker_cleanup_script="$script_dir/docker-cleanup.sh"
    local log_cleanup_script="$script_dir/log-cleanup.sh"
    
    print_color $YELLOW "Testing Docker cleanup script (dry run)..."
    if "$docker_cleanup_script" --dry-run; then
        print_color $GREEN "✓ Docker cleanup script works"
    else
        print_color $RED "✗ Docker cleanup script failed"
    fi
    
    print_color $YELLOW "Testing log cleanup script (dry run)..."
    if "$log_cleanup_script" --dry-run; then
        print_color $GREEN "✓ Log cleanup script works"
    else
        print_color $RED "✗ Log cleanup script failed"
    fi
}

# Main execution
check_cron

if [ "$REMOVE" = true ]; then
    remove_cleanup_cron
elif [ "$LIST" = true ]; then
    list_cleanup_cron
else
    print_color $BLUE "Docker Cleanup Scheduler Setup"
    print_color $YELLOW "This will create cron jobs for automatic Docker cleanup."
    print_color $YELLOW "Scheduled jobs:"
    print_color $YELLOW "  - Daily log cleanup at 2:00 AM"
    print_color $YELLOW "  - Weekly full cleanup on Sundays at 3:00 AM"
    print_color $YELLOW "  - Every 6 hours: clean logs > 50MB"
    print_color $YELLOW "  - Daily dry run check at 1:00 AM"
    echo ""
    
    if [ "$FORCE" != true ]; then
        read -p "Do you want to continue? (y/N): " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            print_color $YELLOW "Setup cancelled."
            exit 0
        fi
    fi
    
    # Test scripts first
    test_cron_jobs
    
    # Install cron jobs
    if install_cleanup_cron; then
        print_color $BLUE "`n=== Usage ==="
        print_color $NC "To view cron jobs: $0 --list"
        print_color $NC "To remove cron jobs: $0 --remove"
        print_color $NC "To run cleanup manually: ./docker-cleanup.sh --all"
        print_color $NC "To run log cleanup: ./log-cleanup.sh --all-containers"
    fi
fi
