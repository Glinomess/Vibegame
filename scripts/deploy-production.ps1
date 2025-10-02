# Deploy to Production Script
param(
    [string]$Version = "latest",
    [switch]$SkipTests = $false,
    [switch]$Force = $false,
    [switch]$SkipE2E = $false
)

Write-Host "🚀 Starting production deployment..." -ForegroundColor Red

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

# Safety check - require confirmation for production
if (-not $Force) {
    Write-Host "⚠️  WARNING: You are about to deploy to PRODUCTION!" -ForegroundColor Red
    Write-Host "This will affect live users. Are you sure you want to continue?" -ForegroundColor Yellow
    $confirmation = Read-Host "Type 'yes' to continue"
    if ($confirmation -ne "yes") {
        Write-Host "❌ Deployment cancelled" -ForegroundColor Yellow
        exit 0
    }
}

# Check if production environment is already running
$productionRunning = docker-compose ps -q | Measure-Object | Select-Object -ExpandProperty Count
if ($productionRunning -gt 0 -and -not $Force) {
    Write-Warning "⚠️  Production environment is already running. Use -Force to restart."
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

# Create backup before deployment
Write-Host "💾 Creating production backup..." -ForegroundColor Yellow
$backupDir = "backups/production_$(Get-Date -Format 'yyyyMMdd_HHmmss')"
New-Item -ItemType Directory -Path $backupDir -Force | Out-Null

# Backup database
Write-Host "📦 Backing up production database..." -ForegroundColor Yellow
docker exec erudit-postgres pg_dump -U erudit -d erudit > "$backupDir/database.sql"
if ($LASTEXITCODE -ne 0) {
    Write-Warning "⚠️  Database backup failed, continuing with deployment..."
}

# Backup Redis
Write-Host "📦 Backing up production Redis..." -ForegroundColor Yellow
docker exec erudit-redis redis-cli --rdb /tmp/backup.rdb
docker cp "erudit-redis:/tmp/backup.rdb" "$backupDir/redis.rdb"
if ($LASTEXITCODE -ne 0) {
    Write-Warning "⚠️  Redis backup failed, continuing with deployment..."
}

# Stop existing production environment
Write-Host "🛑 Stopping existing production environment..." -ForegroundColor Yellow
docker-compose down

# Start production environment
Write-Host "🚀 Starting production environment..." -ForegroundColor Yellow
docker-compose up -d

# Wait for services to be ready
Write-Host "⏳ Waiting for services to be ready..." -ForegroundColor Yellow
Start-Sleep -Seconds 30

# Check health
Write-Host "🏥 Checking health..." -ForegroundColor Yellow
$maxRetries = 10
$retryCount = 0

do {
    try {
        $response = Invoke-RestMethod -Uri "http://localhost:3000/api/health" -Method GET -TimeoutSec 10
        if ($response.status -eq "ok") {
            Write-Host "✅ Health check passed" -ForegroundColor Green
            break
        }
    } catch {
        $retryCount++
        if ($retryCount -ge $maxRetries) {
            Write-Error "❌ Health check failed after $maxRetries attempts"
            Write-Host "💾 Backup available at: $backupDir" -ForegroundColor Yellow
            Write-Host "🔄 Run rollback script to restore previous version" -ForegroundColor Yellow
            exit 1
        }
        Write-Host "⏳ Health check attempt $retryCount/$maxRetries failed, retrying in 10 seconds..." -ForegroundColor Yellow
        Start-Sleep -Seconds 10
    }
} while ($retryCount -lt $maxRetries)

# Run smoke tests
Write-Host "🧪 Running smoke tests..." -ForegroundColor Yellow
$env:CYPRESS_BASE_URL = "http://localhost:3000"
npx cypress run --spec "cypress/e2e/smoke.cy.js" --headless
if ($LASTEXITCODE -ne 0) {
    Write-Error "❌ Smoke tests failed"
    Write-Host "💾 Backup available at: $backupDir" -ForegroundColor Yellow
    Write-Host "🔄 Run rollback script to restore previous version" -ForegroundColor Yellow
    exit 1
}

# Send deployment notification
Write-Host "📢 Sending deployment notification..." -ForegroundColor Yellow
# Add your notification logic here (Slack, email, etc.)

Write-Host "✅ Production deployment successful!" -ForegroundColor Green
Write-Host "🌐 Production URL: http://localhost:3000" -ForegroundColor Cyan
Write-Host "📊 Health check: http://localhost:3000/api/health" -ForegroundColor Cyan
Write-Host "💾 Backup available at: $backupDir" -ForegroundColor Yellow
Write-Host "📈 Monitor logs: docker-compose logs -f app" -ForegroundColor Cyan
