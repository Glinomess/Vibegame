# Deploy to Staging Script
param(
    [string]$Version = "latest",
    [switch]$SkipTests = $false,
    [switch]$Force = $false,
    [switch]$SkipE2E = $false
)

Write-Host "🚀 Starting staging deployment..." -ForegroundColor Green

# Check if we're in the right directory
if (-not (Test-Path "package.json")) {
    Write-Error "❌ Please run this script from the project root directory"
    exit 1
}

# Check if Docker is running
try {
    docker version | Out-Null
} catch {
    Write-Error "❌ Docker is not running. Please start Docker and try again."
    exit 1
}

# Check if staging environment is already running
$stagingRunning = docker-compose -f docker-compose.staging.yml ps -q | Measure-Object | Select-Object -ExpandProperty Count
if ($stagingRunning -gt 0 -and -not $Force) {
    Write-Warning "⚠️  Staging environment is already running. Use -Force to restart."
    exit 1
}

# Build and test if not skipped
if (-not $SkipTests) {
    Write-Host "🔨 Building application..." -ForegroundColor Yellow
    pnpm build
    if ($LASTEXITCODE -ne 0) {
        Write-Error "❌ Build failed"
        exit 1
    }

    Write-Host "🧪 Running unit tests..." -ForegroundColor Yellow
    pnpm test
    if ($LASTEXITCODE -ne 0) {
        Write-Error "❌ Unit tests failed"
        exit 1
    }

    # Run E2E tests if not skipped
    if (-not $SkipE2E) {
        Write-Host "🧪 Running E2E tests..." -ForegroundColor Yellow
        pnpm e2e:run:docker
        if ($LASTEXITCODE -ne 0) {
            Write-Error "❌ E2E tests failed"
            exit 1
        }
    }
}

# Stop existing staging environment
Write-Host "🛑 Stopping existing staging environment..." -ForegroundColor Yellow
docker-compose -f docker-compose.staging.yml down

# Start staging environment
Write-Host "🚀 Starting staging environment..." -ForegroundColor Yellow
docker-compose -f docker-compose.staging.yml up -d

# Wait for services to be ready
Write-Host "⏳ Waiting for services to be ready..." -ForegroundColor Yellow
Start-Sleep -Seconds 30

# Check health
Write-Host "🏥 Checking health..." -ForegroundColor Yellow
$maxRetries = 10
$retryCount = 0

do {
    try {
        $response = Invoke-RestMethod -Uri "http://localhost:3001/api/health" -Method GET -TimeoutSec 10
        if ($response.status -eq "ok") {
            Write-Host "✅ Health check passed" -ForegroundColor Green
            break
        }
    } catch {
        $retryCount++
        if ($retryCount -ge $maxRetries) {
            Write-Error "❌ Health check failed after $maxRetries attempts"
            exit 1
        }
        Write-Host "⏳ Health check attempt $retryCount/$maxRetries failed, retrying in 10 seconds..." -ForegroundColor Yellow
        Start-Sleep -Seconds 10
    }
} while ($retryCount -lt $maxRetries)

# Run smoke tests
Write-Host "🧪 Running smoke tests..." -ForegroundColor Yellow
$env:CYPRESS_BASE_URL = "http://localhost:3001"
npx cypress run --spec "cypress/e2e/smoke.cy.js" --headless
if ($LASTEXITCODE -ne 0) {
    Write-Error "❌ Smoke tests failed"
    exit 1
}

Write-Host "✅ Staging deployment successful!" -ForegroundColor Green
Write-Host "🌐 Staging URL: http://localhost:3001" -ForegroundColor Cyan
Write-Host "📊 Health check: http://localhost:3001/api/health" -ForegroundColor Cyan
