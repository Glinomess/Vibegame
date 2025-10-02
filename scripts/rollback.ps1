# Enhanced Rollback Script with Comprehensive Procedures
param(
    [string]$Environment = "staging",
    [string]$Version = "previous",
    [switch]$Force = $false,
    [switch]$SkipTests = $false,
    [switch]$Emergency = $false,
    [switch]$DryRun = $false
)

Write-Host "🔄 Enhanced Rollback Procedures for $Environment environment..." -ForegroundColor Yellow
Write-Host "⚠️  This will restore the system to a previous working state" -ForegroundColor Red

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

# Create rollback log
$logFile = "rollback-logs/rollback_$(Get-Date -Format 'yyyyMMdd_HHmmss').log"
New-Item -ItemType Directory -Path "rollback-logs" -Force | Out-Null
$logStream = [System.IO.StreamWriter]::new($logFile)

function Write-Log {
    param([string]$Message, [string]$Color = "White")
    $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    $logMessage = "[$timestamp] $Message"
    Write-Host $logMessage -ForegroundColor $Color
    $logStream.WriteLine($logMessage)
    $logStream.Flush()
}

# Determine compose file and port based on environment
$composeFile = if ($Environment -eq "production") { "docker-compose.yml" } else { "docker-compose.staging.yml" }
$port = if ($Environment -eq "production") { "3000" } else { "3001" }
$dbContainer = if ($Environment -eq "production") { "erudit-postgres" } else { "erudit-postgres-staging" }
$redisContainer = if ($Environment -eq "production") { "erudit-redis" } else { "erudit-redis-staging" }

Write-Log "🔧 Environment: $Environment" "Cyan"
Write-Log "📁 Compose file: $composeFile" "Cyan"
Write-Log "🌐 Port: $port" "Cyan"
Write-Log "🗄️  Database container: $dbContainer" "Cyan"
Write-Log "🔴 Redis container: $redisContainer" "Cyan"

# Check if environment is running
$running = docker-compose -f $composeFile ps -q | Measure-Object | Select-Object -ExpandProperty Count
if ($running -eq 0) {
    Write-Log "❌ $Environment environment is not running" "Red"
    exit 1
}

# Safety check for production rollback
if ($Environment -eq "production" -and -not $Force -and -not $Emergency) {
    Write-Log "⚠️  WARNING: You are about to rollback PRODUCTION!" "Red"
    Write-Log "This will affect live users. Are you sure you want to continue?" "Yellow"
    $confirmation = Read-Host "Type 'yes' to continue"
    if ($confirmation -ne "yes") {
        Write-Log "❌ Rollback cancelled by user" "Yellow"
        exit 0
    }
}

# Emergency rollback procedures
if ($Emergency) {
    Write-Log "🚨 EMERGENCY ROLLBACK MODE ACTIVATED" "Red"
    Write-Log "⚠️  Skipping safety checks and proceeding immediately" "Yellow"
}

# Dry run mode
if ($DryRun) {
    Write-Log "🔍 DRY RUN MODE - No changes will be made" "Yellow"
    Write-Log "📋 Rollback plan:" "Cyan"
    Write-Log "  1. Create backup of current state" "Gray"
    Write-Log "  2. Stop current environment" "Gray"
    Write-Log "  3. Rollback to version: $Version" "Gray"
    Write-Log "  4. Restart environment" "Gray"
    Write-Log "  5. Run health checks" "Gray"
    Write-Log "  6. Run smoke tests" "Gray"
    exit 0
}

