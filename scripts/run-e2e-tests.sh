#!/bin/bash

# Bash script to run E2E tests
set -e

# Default values
ENVIRONMENT="local"
BROWSER="chrome"
SPEC=""
HEADLESS=false
DOCKER=false
CI=false

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --environment)
            ENVIRONMENT="$2"
            shift 2
            ;;
        --browser)
            BROWSER="$2"
            shift 2
            ;;
        --spec)
            SPEC="$2"
            shift 2
            ;;
        --headless)
            HEADLESS=true
            shift
            ;;
        --docker)
            DOCKER=true
            shift
            ;;
        --ci)
            CI=true
            shift
            ;;
        -h|--help)
            echo "Usage: $0 [OPTIONS]"
            echo "Options:"
            echo "  --environment ENV    Set environment (local, staging, production)"
            echo "  --browser BROWSER    Set browser (chrome, firefox, edge)"
            echo "  --spec SPEC          Run specific test file"
            echo "  --headless           Run in headless mode"
            echo "  --docker             Run tests in Docker"
            echo "  --ci                 Run in CI mode"
            echo "  -h, --help           Show this help message"
            exit 0
            ;;
        *)
            echo "Unknown option $1"
            exit 1
            ;;
    esac
done

echo "Starting E2E tests..."
echo "Environment: $ENVIRONMENT"
echo "Browser: $BROWSER"
echo "Headless: $HEADLESS"
echo "Docker: $DOCKER"

# Set environment variables
export NODE_ENV="test"
export CYPRESS_baseUrl="http://localhost:5173"
export CYPRESS_API_BASE_URL="http://localhost:8787"

if [ "$CI" = true ]; then
    export CYPRESS_record="false"
    export CYPRESS_parallel="false"
fi

# Function to check if port is in use
check_port() {
    local port=$1
    if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null 2>&1; then
        return 0
    else
        return 1
    fi
}

# Function to wait for service
wait_for_service() {
    local url=$1
    local timeout=${2:-30}
    local elapsed=0
    
    while [ $elapsed -lt $timeout ]; do
        if curl -s -f "$url" >/dev/null 2>&1; then
            echo "Service at $url is ready!"
            return 0
        fi
        sleep 1
        elapsed=$((elapsed + 1))
    done
    
    echo "Service at $url failed to start within $timeout seconds"
    return 1
}

# Function to start services
start_services() {
    echo "Starting services..."
    
    # Start backend server
    if ! check_port 8787; then
        echo "Starting backend server..."
        cd server
        pnpm start &
        BACKEND_PID=$!
        cd ..
        
        if ! wait_for_service "http://localhost:8787/health" 30; then
            echo "Backend server failed to start"
            kill $BACKEND_PID 2>/dev/null || true
            exit 1
        fi
    else
        echo "Backend server already running"
    fi
    
    # Start frontend
    if ! check_port 5173; then
        echo "Starting frontend..."
        pnpm build
        pnpm preview --host 0.0.0.0 --port 5173 &
        FRONTEND_PID=$!
        
        if ! wait_for_service "http://localhost:5173" 30; then
            echo "Frontend failed to start"
            kill $FRONTEND_PID 2>/dev/null || true
            exit 1
        fi
    else
        echo "Frontend already running"
    fi
}

# Function to run Docker tests
run_docker_tests() {
    echo "Running tests in Docker..."
    
    # Build images
    echo "Building Docker images..."
    docker build -f Dockerfile.test -t erudit-frontend-test .
    docker build -f server/Dockerfile.test -t erudit-backend-test ./server
    
    # Run tests
    cd cypress
    docker-compose -f docker-compose.test.yml up --build --abort-on-container-exit
    local exit_code=$?
    docker-compose -f docker-compose.test.yml down
    cd ..
    
    return $exit_code
}

# Function to run local tests
run_local_tests() {
    echo "Running local tests..."
    
    # Build Cypress command
    local cypress_cmd="npx cypress run"
    
    if [ "$BROWSER" != "chrome" ]; then
        cypress_cmd="$cypress_cmd --browser $BROWSER"
    fi
    
    if [ "$HEADLESS" = true ]; then
        cypress_cmd="$cypress_cmd --headless"
    fi
    
    if [ -n "$SPEC" ]; then
        cypress_cmd="$cypress_cmd --spec \"$SPEC\""
    fi
    
    if [ "$CI" = true ]; then
        cypress_cmd="$cypress_cmd --record false --parallel false"
    fi
    
    echo "Running: $cypress_cmd"
    eval $cypress_cmd
    return $?
}

# Cleanup function
cleanup() {
    echo "Cleaning up..."
    
    # Kill any processes we started
    if [ -n "$BACKEND_PID" ]; then
        kill $BACKEND_PID 2>/dev/null || true
    fi
    if [ -n "$FRONTEND_PID" ]; then
        kill $FRONTEND_PID 2>/dev/null || true
    fi
    
    # Clean up Docker containers
    if [ "$DOCKER" = true ]; then
        docker-compose -f cypress/docker-compose.test.yml down -v
    fi
}

# Set up trap for cleanup
trap cleanup EXIT

# Main execution
if [ "$DOCKER" = true ]; then
    exit_code=$(run_docker_tests)
else
    start_services
    exit_code=$(run_local_tests)
fi

if [ $exit_code -eq 0 ]; then
    echo "All tests passed!"
else
    echo "Some tests failed!"
fi

exit $exit_code
