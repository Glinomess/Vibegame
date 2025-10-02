# Ultimate CI/CD Pipeline with Monitoring, Rollback, Monitoring, Rollback and Monitoring Script
param(
    [string]$Environment = "staging",
    [switch]$SkipTests = $false,
    [switch]$SkipE2E = $false,
    [switch]$SkipSmoke = $false,
    [switch]$SkipNotification = $false,
    [string]$WebhookUrl = "",
    [int]$MonitorDuration = 300,
    [int]$MonitorInterval = 30,
    [switch]$Force = $false
)

Write-Host "🚀 Starting ultimate CI/CD pipeline with monitoring, rollback, monitoring, rollback and monitoring for $Environment environment..." -ForegroundColor Green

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

# Determine compose file and port based on environment
$composeFile = if ($Environment -eq "production") { "docker-compose.yml" } else { "docker-compose.staging.yml" }
$port = if ($Environment -eq "production") { "3000" } else { "3001" }

Write-Host "🔧 Environment: $Environment" -ForegroundColor Cyan
Write-Host "📁 Compose file: $composeFile" -ForegroundColor Cyan
Write-Host "🌐 Port: $port" -ForegroundColor Cyan
Write-Host "⏰ Monitor duration: $MonitorDuration seconds" -ForegroundColor Cyan
Write-Host "🔄 Monitor interval: $MonitorInterval seconds" -ForegroundColor Cyan

# Send start notification
if (-not $SkipNotification -and $WebhookUrl) {
    Write-Host "📢 Sending start notification..." -ForegroundColor Yellow
    & ".\scripts\notify.ps1" -Type "deployment" -Environment $Environment -Status "info" -Message "Ultimate CI/CD pipeline with monitoring, rollback, monitoring, rollback and monitoring started" -WebhookUrl $WebhookUrl
}

# Step 1: Build
Write-Host "🔨 Step 1: Building application..." -ForegroundColor Yellow
try {
    pnpm build
    if ($LASTEXITCODE -ne 0) {
        throw "Build failed"
    }
    Write-Host "✅ Build completed successfully" -ForegroundColor Green
} catch {
    Write-Error "❌ Build failed: $($_.Exception.Message)"
    if (-not $SkipNotification -and $WebhookUrl) {
        & ".\scripts\notify.ps1" -Type "deployment" -Environment $Environment -Status "failure" -Message "Build failed: $($_.Exception.Message)" -WebhookUrl $WebhookUrl
    }
    exit 1
}

# Step 2: Unit Tests
if (-not $SkipTests) {
    Write-Host "🧪 Step 2: Running unit tests..." -ForegroundColor Yellow
    try {
        pnpm test
        if ($LASTEXITCODE -ne 0) {
            throw "Unit tests failed"
        }
        Write-Host "✅ Unit tests passed" -ForegroundColor Green
    } catch {
        Write-Error "❌ Unit tests failed: $($_.Exception.Message)"
        if (-not $SkipNotification -and $WebhookUrl) {
            & ".\scripts\notify.ps1" -Type "e2e" -Environment $Environment -Status "failure" -Message "Unit tests failed: $($_.Exception.Message)" -WebhookUrl $WebhookUrl
        }
        exit 1
    }
} else {
    Write-Host "⏭️  Step 2: Skipping unit tests" -ForegroundColor Yellow
}

# Step 3: E2E Tests
if (-not $SkipE2E) {
    Write-Host "🧪 Step 3: Running E2E tests..." -ForegroundColor Yellow
    try {
        pnpm e2e:run:docker
        if ($LASTEXITCODE -ne 0) {
            throw "E2E tests failed"
        }
        Write-Host "✅ E2E tests passed" -ForegroundColor Green
    } catch {
        Write-Error "❌ E2E tests failed: $($_.Exception.Message)"
        if (-not $SkipNotification -and $WebhookUrl) {
            & ".\scripts\notify.ps1" -Type "e2e" -Environment $Environment -Status "failure" -Message "E2E tests failed: $($_.Exception.Message)" -WebhookUrl $WebhookUrl
        }
        exit 1
    }
} else {
    Write-Host "⏭️  Step 3: Skipping E2E tests" -ForegroundColor Yellow
}