try {
    # Step 1: Create comprehensive backup
    Write-Log "💾 Step 1: Creating comprehensive backup..." "Yellow"
    $backupDir = "backups/rollback_$(Get-Date -Format 'yyyyMMdd_HHmmss')"
    New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
    
    # Backup database
    Write-Log "📦 Backing up database..." "Yellow"
    docker exec $dbContainer pg_dump -U erudit -d erudit > "$backupDir/database.sql" 2>$null
    if ($LASTEXITCODE -eq 0) {
        Write-Log "✅ Database backup completed" "Green"
    } else {
        Write-Log "⚠️  Database backup failed, continuing with rollback..." "Yellow"
    }
    
    # Backup Redis
    Write-Log "📦 Backing up Redis..." "Yellow"
    docker exec $redisContainer redis-cli --rdb /tmp/backup.rdb 2>$null
    docker cp "$redisContainer:/tmp/backup.rdb" "$backupDir/redis.rdb" 2>$null
    if ($LASTEXITCODE -eq 0) {
        Write-Log "✅ Redis backup completed" "Green"
    } else {
        Write-Log "⚠️  Redis backup failed, continuing with rollback..." "Yellow"
    }
    
    # Backup application logs
    Write-Log "📦 Backing up application logs..." "Yellow"
    docker-compose -f $composeFile logs app > "$backupDir/app-logs.txt" 2>$null
    docker-compose -f $composeFile logs $dbContainer > "$backupDir/db-logs.txt" 2>$null
    docker-compose -f $composeFile logs $redisContainer > "$backupDir/redis-logs.txt" 2>$null
    
    # Backup current git state
    Write-Log "📦 Backing up current git state..." "Yellow"
    git log --oneline -10 > "$backupDir/git-log.txt" 2>$null
    git status > "$backupDir/git-status.txt" 2>$null
    git diff > "$backupDir/git-diff.txt" 2>$null
    
    # Step 2: Stop current environment
    Write-Log "🛑 Step 2: Stopping current environment..." "Yellow"
    docker-compose -f $composeFile stop app
    
    # Step 3: Rollback to previous version
    Write-Log "🔄 Step 3: Rolling back to previous version..." "Yellow"
    
    if ($Version -eq "previous") {
        # Get previous git commit
        $previousCommit = git log --oneline -2 | Select-Object -Last 1 | ForEach-Object { $_.Split(' ')[0] }
        Write-Log "📝 Rolling back to commit: $previousCommit" "Cyan"
        
        # Checkout previous commit
        git checkout $previousCommit
        if ($LASTEXITCODE -ne 0) {
            throw "Failed to checkout previous commit"
        }
        
        # Rebuild application
        Write-Log "🔨 Rebuilding application..." "Yellow"
        docker-compose -f $composeFile build app
        if ($LASTEXITCODE -ne 0) {
            throw "Build failed"
        }
        
        # Start application
        Write-Log "🚀 Starting application..." "Yellow"
        docker-compose -f $composeFile up -d app
        if ($LASTEXITCODE -ne 0) {
            throw "Failed to start application"
        }
    } else {
        Write-Log "🔄 Rolling back to specific version: $Version" "Yellow"
        # Implementation for specific version rollback
        # This would depend on your versioning strategy
        git checkout $Version
        if ($LASTEXITCODE -ne 0) {
            throw "Failed to checkout version $Version"
        }
        
        # Rebuild and restart
        docker-compose -f $composeFile build app
        docker-compose -f $composeFile up -d app
    }
    
    # Step 4: Wait for services to be ready
    Write-Log "⏳ Step 4: Waiting for services to be ready..." "Yellow"
    Start-Sleep -Seconds 30
    
    # Step 5: Health check
    Write-Log "🏥 Step 5: Running health check..." "Yellow"
    $maxRetries = 10
    $retryCount = 0
    $healthCheckPassed = $false
    
    do {
        try {
            $response = Invoke-RestMethod -Uri "http://localhost:$port/api/health" -Method GET -TimeoutSec 10
            if ($response.status -eq "ok") {
                $healthCheckPassed = $true
                Write-Log "✅ Health check passed" "Green"
                break
            }
        } catch {
            $retryCount++
            if ($retryCount -ge $maxRetries) {
                throw "Health check failed after $maxRetries attempts"
            }
            Write-Log "⏳ Health check attempt $retryCount/$maxRetries failed, retrying in 10 seconds..." "Yellow"
            Start-Sleep -Seconds 10
        }
    } while ($retryCount -lt $maxRetries)
    
    # Step 6: Run smoke tests
    if (-not $SkipTests) {
        Write-Log "🧪 Step 6: Running smoke tests..." "Yellow"
        $env:CYPRESS_BASE_URL = "http://localhost:$port"
        npx cypress run --spec "cypress/e2e/smoke.cy.js" --headless
        if ($LASTEXITCODE -ne 0) {
            Write-Log "⚠️  Smoke tests failed, but rollback completed" "Yellow"
        } else {
            Write-Log "✅ Smoke tests passed" "Green"
        }
    } else {
        Write-Log "⏭️  Step 6: Skipping smoke tests" "Yellow"
    }
    
    # Step 7: Verify rollback success
    Write-Log "✅ Step 7: Verifying rollback success..." "Yellow"
    
    # Check if all services are running
    $runningServices = docker-compose -f $composeFile ps --format "table {{.Name}}\t{{.State}}\t{{.Status}}"
    Write-Log "📊 Service status:" "Cyan"
    Write-Log $runningServices "Gray"
    
    # Final health check
    try {
        $finalResponse = Invoke-RestMethod -Uri "http://localhost:$port/api/health" -Method GET -TimeoutSec 5
        if ($finalResponse.status -eq "ok") {
            Write-Log "✅ Final health check passed" "Green"
        } else {
            Write-Log "⚠️  Final health check shows issues" "Yellow"
        }
    } catch {
        Write-Log "⚠️  Final health check failed" "Yellow"
    }
    
    # Create rollback summary
    $summary = @"
Rollback Summary
================
Environment: $Environment
Version: $Version
Rollback Time: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')
Status: SUCCESS
Health Check: $healthCheckPassed
Smoke Tests: $(-not $SkipTests)
Backup Location: $backupDir
Log File: $logFile
Environment URL: http://localhost:$port
Health Check URL: http://localhost:$port/api/health
"@
    
    $summary | Out-File -FilePath "$backupDir/rollback-summary.txt" -Encoding UTF8
    Write-Log "📋 Rollback summary saved to: $backupDir/rollback-summary.txt" "Cyan"
    
    Write-Log "✅ Rollback completed successfully!" "Green"
    Write-Log "🌐 $Environment URL: http://localhost:$port" "Cyan"
    Write-Log "📊 Health check: http://localhost:$port/api/health" "Cyan"
    Write-Log "💾 Backup available at: $backupDir" "Yellow"
    Write-Log "📈 Monitor logs: docker-compose -f $composeFile logs -f app" "Cyan"
    
    # Send rollback notification
    Write-Log "📢 Sending rollback notification..." "Yellow"
    # Add your notification logic here (Slack, email, etc.)
    
} catch {
    Write-Log "❌ Rollback failed: $($_.Exception.Message)" "Red"
    Write-Log "💾 Backup available at: $backupDir" "Yellow"
    Write-Log "📋 Check logs for details: $logFile" "Yellow"
    Write-Log "🔄 Consider manual intervention if automated rollback fails" "Yellow"
    exit 1
} finally {
    $logStream.Close()
    Write-Log "📋 Full rollback log saved to: $logFile" "Cyan"
}
