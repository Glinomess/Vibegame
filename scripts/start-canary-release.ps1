# Canary Release Quick Start Script
# This script sets up and starts the canary release environment

param(
    [int]$TrafficPercentage = 10,
    [string]$ReleaseName = "Media Rounds v1.0",
    [string]$Version = "1.0.0"
)

Write-Host "🚀 Starting Canary Release Setup..." -ForegroundColor Green

# Check if Docker is running
Write-Host "Checking Docker status..." -ForegroundColor Yellow
try {
    docker version | Out-Null
    Write-Host "✅ Docker is running" -ForegroundColor Green
} catch {
    Write-Host "❌ Docker is not running. Please start Docker and try again." -ForegroundColor Red
    exit 1
}

# Check if required files exist
$requiredFiles = @(
    "docker-compose.canary.yml",
    "nginx.canary.conf",
    "server/src/index-canary.ts"
)

foreach ($file in $requiredFiles) {
    if (-not (Test-Path $file)) {
        Write-Host "❌ Required file not found: $file" -ForegroundColor Red
        exit 1
    }
}

Write-Host "✅ All required files found" -ForegroundColor Green

# Start canary environment
Write-Host "Starting canary environment..." -ForegroundColor Yellow
docker-compose -f docker-compose.canary.yml up -d

if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Failed to start canary environment" -ForegroundColor Red
    exit 1
}

Write-Host "✅ Canary environment started" -ForegroundColor Green

# Wait for services to be ready
Write-Host "Waiting for services to be ready..." -ForegroundColor Yellow
Start-Sleep -Seconds 30

# Check service health
Write-Host "Checking service health..." -ForegroundColor Yellow
try {
    $healthResponse = Invoke-RestMethod -Uri "http://localhost:3002/health" -Method Get
    Write-Host "✅ Canary service is healthy" -ForegroundColor Green
} catch {
    Write-Host "⚠️ Canary service health check failed, but continuing..." -ForegroundColor Yellow
}

# Create canary release
Write-Host "Creating canary release..." -ForegroundColor Yellow
$releaseData = @{
    name = $ReleaseName
    version = $Version
    trafficPercentage = $TrafficPercentage
    features = @("mediaRounds", "canaryUserTesting", "canaryFeedbackCollection")
    userGroups = @("beta_testers")
    rollbackThreshold = @{
        errorRate = 5.0
        responseTimeP95 = 2000
        userSatisfaction = 3.0
    }
    successCriteria = @{
        minTestGroups = 5
        maxCriticalErrors = 0
        minDuration = 30
        minSuccessRate = 95
    }
} | ConvertTo-Json -Depth 3

try {
    $releaseResponse = Invoke-RestMethod -Uri "http://localhost:3002/api/canary-management/releases" -Method Post -Body $releaseData -ContentType "application/json"
    $releaseId = $releaseResponse.releaseId
    Write-Host "✅ Canary release created: $releaseId" -ForegroundColor Green
} catch {
    Write-Host "❌ Failed to create canary release: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}

# Start the release
Write-Host "Starting canary release..." -ForegroundColor Yellow
try {
    Invoke-RestMethod -Uri "http://localhost:3002/api/canary-management/releases/$releaseId/start" -Method Post
    Write-Host "✅ Canary release started" -ForegroundColor Green
} catch {
    Write-Host "❌ Failed to start canary release: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}

# Display monitoring information
Write-Host "`n📊 Canary Release Monitoring" -ForegroundColor Cyan
Write-Host "================================" -ForegroundColor Cyan
Write-Host "Release ID: $releaseId" -ForegroundColor White
Write-Host "Traffic Percentage: $TrafficPercentage%" -ForegroundColor White
Write-Host "Canary URL: http://localhost:3002" -ForegroundColor White
Write-Host "Health Check: http://localhost:3002/health" -ForegroundColor White
Write-Host "Dashboard: http://localhost:3002/api/canary-management/dashboard" -ForegroundColor White
Write-Host "Metrics: http://localhost:3002/api/canary/metrics" -ForegroundColor White

Write-Host "`n🔧 Management Commands" -ForegroundColor Cyan
Write-Host "================================" -ForegroundColor Cyan
Write-Host "Check Health: curl http://localhost:3002/api/canary-management/health" -ForegroundColor White
Write-Host "View Metrics: curl http://localhost:3002/api/canary/metrics" -ForegroundColor White
Write-Host "Pause Release: curl -X POST http://localhost:3002/api/canary-management/releases/$releaseId/pause" -ForegroundColor White
Write-Host "Resume Release: curl -X POST http://localhost:3002/api/canary-management/releases/$releaseId/resume" -ForegroundColor White
Write-Host "Complete Release: curl -X POST http://localhost:3002/api/canary-management/releases/$releaseId/complete -d '{\"decision\":\"promote\"}'" -ForegroundColor White

Write-Host "`n📝 Next Steps" -ForegroundColor Cyan
Write-Host "================================" -ForegroundColor Cyan
Write-Host "1. Monitor the canary release using the dashboard" -ForegroundColor White
Write-Host "2. Create test groups for user testing" -ForegroundColor White
Write-Host "3. Collect feedback from users" -ForegroundColor White
Write-Host "4. Review metrics and make decisions" -ForegroundColor White
Write-Host "5. Promote or rollback based on results" -ForegroundColor White

Write-Host "`n✅ Canary release setup complete!" -ForegroundColor Green
Write-Host "The canary release is now active and monitoring traffic." -ForegroundColor Green