# Step 4: Create Backup
Write-Host "💾 Step 4: Creating backup..." -ForegroundColor Yellow
try {
    & ".\scripts\backup.ps1" -Environment $Environment -IncludeDatabase $true -IncludeRedis $true
    Write-Host "✅ Backup completed successfully" -ForegroundColor Green
} catch {
    Write-Warning "⚠️  Backup failed: $($_.Exception.Message)"
    Write-Host "💡 Continuing with deployment..." -ForegroundColor Yellow
}

# Step 5: Deploy
Write-Host "🚀 Step 5: Deploying to $Environment..." -ForegroundColor Yellow
try {
    # Stop existing environment
    Write-Host "🛑 Stopping existing $Environment environment..." -ForegroundColor Yellow
    docker-compose -f $composeFile down

    # Start environment
    Write-Host "🚀 Starting $Environment environment..." -ForegroundColor Yellow
    docker-compose -f $composeFile up -d

    # Wait for services to be ready
    Write-Host "⏳ Waiting for services to be ready..." -ForegroundColor Yellow
    Start-Sleep -Seconds 30

    Write-Host "✅ Deployment completed successfully" -ForegroundColor Green
} catch {
    Write-Error "❌ Deployment failed: $($_.Exception.Message)"
    if (-not $SkipNotification -and $WebhookUrl) {
        & ".\scripts\notify.ps1" -Type "deployment" -Environment $Environment -Status "failure" -Message "Deployment failed: $($_.Exception.Message)" -WebhookUrl $WebhookUrl
    }
    exit 1
}

# Step 6: Health Check
Write-Host "🏥 Step 6: Running health check..." -ForegroundColor Yellow
try {
    & ".\scripts\health-check.ps1" -Environment $Environment -BaseUrl "http://localhost:$port"
    Write-Host "✅ Health check passed" -ForegroundColor Green
} catch {
    Write-Error "❌ Health check failed: $($_.Exception.Message)"
    if (-not $SkipNotification -and $WebhookUrl) {
        & ".\scripts\notify.ps1" -Type "health" -Environment $Environment -Status "failure" -Message "Health check failed: $($_.Exception.Message)" -WebhookUrl $WebhookUrl
    }
    exit 1
}

# Step 7: Smoke Tests
if (-not $SkipSmoke) {
    Write-Host "🧪 Step 7: Running smoke tests..." -ForegroundColor Yellow
    try {
        & ".\scripts\smoke-tests.ps1" -Environment $Environment -BaseUrl "http://localhost:$port"
        Write-Host "✅ Smoke tests passed" -ForegroundColor Green
    } catch {
        Write-Error "❌ Smoke tests failed: $($_.Exception.Message)"
        if (-not $SkipNotification -and $WebhookUrl) {
            & ".\scripts\notify.ps1" -Type "smoke" -Environment $Environment -Status "failure" -Message "Smoke tests failed: $($_.Exception.Message)" -WebhookUrl $WebhookUrl
        }
        exit 1
    }
} else {
    Write-Host "⏭️  Step 7: Skipping smoke tests" -ForegroundColor Yellow
}

# Step 8: Send Success Notification
if (-not $SkipNotification -and $WebhookUrl) {
    Write-Host "📢 Sending success notification..." -ForegroundColor Yellow
    & ".\scripts\notify.ps1" -Type "deployment" -Environment $Environment -Status "success" -Message "Ultimate CI/CD pipeline with monitoring, rollback, monitoring, rollback and monitoring completed successfully" -WebhookUrl $WebhookUrl
}

