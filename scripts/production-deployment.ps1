# Production Deployment Script with Full CI/CD Pipeline
# Workflow: build → unit → e2e(docker) → deploy staging → smoke → manual approve → prod

param(
    [string]$Version = "latest",
    [switch]$SkipTests = $false,
    [switch]$SkipE2E = $false,
    [switch]$SkipStaging = $false,
    [switch]$Force = $false,
    [switch]$AutoApprove = $false
)

Write-Host "🚀 Starting Production Deployment Pipeline..." -ForegroundColor Red
Write-Host "📋 Workflow: build → unit → e2e(docker) → deploy staging → smoke → manual approve → prod" -ForegroundColor Cyan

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
if (-not $Force -and -not $AutoApprove) {
    Write-Host "⚠️  WARNING: You are about to deploy to PRODUCTION!" -ForegroundColor Red
    Write-Host "This will affect live users. Are you sure you want to continue?" -ForegroundColor Yellow
    $confirmation = Read-Host "Type 'yes' to continue"
    if ($confirmation -ne "yes") {
        Write-Host "❌ Deployment cancelled" -ForegroundColor Yellow
        exit 0
    }
}

# Create deployment log
$logFile = "deployment-logs/production_$(Get-Date -Format 'yyyyMMdd_HHmmss').log"
New-Item -ItemType Directory -Path "deployment-logs" -Force | Out-Null
$logStream = [System.IO.StreamWriter]::new($logFile)

function Write-Log {
    param([string]$Message, [string]$Color = "White")
    $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    $logMessage = "[$timestamp] $Message"
    Write-Host $logMessage -ForegroundColor $Color
    $logStream.WriteLine($logMessage)
    $logStream.Flush()
}

Write-Log "🚀 Starting Production Deployment Pipeline" "Red"
Write-Log "📋 Version: $Version" "Cyan"
Write-Log "🔧 Skip Tests: $SkipTests" "Cyan"
Write-Log "🔧 Skip E2E: $SkipE2E" "Cyan"
Write-Log "🔧 Skip Staging: $SkipStaging" "Cyan"
Write-Log "🔧 Force: $Force" "Cyan"
Write-Log "🔧 Auto Approve: $AutoApprove" "Cyan"

