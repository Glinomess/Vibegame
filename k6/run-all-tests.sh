#!/bin/bash

# Bash script для запуска всех k6 нагрузочных тестов
# Использование: ./k6/run-all-tests.sh

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
GRAY='\033[0;37m'
NC='\033[0m' # No Color

# Configuration
BASE_URL="${BASE_URL:-http://localhost:8787}"
WS_URL="${WS_URL:-ws://localhost:8787}"
QUICK_MODE="${QUICK_MODE:-false}"
DETAILED_MODE="${DETAILED_MODE:-false}"

echo -e "${CYAN}========================================"
echo -e "  K6 LOAD TESTING SUITE"
echo -e "========================================${NC}"
echo ""

# Check if k6 is installed
if ! command -v k6 &> /dev/null; then
    echo -e "${RED}✗ k6 is not installed!${NC}"
    echo ""
    echo -e "${YELLOW}Please install k6:${NC}"
    echo -e "${YELLOW}  Linux: wget https://github.com/grafana/k6/releases/download/v0.47.0/k6-v0.47.0-linux-amd64.tar.gz${NC}"
    echo -e "${YELLOW}  macOS: brew install k6${NC}"
    echo -e "${YELLOW}  Or visit: https://k6.io/docs/get-started/installation/${NC}"
    exit 1
fi

K6_VERSION=$(k6 version | head -n 1)
echo -e "${GREEN}✓ k6 is installed: $K6_VERSION${NC}"
echo ""

# Create reports directory
REPORTS_DIR="k6/reports"
mkdir -p "$REPORTS_DIR"
echo -e "${GREEN}✓ Reports directory: $REPORTS_DIR${NC}"

echo ""
echo -e "${YELLOW}Test Configuration:${NC}"
echo -e "${GRAY}  Base URL: $BASE_URL${NC}"
echo -e "${GRAY}  WebSocket URL: $WS_URL${NC}"
echo -e "${GRAY}  Quick mode: $QUICK_MODE${NC}"
echo -e "${GRAY}  Detailed mode: $DETAILED_MODE${NC}"
echo ""

# Function to run a k6 test
run_k6_test() {
    local test_name="$1"
    local test_file="$2"
    local description="$3"
    
    echo -e "${CYAN}========================================"
    echo -e "Running: $test_name"
    echo -e "${GRAY}$description${NC}"
    echo -e "${CYAN}========================================${NC}"
    echo ""
    
    local timestamp=$(date +"%Y%m%d_%H%M%S")
    local report_file="${REPORTS_DIR}/${test_name}_${timestamp}.json"
    
    local k6_args=(
        "run"
        "$test_file"
        "--out" "json=$report_file"
        "-e" "BASE_URL=$BASE_URL"
        "-e" "WS_URL=$WS_URL"
    )
    
    if [ "$QUICK_MODE" = "true" ]; then
        k6_args+=("--iterations" "10" "--vus" "10")
    fi
    
    if [ "$DETAILED_MODE" = "true" ]; then
        k6_args+=("--http-debug")
    fi
    
    echo -e "${GRAY}Command: k6 ${k6_args[*]}${NC}"
    echo ""
    
    local start_time=$(date +%s)
    
    if k6 "${k6_args[@]}"; then
        local exit_code=0
    else
        local exit_code=1
    fi
    
    local end_time=$(date +%s)
    local duration=$((end_time - start_time))
    
    echo ""
    if [ $exit_code -eq 0 ]; then
        echo -e "${GREEN}✓ $test_name PASSED (Duration: ${duration}s)${NC}"
    else
        echo -e "${RED}✗ $test_name FAILED (Duration: ${duration}s)${NC}"
    fi
    echo -e "${GRAY}  Report saved to: $report_file${NC}"
    echo ""
    
    return $exit_code
}

# Start time
overall_start=$(date +%s)

# Track results
declare -A results
passed_count=0
failed_count=0

echo -e "${YELLOW}Starting test suite...${NC}"
echo ""

# Test 1: WebSocket Load Test
if run_k6_test "websocket-load" "k6/websocket-load-test.js" "Testing 10 rooms × 10-20 players with WebSocket connections"; then
    results["WebSocket"]="PASSED"
    ((passed_count++))
else
    results["WebSocket"]="FAILED"
    ((failed_count++))
fi

sleep 5

# Test 2: Round:Tick Stress Test
if run_k6_test "round-tick-stress" "k6/round-tick-stress-test.js" "Testing round:tick stability without lags >200ms"; then
    results["RoundTick"]="PASSED"
    ((passed_count++))
else
    results["RoundTick"]="FAILED"
    ((failed_count++))
fi

sleep 5

# Test 3: HLS Streaming Test
if run_k6_test "hls-streaming" "k6/hls-streaming-test.js" "Testing 5 concurrent rooms with HLS streaming"; then
    results["HLS"]="PASSED"
    ((passed_count++))
else
    results["HLS"]="FAILED"
    ((failed_count++))
fi

# Overall results
overall_end=$(date +%s)
overall_duration=$((overall_end - overall_start))
overall_duration_min=$(echo "scale=2; $overall_duration / 60" | bc)

echo ""
echo -e "${CYAN}========================================"
echo -e "  OVERALL TEST RESULTS"
echo -e "========================================${NC}"
echo ""

for test_name in "${!results[@]}"; do
    status="${results[$test_name]}"
    if [ "$status" = "PASSED" ]; then
        echo -e "${GREEN}✓ $test_name : $status${NC}"
    else
        echo -e "${RED}✗ $test_name : $status${NC}"
    fi
done

total_tests=${#results[@]}

echo ""
echo -e "${YELLOW}Summary:${NC}"
if [ $failed_count -eq 0 ]; then
    echo -e "${GREEN}  Passed: $passed_count / $total_tests${NC}"
    echo -e "${GREEN}  Failed: $failed_count / $total_tests${NC}"
else
    echo -e "${YELLOW}  Passed: $passed_count / $total_tests${NC}"
    echo -e "${RED}  Failed: $failed_count / $total_tests${NC}"
fi
echo -e "${GRAY}  Total Duration: $overall_duration_min minutes${NC}"
echo ""

# Generate summary report
timestamp=$(date +"%Y-%m-%d %H:%M:%S")
summary_file="${REPORTS_DIR}/summary_$(date +%Y%m%d_%H%M%S).json"

cat > "$summary_file" <<EOF
{
  "timestamp": "$timestamp",
  "duration_minutes": $overall_duration_min,
  "tests": {
$(for test_name in "${!results[@]}"; do
    echo "    \"$test_name\": \"${results[$test_name]}\","
done | sed '$ s/,$//')
  },
  "passed": $passed_count,
  "failed": $failed_count,
  "total": $total_tests,
  "config": {
    "base_url": "$BASE_URL",
    "ws_url": "$WS_URL",
    "quick": $QUICK_MODE,
    "detailed": $DETAILED_MODE
  }
}
EOF

echo -e "${GRAY}Summary report saved to: $summary_file${NC}"
echo ""

# Exit with appropriate code
if [ $failed_count -eq 0 ]; then
    echo -e "${GREEN}✓ All tests passed!${NC}"
    exit 0
else
    echo -e "${RED}✗ Some tests failed!${NC}"
    exit 1
fi
