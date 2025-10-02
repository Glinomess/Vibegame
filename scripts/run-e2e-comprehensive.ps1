# Comprehensive E2E Test Runner
param(
    [string]$Environment = "local",
    [string]$Browser = "chrome",
    [string]$Spec = "",
    [switch]$Headless = $false,
    [switch]$Docker = $false,
    [switch]$CI = $false,
    [switch]$All = $false,
    [switch]$Demo = $false,
    [switch]$Media = $false,
    [switch]$Geo = $false,
    [switch]$Final = $false
)

Write-Host "=== Comprehensive E2E Test Runner ===" -ForegroundColor Green
Write-Host "Environment: $Environment" -ForegroundColor Yellow
Write-Host "Browser: $Browser" -ForegroundColor Yellow
Write-Host "Headless: $Headless" -ForegroundColor Yellow
Write-Host "Docker: $Docker" -ForegroundColor Yellow
Write-Host "CI: $CI" -ForegroundColor Yellow

# Set environment variables
$env:NODE_ENV = "test"
$env:CYPRESS_baseUrl = "http://localhost:5173"
$env:CYPRESS_API_BASE_URL = "http://localhost:8787"

if ($CI) {
    $env:CYPRESS_record = "false"
    $env:CYPRESS_parallel = "false"
}

# Function to check if port is in use
function Test-Port {
    param([int]$Port)
    try {
        $connection = New-Object System.Net.Sockets.TcpClient
        $connection.Connect("localhost", $Port)
        $connection.Close()
        return $true
    }
    catch {
        return $false
    }
}

# Function to wait for service
function Wait-ForService {
    param(
        [string]$Url,
        [int]$Timeout = 30
    )
    
    $elapsed = 0
    while ($elapsed -lt $Timeout) {
        try {
            $response = Invoke-WebRequest -Uri $Url -TimeoutSec 5 -ErrorAction SilentlyContinue
            if ($response.StatusCode -eq 200) {
                Write-Host "Service at $Url is ready!" -ForegroundColor Green
                return $true
            }
        }
        catch {
            # Service not ready yet
        }
        
        Start-Sleep -Seconds 1
        $elapsed++
    }
    
    Write-Host "Service at $Url failed to start within $Timeout seconds" -ForegroundColor Red
    return $false
}

# Function to start services
function Start-Services {
    Write-Host "Starting services..." -ForegroundColor Yellow
    
    # Start backend server
    if (-not (Test-Port 8787)) {
        Write-Host "Starting backend server..." -ForegroundColor Yellow
        Start-Process -FilePath "pnpm" -ArgumentList "start" -WorkingDirectory "server" -WindowStyle Hidden
        if (-not (Wait-ForService "http://localhost:8787/health" 30)) {
            Write-Host "Backend server failed to start" -ForegroundColor Red
            exit 1
        }
    } else {
        Write-Host "Backend server already running" -ForegroundColor Green
    }
    
    # Start frontend
    if (-not (Test-Port 5173)) {
        Write-Host "Starting frontend..." -ForegroundColor Yellow
        pnpm build
        Start-Process -FilePath "pnpm" -ArgumentList "preview", "--host", "0.0.0.0", "--port", "5173" -WindowStyle Hidden
        if (-not (Wait-ForService "http://localhost:5173" 30)) {
            Write-Host "Frontend failed to start" -ForegroundColor Red
            exit 1
        }
    } else {
        Write-Host "Frontend already running" -ForegroundColor Green
    }
}

# Function to run Docker tests
function Run-DockerTests {
    Write-Host "Running tests in Docker..." -ForegroundColor Yellow
    
    # Build images
    Write-Host "Building Docker images..." -ForegroundColor Yellow
    docker build -f Dockerfile.test -t erudit-frontend-test .
    docker build -f server/Dockerfile.test -t erudit-backend-test ./server
    
    # Run tests
    Set-Location cypress
    docker-compose -f docker-compose.test.yml up --build --abort-on-container-exit
    $exitCode = $LASTEXITCODE
    docker-compose -f docker-compose.test.yml down
    Set-Location ..
    
    return $exitCode
}

# Function to determine which tests to run
function Get-TestSpecs {
    $specs = @()
    
    if ($All -or $Demo) {
        $specs += "cypress/e2e/demo-match.cy.js"
    }
    
    if ($All -or $Media) {
        $specs += "cypress/e2e/media-sync.cy.js"
    }
    
    if ($All -or $Geo) {
        $specs += "cypress/e2e/geomap-comprehensive.cy.js"
    }
    
    if ($All -or $Final) {
        $specs += "cypress/e2e/final-comprehensive.cy.js"
    }
    
    if ($Spec) {
        $specs = @($Spec)
    }
    
    if ($specs.Count -eq 0) {
        $specs = @(
            "cypress/e2e/demo-match.cy.js",
            "cypress/e2e/media-sync.cy.js",
            "cypress/e2e/geomap-comprehensive.cy.js",
            "cypress/e2e/final-comprehensive.cy.js"
        )
    }
    
    return $specs
}

