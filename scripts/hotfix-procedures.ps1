# Hotfix Procedures Script
# Emergency hotfix deployment with expedited process

param(
    [string]$HotfixBranch = "",
    [string]$Description = "",
    [switch]$Emergency = $false,
    [switch]$SkipStaging = $false,
    [switch]$Force = $false
)

Write-Host "🚨 Hotfix Deployment Procedures" -ForegroundColor Red
Write-Host "⚠️  This is an expedited deployment process for critical fixes" -ForegroundColor Yellow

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

# Create hotfix log
$logFile = "hotfix-logs/hotfix_$(Get-Date -Format 'yyyyMMdd_HHmmss').log"
New-Item -ItemType Directory -Path "hotfix-logs" -Force | Out-Null
$logStream = [System.IO.StreamWriter]::new($logFile)

function Write-Log {
    param([string]$Message, [string]$Color = "White")
    $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    $logMessage = "[$timestamp] $Message"
    Write-Host $logMessage -ForegroundColor $Color
    $logStream.WriteLine($logMessage)
    $logStream.Flush()
}

function Get-HotfixBranch {
    if ($HotfixBranch -eq "") {
        Write-Host "Available branches:" -ForegroundColor Cyan
        git branch -a | ForEach-Object { Write-Host "  $_" -ForegroundColor Gray }
        
        do {
            $HotfixBranch = Read-Host "Enter hotfix branch name"
            if ($HotfixBranch -eq "") {
                Write-Host "❌ Branch name cannot be empty" -ForegroundColor Red
            }
        } while ($HotfixBranch -eq "")
    }
    return $HotfixBranch
}

function Validate-HotfixBranch {
    param([string]$Branch)
    
    Write-Log "🔍 Validating hotfix branch: $Branch" "Yellow"
    
    # Check if branch exists
    $branchExists = git branch -a | Select-String $Branch
    if (-not $branchExists) {
        throw "Branch '$Branch' does not exist"
    }
    
    # Checkout branch
    Write-Log "🔄 Checking out hotfix branch..." "Yellow"
    git checkout $Branch
    if ($LASTEXITCODE -ne 0) {
        throw "Failed to checkout branch '$Branch'"
    }
    
    # Pull latest changes
    Write-Log "📥 Pulling latest changes..." "Yellow"
    git pull origin $Branch
    if ($LASTEXITCODE -ne 0) {
        Write-Log "⚠️  Warning: Failed to pull latest changes" "Yellow"
    }
    
    Write-Log "✅ Hotfix branch validated" "Green"
}

function Run-ExpeditedTests {
    Write-Log "🧪 Running expedited test suite..." "Yellow"
    
    # Build
    Write-Log "🔨 Building application..." "Yellow"
    pnpm build
    if ($LASTEXITCODE -ne 0) {
        throw "Build failed"
    }
    Write-Log "✅ Build completed" "Green"
    
    # Run only critical tests
    Write-Log "🧪 Running critical unit tests..." "Yellow"
    pnpm test -- --grep "critical|hotfix|emergency"
    if ($LASTEXITCODE -ne 0) {
        Write-Log "⚠️  Some critical tests failed, but continuing with hotfix..." "Yellow"
    }
    
    # Run smoke tests
    Write-Log "🧪 Running smoke tests..." "Yellow"
    $env:CYPRESS_BASE_URL = "http://localhost:3000"
    npx cypress run --spec "cypress/e2e/smoke.cy.js" --headless
    if ($LASTEXITCODE -ne 0) {
        throw "Smoke tests failed - hotfix cannot be deployed"
    }
    
    Write-Log "✅ Expedited tests completed" "Green"
}

function Deploy-HotfixToStaging {
    if (-not $SkipStaging) {
        Write-Log "🚀 Deploying hotfix to staging..." "Yellow"
        
        # Stop staging
        docker-compose -f docker-compose.staging.yml down
        
        # Start staging
        docker-compose -f docker-compose.staging.yml up -d
        
        # Wait for readiness
        Start-Sleep -Seconds 20
        
        # Quick health check
        $maxRetries = 5
        $retryCount = 0
        
        do {
            try {
                $response = Invoke-RestMethod -Uri "http://localhost:3001/api/health" -Method GET -TimeoutSec 5
                if ($response.status -eq "ok") {
                    Write-Log "✅ Staging health check passed" "Green"
                    break
                }
            } catch {
                $retryCount++
                if ($retryCount -ge $maxRetries) {
                    throw "Staging health check failed"
                }
                Start-Sleep -Seconds 5
            }
        } while ($retryCount -lt $maxRetries)
        
        # Quick smoke test
        Write-Log "🧪 Running quick smoke test on staging..." "Yellow"
        $env:CYPRESS_BASE_URL = "http://localhost:3001"
        npx cypress run --spec "cypress/e2e/smoke.cy.js" --headless
        if ($LASTEXITCODE -ne 0) {
            throw "Staging smoke test failed"
        }
        
        Write-Log "✅ Hotfix deployed to staging successfully" "Green"
    } else {
        Write-Log "⏭️  Skipping staging deployment" "Yellow"
    }
}