try {
    # Step 1: Build
    Write-Log "🔨 Step 1: Building application..." "Yellow"
    pnpm build
    if ($LASTEXITCODE -ne 0) {
        throw "Build failed"
    }
    Write-Log "✅ Build completed successfully" "Green"

    # Step 2: Unit Tests
    if (-not $SkipTests) {
        Write-Log "🧪 Step 2: Running unit tests..." "Yellow"
        pnpm test
        if ($LASTEXITCODE -ne 0) {
            throw "Unit tests failed"
        }
        Write-Log "✅ Unit tests passed" "Green"
    } else {
        Write-Log "⏭️  Step 2: Skipping unit tests" "Yellow"
    }

    # Step 3: E2E Tests (Docker)
    if (-not $SkipE2E) {
        Write-Log "🧪 Step 3: Running E2E tests in Docker..." "Yellow"
        pnpm e2e:run:docker
        if ($LASTEXITCODE -ne 0) {
            throw "E2E tests failed"
        }
        Write-Log "✅ E2E tests passed" "Green"
    } else {
        Write-Log "⏭️  Step 3: Skipping E2E tests" "Yellow"
    }

    # Step 4: Deploy to Staging
    if (-not $SkipStaging) {
        Write-Log "🚀 Step 4: Deploying to staging..." "Yellow"
        
        # Stop existing staging environment
        Write-Log "🛑 Stopping existing staging environment..." "Yellow"
        docker-compose -f docker-compose.staging.yml down
        
        # Start staging environment
        Write-Log "🚀 Starting staging environment..." "Yellow"
        docker-compose -f docker-compose.staging.yml up -d
        
        # Wait for services to be ready
        Write-Log "⏳ Waiting for staging services to be ready..." "Yellow"
        Start-Sleep -Seconds 30
        
        # Health check staging
        Write-Log "🏥 Checking staging health..." "Yellow"
        $maxRetries = 10
        $retryCount = 0
        $stagingHealthy = $false
        
        do {
            try {
                $response = Invoke-RestMethod -Uri "http://localhost:3001/api/health" -Method GET -TimeoutSec 10
                if ($response.status -eq "ok") {
                    $stagingHealthy = $true
                    Write-Log "✅ Staging health check passed" "Green"
                    break
                }
            } catch {
                $retryCount++
                if ($retryCount -ge $maxRetries) {
                    throw "Staging health check failed after $maxRetries attempts"
                }
                Write-Log "⏳ Staging health check attempt $retryCount/$maxRetries failed, retrying in 10 seconds..." "Yellow"
                Start-Sleep -Seconds 10
            }
        } while ($retryCount -lt $maxRetries)
        
        # Run smoke tests on staging
        Write-Log "🧪 Running smoke tests on staging..." "Yellow"
        $env:CYPRESS_BASE_URL = "http://localhost:3001"
        npx cypress run --spec "cypress/e2e/smoke.cy.js" --headless
        if ($LASTEXITCODE -ne 0) {
            throw "Staging smoke tests failed"
        }
        Write-Log "✅ Staging smoke tests passed" "Green"
        
        Write-Log "✅ Staging deployment successful" "Green"
        Write-Log "🌐 Staging URL: http://localhost:3001" "Cyan"
    } else {
        Write-Log "⏭️  Step 4: Skipping staging deployment" "Yellow"
    }

    # Step 5: Manual Approval (unless auto-approved)
    if (-not $AutoApprove) {
        Write-Log "⏸️  Step 5: Manual approval required..." "Yellow"
        Write-Log "🌐 Please verify staging environment at: http://localhost:3001" "Cyan"
        Write-Log "📊 Health check: http://localhost:3001/api/health" "Cyan"
        Write-Log "📈 Monitor logs: docker-compose -f docker-compose.staging.yml logs -f app" "Cyan"
        
        $approval = Read-Host "Type 'approve' to proceed to production deployment"
        if ($approval -ne "approve") {
            Write-Log "❌ Production deployment cancelled by user" "Yellow"
            exit 0
        }
        Write-Log "✅ Manual approval received" "Green"
    } else {
        Write-Log "⏭️  Step 5: Auto-approval enabled" "Yellow"
    }

    # Step 6: Production Deployment
    Write-Log "🚀 Step 6: Deploying to production..." "Yellow"
    
    # Create production backup
    Write-Log "💾 Creating production backup..." "Yellow"
    $backupDir = "backups/production_$(Get-Date -Format 'yyyyMMdd_HHmmss')"
    New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
    
    # Backup database if production is running
    $productionRunning = docker-compose ps -q | Measure-Object | Select-Object -ExpandProperty Count
    if ($productionRunning -gt 0) {
        Write-Log "📦 Backing up production database..." "Yellow"
        docker exec erudit-postgres pg_dump -U erudit -d erudit > "$backupDir/database.sql" 2>$null
        if ($LASTEXITCODE -eq 0) {
            Write-Log "✅ Database backup completed" "Green"
        } else {
            Write-Log "⚠️  Database backup failed, continuing with deployment..." "Yellow"
        }
        
        # Backup Redis
        Write-Log "📦 Backing up production Redis..." "Yellow"
        docker exec erudit-redis redis-cli --rdb /tmp/backup.rdb 2>$null
        docker cp "erudit-redis:/tmp/backup.rdb" "$backupDir/redis.rdb" 2>$null
        if ($LASTEXITCODE -eq 0) {
            Write-Log "✅ Redis backup completed" "Green"
        } else {
            Write-Log "⚠️  Redis backup failed, continuing with deployment..." "Yellow"
        }
    }
    
    # Stop existing production environment
    Write-Log "🛑 Stopping existing production environment..." "Yellow"
    docker-compose down
    
    # Start production environment
    Write-Log "🚀 Starting production environment..." "Yellow"
    docker-compose up -d
    
    # Wait for services to be ready
    Write-Log "⏳ Waiting for production services to be ready..." "Yellow"
    Start-Sleep -Seconds 30
    
    # Health check production
    Write-Log "🏥 Checking production health..." "Yellow"
    $maxRetries = 10
    $retryCount = 0
    $productionHealthy = $false
    
    do {
        try {
            $response = Invoke-RestMethod -Uri "http://localhost:3000/api/health" -Method GET -TimeoutSec 10
            if ($response.status -eq "ok") {
                $productionHealthy = $true
                Write-Log "✅ Production health check passed" "Green"
                break
            }
        } catch {
            $retryCount++
            if ($retryCount -ge $maxRetries) {
                throw "Production health check failed after $maxRetries attempts"
            }
            Write-Log "⏳ Production health check attempt $retryCount/$maxRetries failed, retrying in 10 seconds..." "Yellow"
            Start-Sleep -Seconds 10
        }
    } while ($retryCount -lt $maxRetries)
    
    # Run smoke tests on production
    Write-Log "🧪 Running smoke tests on production..." "Yellow"
    $env:CYPRESS_BASE_URL = "http://localhost:3000"
    npx cypress run --spec "cypress/e2e/smoke.cy.js" --headless
    if ($LASTEXITCODE -ne 0) {
        throw "Production smoke tests failed"
    }
    Write-Log "✅ Production smoke tests passed" "Green"
    
    # Step 7: Post-Deployment Monitoring Setup
    Write-Log "📊 Step 7: Setting up post-deployment monitoring..." "Yellow"
    
    # Start enhanced monitoring
    Write-Log "🔍 Starting 48-hour enhanced monitoring..." "Yellow"
    Start-Process -FilePath "powershell" -ArgumentList "-NoLogo", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "scripts/post-release-monitoring.ps1", "-Duration", "48" -WindowStyle Hidden
    
    # Send deployment notification
    Write-Log "📢 Sending deployment notification..." "Yellow"
    # Add your notification logic here (Slack, email, etc.)
    
    Write-Log "✅ Production deployment successful!" "Green"
    Write-Log "🌐 Production URL: http://localhost:3000" "Cyan"
    Write-Log "📊 Health check: http://localhost:3000/api/health" "Cyan"
    Write-Log "💾 Backup available at: $backupDir" "Yellow"
    Write-Log "📈 Monitor logs: docker-compose logs -f app" "Cyan"
    Write-Log "🔍 Enhanced monitoring: 48 hours" "Cyan"
    Write-Log "📋 Rollback command: pnpm rollback:production" "Cyan"
    
    # Create deployment summary
    $summary = @"
Production Deployment Summary
============================
Version: $Version
Deployment Time: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')
Status: SUCCESS
Production URL: http://localhost:3000
Health Check: http://localhost:3000/api/health
Backup Location: $backupDir
Log File: $logFile
Rollback Command: pnpm rollback:production
Monitoring: 48-hour enhanced monitoring active
"@
    
    $summary | Out-File -FilePath "$backupDir/deployment-summary.txt" -Encoding UTF8
    Write-Log "📋 Deployment summary saved to: $backupDir/deployment-summary.txt" "Cyan"

} catch {
    Write-Log "❌ Deployment failed: $($_.Exception.Message)" "Red"
    Write-Log "💾 Backup available at: $backupDir" "Yellow"
    Write-Log "🔄 Run rollback script to restore previous version" "Yellow"
    Write-Log "📋 Rollback command: pnpm rollback:production" "Yellow"
    exit 1
} finally {
    $logStream.Close()
    Write-Log "📋 Full deployment log saved to: $logFile" "Cyan"
}