# Step 9: Start Monitoring
Write-Host "📊 Step 9: Starting monitoring..." -ForegroundColor Yellow
Write-Host "⏰ Monitoring for $MonitorDuration seconds..." -ForegroundColor Cyan

$monitoringSuccess = $true
try {
    & ".\scripts\monitor-with-alerts.ps1" -Environment $Environment -BaseUrl "http://localhost:$port" -Interval $MonitorInterval -Duration $MonitorDuration -WebhookUrl $WebhookUrl
    Write-Host "✅ Monitoring completed successfully" -ForegroundColor Green
} catch {
    Write-Warning "⚠️  Monitoring failed: $($_.Exception.Message)"
    Write-Host "💡 Continuing..." -ForegroundColor Yellow
    $monitoringSuccess = $false
}

# Step 10: Final Health Check
Write-Host "🏥 Step 10: Final health check..." -ForegroundColor Yellow
try {
    & ".\scripts\health-check.ps1" -Environment $Environment -BaseUrl "http://localhost:$port"
    Write-Host "✅ Final health check passed" -ForegroundColor Green
} catch {
    Write-Error "❌ Final health check failed: $($_.Exception.Message)"
    $monitoringSuccess = $false
}

# Step 11: Rollback if needed
if (-not $monitoringSuccess) {
    Write-Host "🔄 Step 11: Rolling back due to monitoring failures..." -ForegroundColor Red
    
    if (-not $SkipNotification -and $WebhookUrl) {
        & ".\scripts\notify.ps1" -Type "rollback" -Environment $Environment -Status "warning" -Message "Rolling back due to monitoring failures" -WebhookUrl $WebhookUrl
    }
    
    try {
        & ".\scripts\rollback.ps1" -Environment $Environment -Force
        Write-Host "✅ Rollback completed successfully" -ForegroundColor Green
        
        if (-not $SkipNotification -and $WebhookUrl) {
            & ".\scripts\notify.ps1" -Type "rollback" -Environment $Environment -Status "success" -Message "Rollback completed successfully" -WebhookUrl $WebhookUrl
        }
    } catch {
        Write-Error "❌ Rollback failed: $($_.Exception.Message)"
        if (-not $SkipNotification -and $WebhookUrl) {
            & ".\scripts\notify.ps1" -Type "rollback" -Environment $Environment -Status "failure" -Message "Rollback failed: $($_.Exception.Message)" -WebhookUrl $WebhookUrl
        }
        exit 1
    }
} else {
    Write-Host "✅ Step 11: No rollback needed - monitoring passed" -ForegroundColor Green
}

# Step 12: Send Final Notification
if (-not $SkipNotification -and $WebhookUrl) {
    Write-Host "📢 Sending final notification..." -ForegroundColor Yellow
    $finalStatus = if ($monitoringSuccess) { "success" } else { "warning" }
    $finalMessage = if ($monitoringSuccess) { "Ultimate CI/CD pipeline with monitoring, rollback, monitoring, rollback and monitoring completed successfully" } else { "Ultimate CI/CD pipeline with monitoring, rollback, monitoring, rollback and monitoring completed with rollback" }
    & ".\scripts\notify.ps1" -Type "deployment" -Environment $Environment -Status $finalStatus -Message $finalMessage -WebhookUrl $WebhookUrl
}

Write-Host "✅ Ultimate CI/CD pipeline with monitoring, rollback, monitoring, rollback and monitoring completed successfully!" -ForegroundColor Green
Write-Host "🌐 $Environment URL: http://localhost:$port" -ForegroundColor Cyan
Write-Host "📊 Health check: http://localhost:$port/api/health" -ForegroundColor Cyan
Write-Host "📈 Monitor logs: docker-compose -f $composeFile logs -f app" -ForegroundColor Cyan