# Function to run local tests
function Run-LocalTests {
    Write-Host "Running local tests..." -ForegroundColor Yellow
    
    $specs = Get-TestSpecs
    $exitCode = 0
    
    foreach ($spec in $specs) {
        Write-Host "Running test: $spec" -ForegroundColor Cyan
        
        # Build Cypress command
        $cypressCmd = "npx cypress run"
        
        if ($Browser -ne "chrome") {
            $cypressCmd += " --browser $Browser"
        }
        
        if ($Headless) {
            $cypressCmd += " --headless"
        }
        
        $cypressCmd += " --spec `"$spec`""
        
        if ($CI) {
            $cypressCmd += " --record false --parallel false"
        }
        
        Write-Host "Running: $cypressCmd" -ForegroundColor Cyan
        Invoke-Expression $cypressCmd
        
        if ($LASTEXITCODE -ne 0) {
            $exitCode = $LASTEXITCODE
            Write-Host "Test $spec failed with exit code $exitCode" -ForegroundColor Red
        } else {
            Write-Host "Test $spec passed!" -ForegroundColor Green
        }
    }
    
    return $exitCode
}

# Function to run test scenarios
function Run-TestScenarios {
    Write-Host "=== Running Test Scenarios ===" -ForegroundColor Green
    
    $scenarios = @(
        @{ Name = "Demo Match"; Spec = "cypress/e2e/demo-match.cy.js"; Description = "Blitz→Fact→Timeline flow" },
        @{ Name = "Media Sync"; Spec = "cypress/e2e/media-sync.cy.js"; Description = "Melody playback and synchronization" },
        @{ Name = "Geo Map"; Spec = "cypress/e2e/geomap-comprehensive.cy.js"; Description = "Geographic pin placement and scoring" },
        @{ Name = "Final Round"; Spec = "cypress/e2e/final-comprehensive.cy.js"; Description = "Betting system and final scoring" }
    )
    
    $totalTests = $scenarios.Count
    $passedTests = 0
    $failedTests = 0
    
    foreach ($scenario in $scenarios) {
        Write-Host "`n--- Running $($scenario.Name) Scenario ---" -ForegroundColor Yellow
        Write-Host "Description: $($scenario.Description)" -ForegroundColor Gray
        
        # Build Cypress command
        $cypressCmd = "npx cypress run --spec `"$($scenario.Spec)`""
        
        if ($Browser -ne "chrome") {
            $cypressCmd += " --browser $Browser"
        }
        
        if ($Headless) {
            $cypressCmd += " --headless"
        }
        
        if ($CI) {
            $cypressCmd += " --record false --parallel false"
        }
        
        Write-Host "Command: $cypressCmd" -ForegroundColor Cyan
        Invoke-Expression $cypressCmd
        
        if ($LASTEXITCODE -eq 0) {
            $passedTests++
            Write-Host "✅ $($scenario.Name) scenario PASSED" -ForegroundColor Green
        } else {
            $failedTests++
            Write-Host "❌ $($scenario.Name) scenario FAILED" -ForegroundColor Red
        }
    }
    
    Write-Host "`n=== Test Results Summary ===" -ForegroundColor Green
    Write-Host "Total scenarios: $totalTests" -ForegroundColor White
    Write-Host "Passed: $passedTests" -ForegroundColor Green
    Write-Host "Failed: $failedTests" -ForegroundColor Red
    
    if ($failedTests -eq 0) {
        Write-Host "🎉 All test scenarios passed!" -ForegroundColor Green
        return 0
    } else {
        Write-Host "💥 Some test scenarios failed!" -ForegroundColor Red
        return 1
    }
}

# Main execution
try {
    if ($Docker) {
        $exitCode = Run-DockerTests
    } else {
        Start-Services
        
        if ($All -or $Demo -or $Media -or $Geo -or $Final) {
            $exitCode = Run-TestScenarios
        } else {
            $exitCode = Run-LocalTests
        }
    }
    
    if ($exitCode -eq 0) {
        Write-Host "`n🎉 All tests completed successfully!" -ForegroundColor Green
    } else {
        Write-Host "`n💥 Some tests failed!" -ForegroundColor Red
    }
    
    exit $exitCode
}
catch {
    Write-Host "Error running tests: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
finally {
    # Cleanup
    Write-Host "`nCleaning up..." -ForegroundColor Yellow
    
    # Kill any processes we started
    Get-Process -Name "node" -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -eq "" } | Stop-Process -Force -ErrorAction SilentlyContinue
    
    # Clean up Docker containers
    if ($Docker) {
        docker-compose -f cypress/docker-compose.test.yml down -v
    }
}
