# Backup Script
param(
    [string]$Environment = "staging",
    [string]$BackupDir = "",
    [switch]$IncludeDatabase = $true,
    [switch]$IncludeRedis = $true,
    [switch]$IncludeFiles = $false
)

Write-Host "💾 Starting backup for $Environment environment..." -ForegroundColor Yellow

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

# Create backup directory
if ($BackupDir -eq "") {
    $BackupDir = "backups/$Environment/$(Get-Date -Format 'yyyyMMdd_HHmmss')"
}

Write-Host "📁 Backup directory: $BackupDir" -ForegroundColor Cyan
New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null

# Check if environment is running
$running = docker-compose -f $composeFile ps -q | Measure-Object | Select-Object -ExpandProperty Count
if ($running -eq 0) {
    Write-Warning "⚠️  $Environment environment is not running"
    Write-Host "💡 Starting environment for backup..." -ForegroundColor Yellow
    docker-compose -f $composeFile up -d
    Start-Sleep -Seconds 30
}

# Backup database
if ($IncludeDatabase) {
    Write-Host "🗄️  Backing up database..." -ForegroundColor Yellow
    
    # Check if database container is running
    $dbRunning = docker ps --filter "name=$dbContainer" --format "{{.Names}}"
    if ($dbRunning -eq $dbContainer) {
        try {
            $dbBackupFile = "$BackupDir/database.sql"
            docker exec $dbContainer pg_dump -U erudit -d erudit > $dbBackupFile
            
            if (Test-Path $dbBackupFile -and (Get-Item $dbBackupFile).Length -gt 0) {
                Write-Host "✅ Database backup completed: $dbBackupFile" -ForegroundColor Green
            } else {
                Write-Warning "⚠️  Database backup file is empty or missing"
            }
        } catch {
            Write-Warning "⚠️  Database backup failed: $($_.Exception.Message)"
        }
    } else {
        Write-Warning "⚠️  Database container $dbContainer is not running"
    }
}

# Backup Redis
if ($IncludeRedis) {
    Write-Host "🔴 Backing up Redis..." -ForegroundColor Yellow
    
    # Check if Redis container is running
    $redisRunning = docker ps --filter "name=$redisContainer" --format "{{.Names}}"
    if ($redisRunning -eq $redisContainer) {
        try {
            $redisBackupFile = "$BackupDir/redis.rdb"
            docker exec $redisContainer redis-cli --rdb /tmp/backup.rdb
            docker cp "$redisContainer:/tmp/backup.rdb" $redisBackupFile
            
            if (Test-Path $redisBackupFile -and (Get-Item $redisBackupFile).Length -gt 0) {
                Write-Host "✅ Redis backup completed: $redisBackupFile" -ForegroundColor Green
            } else {
                Write-Warning "⚠️  Redis backup file is empty or missing"
            }
        } catch {
            Write-Warning "⚠️  Redis backup failed: $($_.Exception.Message)"
        }
    } else {
        Write-Warning "⚠️  Redis container $redisContainer is not running"
    }
}

# Backup files
if ($IncludeFiles) {
    Write-Host "📁 Backing up files..." -ForegroundColor Yellow
    
    try {
        $filesBackupDir = "$BackupDir/files"
        New-Item -ItemType Directory -Path $filesBackupDir -Force | Out-Null
        
        # Backup important directories
        $directoriesToBackup = @(
            "dist",
            "server/dist",
            "server/prisma",
            "public"
        )
        
        foreach ($dir in $directoriesToBackup) {
            if (Test-Path $dir) {
                $destDir = "$filesBackupDir/$dir"
                New-Item -ItemType Directory -Path $destDir -Force | Out-Null
                Copy-Item -Path $dir -Destination $destDir -Recurse -Force
                Write-Host "✅ Backed up directory: $dir" -ForegroundColor Green
            }
        }
    } catch {
        Write-Warning "⚠️  Files backup failed: $($_.Exception.Message)"
    }
}

# Create backup info file
$backupInfo = @{
    "environment" = $Environment
    "timestamp" = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    "git_commit" = try { git rev-parse HEAD } catch { "unknown" }
    "git_branch" = try { git branch --show-current } catch { "unknown" }
    "docker_compose_file" = $composeFile
    "backup_directory" = $BackupDir
    "included_database" = $IncludeDatabase
    "included_redis" = $IncludeRedis
    "included_files" = $IncludeFiles
} | ConvertTo-Json -Depth 10

$backupInfoFile = "$BackupDir/backup-info.json"
$backupInfo | Out-File -FilePath $backupInfoFile -Encoding UTF8

Write-Host "✅ Backup completed successfully!" -ForegroundColor Green
Write-Host "📁 Backup directory: $BackupDir" -ForegroundColor Cyan
Write-Host "📋 Backup info: $backupInfoFile" -ForegroundColor Cyan

# List backup contents
Write-Host "`n📦 Backup contents:" -ForegroundColor Cyan
Get-ChildItem -Path $BackupDir -Recurse | ForEach-Object {
    $size = if ($_.PSIsContainer) { "DIR" } else { "$([math]::Round($_.Length / 1KB, 2)) KB" }
    Write-Host "  $($_.Name) ($size)" -ForegroundColor White
}