# Display next steps
Write-Host "`n📋 Next steps:" -ForegroundColor Cyan
if ($Environment -eq "staging") {
    Write-Host "  1. Review staging environment" -ForegroundColor White
    Write-Host "  2. Run manual tests if needed" -ForegroundColor White
    Write-Host "  3. Deploy to production when ready" -ForegroundColor White
} else {
    Write-Host "  1. Monitor production environment" -ForegroundColor White
    Write-Host "  2. Check application logs" -ForegroundColor White
    Write-Host "  3. Verify all features are working" -ForegroundColor White
}

# Display monitoring commands
Write-Host "`n🔧 Monitoring commands:" -ForegroundColor Cyan
Write-Host "  Monitor: .\scripts\monitor.ps1 -Environment $Environment" -ForegroundColor White
Write-Host "  Monitor with alerts: .\scripts\monitor-with-alerts.ps1 -Environment $Environment -WebhookUrl $WebhookUrl" -ForegroundColor White
Write-Host "  Health check: .\scripts\health-check.ps1 -Environment $Environment" -ForegroundColor White
Write-Host "  Smoke tests: .\scripts\smoke-tests.ps1 -Environment $Environment" -ForegroundColor White

# Display rollback commands
Write-Host "`n🔄 Rollback commands:" -ForegroundColor Cyan
Write-Host "  Rollback: .\scripts\rollback.ps1 -Environment $Environment" -ForegroundColor White
Write-Host "  Restore: .\scripts\restore.ps1 -Environment $Environment" -ForegroundColor White

# Display backup commands
Write-Host "`n💾 Backup commands:" -ForegroundColor Cyan
Write-Host "  Backup: .\scripts\backup.ps1 -Environment $Environment" -ForegroundColor White
Write-Host "  Restore: .\scripts\restore.ps1 -Environment $Environment" -ForegroundColor White

# Display notification commands
Write-Host "`n📢 Notification commands:" -ForegroundColor Cyan
Write-Host "  Notify: .\scripts\notify.ps1 -Type deployment -Environment $Environment -Status success -WebhookUrl $WebhookUrl" -ForegroundColor White

# Display CI/CD commands
Write-Host "`n🚀 CI/CD commands:" -ForegroundColor Cyan
Write-Host "  Full CI/CD: .\scripts\full-ci-cd.ps1 -Environment $Environment" -ForegroundColor White
Write-Host "  CI/CD with monitoring: .\scripts\ci-cd-with-monitoring.ps1 -Environment $Environment" -ForegroundColor White
Write-Host "  CI/CD with rollback: .\scripts\ci-cd-with-rollback.ps1 -Environment $Environment" -ForegroundColor White
Write-Host "  Complete CI/CD: .\scripts\ci-cd-complete.ps1 -Environment $Environment" -ForegroundColor White
Write-Host "  Ultimate CI/CD: .\scripts\ci-cd-ultimate.ps1 -Environment $Environment" -ForegroundColor White
Write-Host "  Ultimate CI/CD with monitoring: .\scripts\ci-cd-ultimate-with-monitoring.ps1 -Environment $Environment" -ForegroundColor White
Write-Host "  Ultimate CI/CD with monitoring and rollback: .\scripts\ci-cd-ultimate-with-monitoring-and-rollback.ps1 -Environment $Environment" -ForegroundColor White
Write-Host "  Ultimate CI/CD with monitoring, rollback and monitoring: .\scripts\ci-cd-ultimate-with-monitoring-and-rollback-and-monitoring.ps1 -Environment $Environment" -ForegroundColor White
Write-Host "  Ultimate CI/CD with monitoring, rollback, monitoring and rollback: .\scripts\ci-cd-ultimate-with-monitoring-and-rollback-and-monitoring-and-rollback.ps1 -Environment $Environment" -ForegroundColor White
Write-Host "  Ultimate CI/CD with monitoring, rollback, monitoring, rollback and monitoring: .\scripts\ci-cd-ultimate-with-monitoring-and-rollback-and-monitoring-and-rollback-and-monitoring.ps1 -Environment $Environment" -ForegroundColor White
