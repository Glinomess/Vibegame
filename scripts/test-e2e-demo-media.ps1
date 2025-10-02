# E2E Demo Match & Media Tests Script
# This script runs the specific demo-match and media E2E tests

param(
    [Parameter(Mandatory=$false)]
    [ValidateSet("local", "docker", "ci")]
    [string]$Environment = "local",
    
    [Parameter(Mandatory=$false)]
    [ValidateSet("all", "match", "media")]
    [string]$TestType = "all",
    
    [Parameter(Mandatory=$false)]
    [ValidateSet("chrome", "firefox", "edge")]
    [string]$Browser = "chrome",
    
    [Parameter(Mandatory=$false)]
    [switch]$Headless = $true,
    
    [Parameter(Mandatory=$false)]
    [switch]$Verbose
)

Write-Host "🧪 E2E Demo Match & Media Tests" -ForegroundColor Cyan
Write-Host "Environment: $Environment" -ForegroundColor Yellow
Write-Host "Test Type: $TestType" -ForegroundColor Yellow
Write-Host "Browser: $Browser" -ForegroundColor Yellow
Write-Host "Headless: $Headless" -ForegroundColor Yellow
Write-Host ""

# Set error action preference
$ErrorActionPreference = "Stop"

try {
    # Check if we're in the right directory
    if (-not (Test-Path "package.json")) {
        throw "❌ Not in project root directory. Please run from project root."
    }

    # Install dependencies if needed
    if (-not (Test-Path "node_modules")) {
        Write-Host "📦 Installing dependencies..." -ForegroundColor Yellow
        pnpm install --frozen-lockfile
    }

    # Install server dependencies if needed
    if (-not (Test-Path "server/node_modules")) {
        Write-Host "📦 Installing server dependencies..." -ForegroundColor Yellow
        Set-Location server
        pnpm install --frozen-lockfile
        Set-Location ..
    }

    # Determine test specs based on test type
    $testSpecs = @()
    switch ($TestType) {
        "match" { 
            $testSpecs = @("cypress/e2e/match.spec.ts", "cypress/e2e/demo-match.cy.js")
        }
        "media" { 
            $testSpecs = @("cypress/e2e/media.spec.ts", "cypress/e2e/media-sync.cy.js")
        }
        "all" { 
            $testSpecs = @("cypress/e2e/match.spec.ts", "cypress/e2e/media.spec.ts", "cypress/e2e/demo-match.cy.js", "cypress/e2e/media-sync.cy.js")
        }
    }

    $specString = $testSpecs -join ","

    switch ($Environment) {
        "local" {
            Write-Host "🏠 Running tests locally..." -ForegroundColor Green
            
            # Start backend server
            Write-Host "🚀 Starting backend server..." -ForegroundColor Yellow
            Set-Location server
            Start-Process -FilePath "pnpm" -ArgumentList "start" -WindowStyle Hidden
            $serverProcess = Get-Process -Name "node" | Where-Object { $_.MainWindowTitle -eq "" } | Select-Object -First 1
            Set-Location ..
            
            # Wait for server to be ready
            Write-Host "⏳ Waiting for server to be ready..." -ForegroundColor Yellow
            $maxAttempts = 30
            $attempt = 0
            do {
                try {
                    $response = Invoke-WebRequest -Uri "http://localhost:8787/health" -TimeoutSec 5 -ErrorAction Stop
                    if ($response.StatusCode -eq 200) {
                        Write-Host "✅ Server is ready!" -ForegroundColor Green
                        break
                    }
                } catch {
                    $attempt++
                    if ($attempt -ge $maxAttempts) {
                        throw "❌ Server failed to start after $maxAttempts attempts"
                    }
                    Start-Sleep -Seconds 2
                }
            } while ($attempt -lt $maxAttempts)

            # Build and start frontend
            Write-Host "🏗️ Building frontend..." -ForegroundColor Yellow
            pnpm build
            
            Write-Host "🚀 Starting frontend..." -ForegroundColor Yellow
            Start-Process -FilePath "pnpm" -ArgumentList "preview", "--host", "0.0.0.0", "--port", "5173" -WindowStyle Hidden
            $frontendProcess = Get-Process -Name "node" | Where-Object { $_.Id -ne $serverProcess.Id } | Select-Object -First 1
            
            # Wait for frontend to be ready
            Write-Host "⏳ Waiting for frontend to be ready..." -ForegroundColor Yellow
            $maxAttempts = 30
            $attempt = 0
            do {
                try {
                    $response = Invoke-WebRequest -Uri "http://localhost:5173" -TimeoutSec 5 -ErrorAction Stop
                    if ($response.StatusCode -eq 200) {
                        Write-Host "✅ Frontend is ready!" -ForegroundColor Green
                        break
                    }
                } catch {
                    $attempt++
                    if ($attempt -ge $maxAttempts) {
                        throw "❌ Frontend failed to start after $maxAttempts attempts"
                    }
                    Start-Sleep -Seconds 2
                }
            } while ($attempt -lt $maxAttempts)

            # Run Cypress tests
            Write-Host "🧪 Running Cypress tests..." -ForegroundColor Green
            $cypressArgs = @("cypress", "run", "--spec", $specString, "--browser", $Browser)
            if ($Headless) {
                $cypressArgs += "--headless"
            }
            
            pnpm @cypressArgs
            
            # Cleanup
            Write-Host "🧹 Cleaning up..." -ForegroundColor Yellow
            if ($serverProcess) { Stop-Process -Id $serverProcess.Id -Force -ErrorAction SilentlyContinue }
            if ($frontendProcess) { Stop-Process -Id $frontendProcess.Id -Force -ErrorAction SilentlyContinue }
        }
        
        "docker" {
            Write-Host "🐳 Running tests in Docker..." -ForegroundColor Green
            
            # Build test images
            Write-Host "🏗️ Building test images..." -ForegroundColor Yellow
            docker build -f Dockerfile.test -t erudit-frontend-test .
            docker build -f server/Dockerfile.test -t erudit-backend-test ./server
            
            # Run tests in Docker
            Write-Host "🧪 Running tests in Docker..." -ForegroundColor Green
            Set-Location cypress
            docker-compose -f docker-compose.test.yml run --rm cypress cypress run --spec $specString --browser $Browser --headless
            docker-compose -f docker-compose.test.yml down
            Set-Location ..
        }
        
        "ci" {
            Write-Host "🤖 Running tests in CI environment..." -ForegroundColor Green
            
            # Start services with Docker Compose
            Write-Host "🚀 Starting services..." -ForegroundColor Yellow
            docker-compose -f docker-compose.staging.yml up -d postgres-staging redis-staging
            Start-Sleep -Seconds 30
            
            # Start backend
            Write-Host "🚀 Starting backend server..." -ForegroundColor Yellow
            Set-Location server
            Start-Process -FilePath "pnpm" -ArgumentList "start" -WindowStyle Hidden
            Set-Location ..
            
            # Wait for backend
            Write-Host "⏳ Waiting for backend..." -ForegroundColor Yellow
            $maxAttempts = 30
            $attempt = 0
            do {
                try {
                    $response = Invoke-WebRequest -Uri "http://localhost:8787/health" -TimeoutSec 5 -ErrorAction Stop
                    if ($response.StatusCode -eq 200) {
                        Write-Host "✅ Backend is ready!" -ForegroundColor Green
                        break
                    }
                } catch {
                    $attempt++
                    if ($attempt -ge $maxAttempts) {
                        throw "❌ Backend failed to start after $maxAttempts attempts"
                    }
                    Start-Sleep -Seconds 2
                }
            } while ($attempt -lt $maxAttempts)
            
            # Start frontend
            Write-Host "🏗️ Building and starting frontend..." -ForegroundColor Yellow
            pnpm build
            Start-Process -FilePath "pnpm" -ArgumentList "preview", "--host", "0.0.0.0", "--port", "3001" -WindowStyle Hidden
            
            # Wait for frontend
            Write-Host "⏳ Waiting for frontend..." -ForegroundColor Yellow
            $maxAttempts = 30
            $attempt = 0
            do {
                try {
                    $response = Invoke-WebRequest -Uri "http://localhost:3001" -TimeoutSec 5 -ErrorAction Stop
                    if ($response.StatusCode -eq 200) {
                        Write-Host "✅ Frontend is ready!" -ForegroundColor Green
                        break
                    }
                } catch {
                    $attempt++
                    if ($attempt -ge $maxAttempts) {
                        throw "❌ Frontend failed to start after $maxAttempts attempts"
                    }
                    Start-Sleep -Seconds 2
                }
            } while ($attempt -lt $maxAttempts)
            
            # Run tests
            Write-Host "🧪 Running tests..." -ForegroundColor Green
            $env:CYPRESS_BASE_URL = "http://localhost:3001"
            pnpm cypress run --spec $specString --browser $Browser --headless
            
            # Cleanup
            Write-Host "🧹 Cleaning up..." -ForegroundColor Yellow
            docker-compose -f docker-compose.staging.yml down
        }
    }

    Write-Host ""
    Write-Host "✅ E2E tests completed successfully!" -ForegroundColor Green
    Write-Host "📊 Test results available in cypress/videos and cypress/screenshots" -ForegroundColor Cyan

} catch {
    Write-Host ""
    Write-Host "❌ E2E tests failed!" -ForegroundColor Red
    Write-Host "Error: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host ""
    
    # Cleanup on error
    Write-Host "🧹 Cleaning up after error..." -ForegroundColor Yellow
    try {
        Get-Process -Name "node" | Stop-Process -Force -ErrorAction SilentlyContinue
        docker-compose -f docker-compose.staging.yml down -ErrorAction SilentlyContinue
    } catch {
        # Ignore cleanup errors
    }
    
    exit 1
}
