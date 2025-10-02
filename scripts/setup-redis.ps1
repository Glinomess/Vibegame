# Redis Setup and Test Script

param(
    [switch]$TestOnly,
    [switch]$Docker,
    [switch]$Local,
    [switch]$Help
)

if ($Help) {
    Write-Host "Redis Setup Script" -ForegroundColor Green
    Write-Host "==================" -ForegroundColor Green
    Write-Host ""
    Write-Host "Usage: .\scripts\setup-redis.ps1 [options]"
    Write-Host ""
    Write-Host "Options:"
    Write-Host "  -TestOnly    Only test existing Redis connection"
    Write-Host "  -Docker      Start Redis using Docker Compose"
    Write-Host "  -Local       Install Redis locally (Windows)"
    Write-Host "  -Help        Show this help message"
    Write-Host ""
    Write-Host "Examples:"
    Write-Host "  .\scripts\setup-redis.ps1 -Docker          # Start Redis with Docker"
    Write-Host "  .\scripts\setup-redis.ps1 -TestOnly        # Test existing connection"
    Write-Host "  .\scripts\setup-redis.ps1 -Local           # Install Redis locally"
    exit 0
}

Write-Host "Redis Setup Script" -ForegroundColor Green
Write-Host "===================" -ForegroundColor Green
Write-Host ""

# Check if .env file exists
if (-not (Test-Path ".env")) {
    Write-Host "WARNING: .env file not found. Creating from env.example..." -ForegroundColor Yellow
    Copy-Item "env.example" ".env"
    Write-Host "SUCCESS: .env file created. Please review and update the Redis configuration." -ForegroundColor Green
}

# Function to test Redis connection
function Test-RedisConnection {
    Write-Host "Testing Redis connection..." -ForegroundColor Cyan
    
    try {
        # Check if Node.js is available
        $nodeVersion = node --version 2>$null
        if (-not $nodeVersion) {
            Write-Host "ERROR: Node.js not found. Please install Node.js first." -ForegroundColor Red
            return $false
        }
        
        # Run the test script
        node test-redis-connection.js
        
        if ($LASTEXITCODE -eq 0) {
            Write-Host "SUCCESS: Redis connection test successful!" -ForegroundColor Green
            return $true
        } else {
            Write-Host "ERROR: Redis connection test failed!" -ForegroundColor Red
            return $false
        }
    } catch {
        Write-Host "ERROR: Error running Redis test: $($_.Exception.Message)" -ForegroundColor Red
        return $false
    }
}

# Function to start Redis with Docker
function Start-RedisDocker {
    Write-Host "Starting Redis with Docker Compose..." -ForegroundColor Cyan
    
    try {
        # Check if Docker is running
        docker version 2>$null | Out-Null
        if ($LASTEXITCODE -ne 0) {
            Write-Host "ERROR: Docker is not running. Please start Docker Desktop." -ForegroundColor Red
            return $false
        }
        
        # Check if docker-compose.yml exists
        if (-not (Test-Path "docker-compose.yml")) {
            Write-Host "ERROR: docker-compose.yml not found." -ForegroundColor Red
            return $false
        }
        
        # Start Redis service
        Write-Host "Starting Redis container..." -ForegroundColor Cyan
        docker-compose up -d redis
        
        if ($LASTEXITCODE -eq 0) {
            Write-Host "SUCCESS: Redis container started successfully!" -ForegroundColor Green
            
            # Wait a moment for Redis to be ready
            Write-Host "Waiting for Redis to be ready..." -ForegroundColor Yellow
            Start-Sleep -Seconds 5
            
            return $true
        } else {
            Write-Host "ERROR: Failed to start Redis container." -ForegroundColor Red
            return $false
        }
    } catch {
        Write-Host "ERROR: Error starting Redis with Docker: $($_.Exception.Message)" -ForegroundColor Red
        return $false
    }
}

# Function to install Redis locally (Windows)
function Install-RedisLocal {
    Write-Host "Installing Redis locally (Windows)..." -ForegroundColor Cyan
    
    try {
        # Check if Chocolatey is installed
        $chocoVersion = choco --version 2>$null
        if (-not $chocoVersion) {
            Write-Host "ERROR: Chocolatey not found. Please install Chocolatey first:" -ForegroundColor Red
            Write-Host "   https://chocolatey.org/install" -ForegroundColor Yellow
            return $false
        }
        
        # Install Redis
        Write-Host "Installing Redis..." -ForegroundColor Cyan
        choco install redis-64 -y
        
        if ($LASTEXITCODE -eq 0) {
            Write-Host "SUCCESS: Redis installed successfully!" -ForegroundColor Green
            Write-Host "Starting Redis service..." -ForegroundColor Cyan
            
            # Start Redis service
            Start-Service redis
            
            if ($LASTEXITCODE -eq 0) {
                Write-Host "SUCCESS: Redis service started!" -ForegroundColor Green
                return $true
            } else {
                Write-Host "ERROR: Failed to start Redis service." -ForegroundColor Red
                return $false
            }
        } else {
            Write-Host "ERROR: Failed to install Redis." -ForegroundColor Red
            return $false
        }
    } catch {
        Write-Host "ERROR: Error installing Redis locally: $($_.Exception.Message)" -ForegroundColor Red
        return $false
    }
}

# Main execution
if ($TestOnly) {
    Write-Host "Running Redis connection test only..." -ForegroundColor Cyan
    Test-RedisConnection
} elseif ($Docker) {
    Write-Host "Setting up Redis with Docker..." -ForegroundColor Cyan
    
    if (Start-RedisDocker) {
        Write-Host "Waiting for Redis to be ready..." -ForegroundColor Yellow
        Start-Sleep -Seconds 3
        
        if (Test-RedisConnection) {
            Write-Host ""
            Write-Host "SUCCESS: Redis setup completed successfully!" -ForegroundColor Green
            Write-Host "You can now use Redis in your application." -ForegroundColor Green
            Write-Host ""
            Write-Host "Useful commands:" -ForegroundColor Cyan
            Write-Host "  docker-compose logs redis          # View Redis logs"
            Write-Host "  docker-compose stop redis          # Stop Redis"
            Write-Host "  docker-compose restart redis       # Restart Redis"
        } else {
            Write-Host "ERROR: Redis setup failed during testing." -ForegroundColor Red
        }
    } else {
        Write-Host "ERROR: Redis setup failed during Docker startup." -ForegroundColor Red
    }
} elseif ($Local) {
    Write-Host "Setting up Redis locally..." -ForegroundColor Cyan
    
    if (Install-RedisLocal) {
        Write-Host "Waiting for Redis to be ready..." -ForegroundColor Yellow
        Start-Sleep -Seconds 3
        
        if (Test-RedisConnection) {
            Write-Host ""
            Write-Host "SUCCESS: Redis setup completed successfully!" -ForegroundColor Green
            Write-Host "You can now use Redis in your application." -ForegroundColor Green
        } else {
            Write-Host "ERROR: Redis setup failed during testing." -ForegroundColor Red
        }
    } else {
        Write-Host "ERROR: Redis setup failed during installation." -ForegroundColor Red
    }
} else {
    Write-Host "ERROR: No option specified. Use -Help to see available options." -ForegroundColor Red
    Write-Host ""
    Write-Host "Quick start:" -ForegroundColor Cyan
    Write-Host "  .\scripts\setup-redis.ps1 -Docker    # Start with Docker (recommended)"
    Write-Host "  .\scripts\setup-redis.ps1 -TestOnly  # Test existing connection"
    Write-Host "  .\scripts\setup-redis.ps1 -Help      # Show help"
}


