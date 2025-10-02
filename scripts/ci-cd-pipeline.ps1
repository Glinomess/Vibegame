# CI/CD Pipeline Script
param(
    [string]$Environment = "staging",
    [switch]$SkipTests = $false,
    [switch]$SkipE2E = $false,
    [switch]$SkipSmoke = $false,
    [switch]$Force = $false
)

Write-Host "🚀 Starting CI/CD pipeline for $Environment environment..." -ForegroundColor Green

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

# Determine compose file based on environment
$composeFile = if ($Environment -eq "production") { "docker-compose.yml" } else { "docker-compose.staging.yml" }
$port = if ($Environment -eq "production") { "3000" } else { "3001" }

Write-Host "🔧 Environment: $Environment" -ForegroundColor Cyan
Write-Host "📁 Compose file: $composeFile" -ForegroundColor Cyan
Write-Host "🌐 Port: $port" -ForegroundColor Cyan

# Step 1: Build
Write-Host "🔨 Step 1: Building application..." -ForegroundColor Yellow
pnpm build
if ($LASTEXITCODE -ne 0) {
    Write-Error "❌ Build failed"
    exit 1
}
Write-Host "✅ Build completed successfully" -ForegroundColor Green

# Step 2: Unit Tests
if (-not $SkipTests) {
    Write-Host "🧪 Step 2: Running unit tests..." -ForegroundColor Yellow
    pnpm test
    if ($LASTEXITCODE -ne 0) {
        Write-Error "❌ Unit tests failed"
        exit 1
    }
    Write-Host "✅ Unit tests passed" -ForegroundColor Green
} else {
    Write-Host "⏭️  Step 2: Skipping unit tests" -ForegroundColor Yellow
}

# Step 3: E2E Tests
if (-not $SkipE2E) {
    Write-Host "🧪 Step 3: Running E2E tests..." -ForegroundColor Yellow
    pnpm e2e:run:docker
    if ($LASTEXITCODE -ne 0) {
        Write-Error "❌ E2E tests failed"
        exit 1
    }
    Write-Host "✅ E2E tests passed" -ForegroundColor Green
} else {
    Write-Host "⏭️  Step 3: Skipping E2E tests" -ForegroundColor Yellow
}

# Step 4: Deploy
Write-Host "🚀 Step 4: Deploying to $Environment..." -ForegroundColor Yellow

# Stop existing environment
Write-Host "🛑 Stopping existing $Environment environment..." -ForegroundColor Yellow
docker-compose -f $composeFile down

# Start environment
Write-Host "🚀 Starting $Environment environment..." -ForegroundColor Yellow
docker-compose -f $composeFile up -d

# Wait for services to be ready
Write-Host "⏳ Waiting for services to be ready..." -ForegroundColor Yellow
Start-Sleep -Seconds 30

# Step 5: Health Check
Write-Host "🏥 Step 5: Running health check..." -ForegroundColor Yellow
& ".\scripts\health-check.ps1" -Environment $Environment -BaseUrl "http://localhost:$port"

# Step 6: Smoke Tests
if (-not $SkipSmoke) {
    Write-Host "🧪 Step 6: Running smoke tests..." -ForegroundColor Yellow
    & ".\scripts\smoke-tests.ps1" -Environment $Environment -BaseUrl "http://localhost:$port"
    Write-Host "✅ Smoke tests passed" -ForegroundColor Green
} else {
    Write-Host "⏭️  Step 6: Skipping smoke tests" -ForegroundColor Yellow
}

Write-Host "✅ CI/CD pipeline completed successfully!" -ForegroundColor Green
Write-Host "🌐 $Environment URL: http://localhost:$port" -ForegroundColor Cyan
Write-Host "📊 Health check: http://localhost:$port/api/health" -ForegroundColor Cyan
Write-Host "📈 Monitor logs: docker-compose -f $composeFile logs -f app" -ForegroundColor Cyan
