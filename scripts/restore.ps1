# Restore Script
param(
    [string]$Environment = "staging",
    [string]$BackupDir = "",
    [switch]$IncludeDatabase = $true,
    [switch]$IncludeRedis = $true,
    [switch]$IncludeFiles = $false,
    [switch]$Force = $false
)

Write-Host "🔄 Starting restore for $Environment environment..." -ForegroundColor Yellow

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

# Determine compose file and container names based on environment
$composeFile = if ($Environment -eq "production") { "docker-compose.yml" } else { "docker-compose.staging.yml" }
$dbContainer = if ($Environment -eq "production") { "erudit-postgres" } else { "erudit-postgres-staging" }
$redisContainer = if ($Environment -eq "production") { "erudit-redis" } else { "erudit-redis-staging" }

# Safety check for production restore
if ($Environment -eq "production" -and -not $Force) {
    Write-Host "⚠️  WARNING: You are about to restore PRODUCTION!" -ForegroundColor Red
    Write-Host "This will affect live users. Are you sure you want to continue?" -ForegroundColor Yellow
    $confirmation = Read-Host "Type 'yes' to continue"
    if ($confirmation -ne "yes") {
        Write-Host "❌ Restore cancelled" -ForegroundColor Yellow
        exit 0
    }
}

# Find backup directory if not specified
if ($BackupDir -eq "") {
    $backupBaseDir = "backups/$Environment"
    if (Test-Path $backupBaseDir) {
        $latestBackup = Get-ChildItem -Path $backupBaseDir -Directory | Sort-Object LastWriteTime -Descending | Select-Object -First 1
        if ($latestBackup) {
            $BackupDir = $latestBackup.FullName
            Write-Host "📁 Using latest backup: $BackupDir" -ForegroundColor Cyan
        } else {
            Write-Error "❌ No backups found in $backupBaseDir"
            exit 1
        }
    } else {
        Write-Error "❌ Backup directory not found: $backupBaseDir"
        exit 1
    }
}

# Check if backup directory exists
if (-not (Test-Path $BackupDir)) {
    Write-Error "❌ Backup directory not found: $BackupDir"
    exit 1
}

Write-Host "📁 Backup directory: $BackupDir" -ForegroundColor Cyan

# Check backup info file
$backupInfoFile = "$BackupDir/backup-info.json"
if (Test-Path $backupInfoFile) {
    try {
        $backupInfo = Get-Content $backupInfoFile | ConvertFrom-Json
        Write-Host "📋 Backup info:" -ForegroundColor Cyan
        Write-Host "  Environment: $($backupInfo.environment)" -ForegroundColor White
        Write-Host "  Timestamp: $($backupInfo.timestamp)" -ForegroundColor White
        Write-Host "  Git Commit: $($backupInfo.git_commit)" -ForegroundColor White
        Write-Host "  Git Branch: $($backupInfo.git_branch)" -ForegroundColor White
    } catch {
        Write-Warning "⚠️  Could not read backup info file"
    }
}

# Start environment if not running
$running = docker-compose -f $composeFile ps -q | Measure-Object | Select-Object -ExpandProperty Count
if ($running -eq 0) {
    Write-Host "🚀 Starting $Environment environment..." -ForegroundColor Yellow
    docker-compose -f $composeFile up -d
    Start-Sleep -Seconds 30
}