function Deploy-HotfixToProduction {
    Write-Log "🚀 Deploying hotfix to production..." "Yellow"
    
    # Create emergency backup
    Write-Log "💾 Creating emergency backup..." "Yellow"
    $backupDir = "backups/hotfix_$(Get-Date -Format 'yyyyMMdd_HHmmss')"
    New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
    
    # Backup database if production is running
    $productionRunning = docker-compose ps -q | Measure-Object | Select-Object -ExpandProperty Count
    if ($productionRunning -gt 0) {
        Write-Log "📦 Backing up production database..." "Yellow"
        docker exec erudit-postgres pg_dump -U erudit -d erudit > "$backupDir/database.sql" 2>$null
        
        # Backup Redis
        Write-Log "📦 Backing up production Redis..." "Yellow"
        docker exec erudit-redis redis-cli --rdb /tmp/backup.rdb 2>$null
        docker cp "erudit-redis:/tmp/backup.rdb" "$backupDir/redis.rdb" 2>$null
    }
    
    # Stop production
    Write-Log "🛑 Stopping production environment..." "Yellow"
    docker-compose down
    
    # Start production
    Write-Log "🚀 Starting production environment..." "Yellow"
    docker-compose up -d
    
    # Wait for readiness
    Start-Sleep -Seconds 30
    
    # Health check
    Write-Log "🏥 Checking production health..." "Yellow"
    $maxRetries = 10
    $retryCount = 0
    
    do {
        try {
            $response = Invoke-RestMethod -Uri "http://localhost:3000/api/health" -Method GET -TimeoutSec 10
            if ($response.status -eq "ok") {
                Write-Log "✅ Production health check passed" "Green"
                break
            }
        } catch {
            $retryCount++
            if ($retryCount -ge $maxRetries) {
                throw "Production health check failed"
            }
            Start-Sleep -Seconds 10
        }
    } while ($retryCount -lt $maxRetries)
    
    # Final smoke test
    Write-Log "🧪 Running final smoke test..." "Yellow"
    $env:CYPRESS_BASE_URL = "http://localhost:3000"
    npx cypress run --spec "cypress/e2e/smoke.cy.js" --headless
    if ($LASTEXITCODE -ne 0) {
        throw "Production smoke test failed"
    }
    
    Write-Log "✅ Hotfix deployed to production successfully" "Green"
}

function Send-HotfixNotification {
    param([string]$Status, [string]$Description)
    
    $message = @"
HOTFIX DEPLOYMENT $Status
========================
Time: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')
Branch: $HotfixBranch
Description: $Description
Status: $Status
Production URL: http://localhost:3000
Health Check: http://localhost:3000/api/health
Log File: $logFile
"@
    
    Write-Log $message "Cyan"
    
    # Add your notification logic here
    # Send-SlackMessage -Channel "#alerts" -Text $message
    # Send-Email -To "devops@erudit-battle.com" -Subject "Hotfix $Status" -Body $message
}

function Create-HotfixSummary {
    param([string]$Status)
    
    $summary = @"
Hotfix Deployment Summary
========================
Status: $Status
Time: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')
Branch: $HotfixBranch
Description: $Description
Emergency: $Emergency
Skip Staging: $SkipStaging
Production URL: http://localhost:3000
Health Check: http://localhost:3000/api/health
Log File: $logFile
Rollback Command: pnpm rollback:production
"@
    
    $summaryFile = "hotfix-logs/summary_$(Get-Date -Format 'yyyyMMdd_HHmmss').txt"
    $summary | Out-File -FilePath $summaryFile -Encoding UTF8
    Write-Log "📋 Hotfix summary saved to: $summaryFile" "Cyan"
}

# Main hotfix process
try {
    Write-Log "🚨 Starting hotfix deployment process..." "Red"
    
    # Get hotfix branch
    $HotfixBranch = Get-HotfixBranch
    Write-Log "🌿 Hotfix branch: $HotfixBranch" "Cyan"
    
    # Get description if not provided
    if ($Description -eq "") {
        $Description = Read-Host "Enter hotfix description"
    }
    Write-Log "📝 Description: $Description" "Cyan"
    
    # Validate branch
    Validate-HotfixBranch -Branch $HotfixBranch
    
    # Run expedited tests
    Run-ExpeditedTests
    
    # Deploy to staging (unless skipped)
    Deploy-HotfixToStaging
    
    # Manual approval for production (unless emergency)
    if (-not $Emergency) {
        Write-Log "⏸️  Manual approval required for production deployment..." "Yellow"
        Write-Log "🌐 Please verify staging environment at: http://localhost:3001" "Cyan"
        
        $approval = Read-Host "Type 'approve' to proceed to production deployment"
        if ($approval -ne "approve") {
            Write-Log "❌ Hotfix deployment cancelled by user" "Yellow"
            exit 0
        }
    } else {
        Write-Log "🚨 Emergency mode - proceeding directly to production" "Red"
    }
    
    # Deploy to production
    Deploy-HotfixToProduction
    
    # Send notifications
    Send-HotfixNotification -Status "SUCCESS" -Description $Description
    
    # Create summary
    Create-HotfixSummary -Status "SUCCESS"
    
    Write-Log "✅ Hotfix deployment completed successfully!" "Green"
    Write-Log "🌐 Production URL: http://localhost:3000" "Cyan"
    Write-Log "📊 Health check: http://localhost:3000/api/health" "Cyan"
    Write-Log "📋 Rollback command: pnpm rollback:production" "Cyan"
    
} catch {
    Write-Log "❌ Hotfix deployment failed: $($_.Exception.Message)" "Red"
    
    # Send failure notification
    Send-HotfixNotification -Status "FAILED" -Description $Description
    
    # Create failure summary
    Create-HotfixSummary -Status "FAILED"
    
    Write-Log "💾 Backup available for rollback" "Yellow"
    Write-Log "🔄 Run rollback script to restore previous version" "Yellow"
    Write-Log "📋 Rollback command: pnpm rollback:production" "Yellow"
    
    exit 1
} finally {
    $logStream.Close()
    Write-Log "📋 Full hotfix log saved to: $logFile" "Cyan"
}