# Restore database
if ($IncludeDatabase) {
    Write-Host "🗄️  Restoring database..." -ForegroundColor Yellow
    
    $dbBackupFile = "$BackupDir/database.sql"
    if (Test-Path $dbBackupFile) {
        # Check if database container is running
        $dbRunning = docker ps --filter "name=$dbContainer" --format "{{.Names}}"
        if ($dbRunning -eq $dbContainer) {
            try {
                # Drop and recreate database
                Write-Host "🔄 Dropping existing database..." -ForegroundColor Yellow
                docker exec $dbContainer psql -U erudit -c "DROP DATABASE IF EXISTS erudit;"
                docker exec $dbContainer psql -U erudit -c "CREATE DATABASE erudit;"
                
                # Restore database
                Write-Host "📥 Restoring database from backup..." -ForegroundColor Yellow
                Get-Content $dbBackupFile | docker exec -i $dbContainer psql -U erudit -d erudit
                
                Write-Host "✅ Database restore completed" -ForegroundColor Green
            } catch {
                Write-Error "❌ Database restore failed: $($_.Exception.Message)"
                exit 1
            }
        } else {
            Write-Error "❌ Database container $dbContainer is not running"
            exit 1
        }
    } else {
        Write-Warning "⚠️  Database backup file not found: $dbBackupFile"
    }
}

# Restore Redis
if ($IncludeRedis) {
    Write-Host "🔴 Restoring Redis..." -ForegroundColor Yellow
    
    $redisBackupFile = "$BackupDir/redis.rdb"
    if (Test-Path $redisBackupFile) {
        # Check if Redis container is running
        $redisRunning = docker ps --filter "name=$redisContainer" --format "{{.Names}}"
        if ($redisRunning -eq $redisContainer) {
            try {
                # Stop Redis
                Write-Host "🛑 Stopping Redis..." -ForegroundColor Yellow
                docker exec $redisContainer redis-cli SHUTDOWN
                
                # Copy backup file
                Write-Host "📥 Copying Redis backup..." -ForegroundColor Yellow
                docker cp $redisBackupFile "$redisContainer:/data/dump.rdb"
                
                # Start Redis
                Write-Host "🚀 Starting Redis..." -ForegroundColor Yellow
                docker-compose -f $composeFile up -d $redisContainer
                Start-Sleep -Seconds 10
                
                Write-Host "✅ Redis restore completed" -ForegroundColor Green
            } catch {
                Write-Error "❌ Redis restore failed: $($_.Exception.Message)"
                exit 1
            }
        } else {
            Write-Error "❌ Redis container $redisContainer is not running"
            exit 1
        }
    } else {
        Write-Warning "⚠️  Redis backup file not found: $redisBackupFile"
    }
}

# Restore files
if ($IncludeFiles) {
    Write-Host "📁 Restoring files..." -ForegroundColor Yellow
    
    $filesBackupDir = "$BackupDir/files"
    if (Test-Path $filesBackupDir) {
        try {
            # Restore important directories
            $directoriesToRestore = @(
                "dist",
                "server/dist",
                "server/prisma",
                "public"
            )
            
            foreach ($dir in $directoriesToRestore) {
                $sourceDir = "$filesBackupDir/$dir"
                if (Test-Path $sourceDir) {
                    if (Test-Path $dir) {
                        Remove-Item -Path $dir -Recurse -Force
                    }
                    Copy-Item -Path $sourceDir -Destination $dir -Recurse -Force
                    Write-Host "✅ Restored directory: $dir" -ForegroundColor Green
                }
            }
        } catch {
            Write-Error "❌ Files restore failed: $($_.Exception.Message)"
            exit 1
        }
    } else {
        Write-Warning "⚠️  Files backup directory not found: $filesBackupDir"
    }
}

# Restart application
Write-Host "🔄 Restarting application..." -ForegroundColor Yellow
docker-compose -f $composeFile restart app

# Wait for services to be ready
Write-Host "⏳ Waiting for services to be ready..." -ForegroundColor Yellow
Start-Sleep -Seconds 30

# Health check
Write-Host "🏥 Running health check..." -ForegroundColor Yellow
$port = if ($Environment -eq "production") { "3000" } else { "3001" }
& ".\scripts\health-check.ps1" -Environment $Environment -BaseUrl "http://localhost:$port"

Write-Host "✅ Restore completed successfully!" -ForegroundColor Green
Write-Host "🌐 $Environment URL: http://localhost:$port" -ForegroundColor Cyan
Write-Host "📊 Health check: http://localhost:$port/api/health" -ForegroundColor Cyan
