# Docker Log Cleanup Script for Windows
# Specifically targets large log files and provides detailed log management

param(
    [string]$ContainerId = "",
    [switch]$AllContainers,
    [switch]$RunningOnly,
    [switch]$DryRun,
    [int]$SizeThresholdMB = 10,
    [switch]$Force
)

# Colors for output
$Red = "`e[31m"
$Green = "`e[32m"
$Yellow = "`e[33m"
$Blue = "`e[34m"
$Cyan = "`e[36m"
$Reset = "`e[0m"

function Write-ColorOutput {
    param([string]$Message, [string]$Color = $Reset)
    Write-Host "$Color$Message$Reset"
}

function Get-ContainerInfo {
    param([string]$Id)
    
    try {
        $info = docker inspect $Id --format '{{.Name}}|{{.State.Status}}|{{.Created}}|{{.State.StartedAt}}'
        return $info -split '\|'
    } catch {
        return $null
    }
}

function Get-LogFileInfo {
    param([string]$ContainerId)
    
    $logPath = "C:\ProgramData\docker\containers\$ContainerId\$ContainerId-json.log"
    if (Test-Path $logPath) {
        $fileInfo = Get-Item $logPath
        return @{
            Path = $logPath
            Size = $fileInfo.Length
            SizeMB = [math]::Round($fileInfo.Length / 1MB, 2)
            LastWrite = $fileInfo.LastWriteTime
            Exists = $true
        }
    }
    return @{ Exists = $false }
}

function Show-LogStatistics {
    Write-ColorOutput "`n=== Log File Statistics ===" $Blue
    
    $totalSize = 0
    $largeFiles = 0
    $containerCount = 0
    
    $containers = if ($ContainerId) { @($ContainerId) } else { docker ps -a -q }
    
    foreach ($id in $containers) {
        $containerInfo = Get-ContainerInfo $id
        if ($containerInfo) {
            $name, $status, $created, $started = $containerInfo
            $logInfo = Get-LogFileInfo $id
            
            if ($logInfo.Exists) {
                $containerCount++
                $totalSize += $logInfo.Size
                
                if ($logInfo.SizeMB -gt $SizeThresholdMB) {
                    $largeFiles++
                    Write-ColorOutput "LARGE: $name ($status) - $($logInfo.SizeMB)MB" $Red
                } else {
                    Write-ColorOutput "OK: $name ($status) - $($logInfo.SizeMB)MB" $Green
                }
            }
        }
    }
    
    Write-ColorOutput "`nSummary:" $Cyan
    Write-ColorOutput "  Total containers with logs: $containerCount" $Reset
    Write-ColorOutput "  Total log size: $([math]::Round($totalSize / 1MB, 2))MB" $Reset
    Write-ColorOutput "  Large files (>$SizeThresholdMB MB): $largeFiles" $Reset
}

function Clear-ContainerLog {
    param([string]$ContainerId, [switch]$DryRun)
    
    $containerInfo = Get-ContainerInfo $ContainerId
    if (-not $containerInfo) {
        Write-ColorOutput "Container $ContainerId not found" $Red
        return $false
    }
    
    $name, $status, $created, $started = $containerInfo
    $logInfo = Get-LogFileInfo $ContainerId
    
    if (-not $logInfo.Exists) {
        Write-ColorOutput "No log file found for $name" $Yellow
        return $false
    }
    
    Write-ColorOutput "Container: $name ($status)" $Cyan
    Write-ColorOutput "  Log size: $($logInfo.SizeMB)MB" $Yellow
    Write-ColorOutput "  Last write: $($logInfo.LastWrite)" $Yellow
    
    if ($DryRun) {
        Write-ColorOutput "  [DRY RUN] Would truncate log file" $Yellow
        return $true
    }
    
    try {
        # Truncate the log file
        Clear-Content $logInfo.Path
        Write-ColorOutput "  ✓ Log file truncated successfully" $Green
        return $true
    } catch {
        Write-ColorOutput "  ✗ Failed to truncate log file: $($_.Exception.Message)" $Red
        return $false
    }
}

function Clear-LogsBySize {
    param([int]$ThresholdMB, [switch]$DryRun)
    
    Write-ColorOutput "`n=== Clearing Logs Larger Than $ThresholdMB MB ===" $Blue
    
    $clearedCount = 0
    $totalClearedSize = 0
    
    $containers = if ($ContainerId) { @($ContainerId) } else { docker ps -a -q }
    
    foreach ($id in $containers) {
        $logInfo = Get-LogFileInfo $id
        if ($logInfo.Exists -and $logInfo.SizeMB -gt $ThresholdMB) {
            $containerInfo = Get-ContainerInfo $id
            if ($containerInfo) {
                $name = $containerInfo[0]
                Write-ColorOutput "`nProcessing: $name" $Cyan
                
                if (Clear-ContainerLog $id -DryRun:$DryRun) {
                    $clearedCount++
                    $totalClearedSize += $logInfo.Size
                }
            }
        }
    }
    
    Write-ColorOutput "`n=== Cleanup Summary ===" $Blue
    if ($DryRun) {
        Write-ColorOutput "Would clear $clearedCount log files" $Yellow
        Write-ColorOutput "Would free $([math]::Round($totalClearedSize / 1MB, 2))MB" $Yellow
    } else {
        Write-ColorOutput "Cleared $clearedCount log files" $Green
        Write-ColorOutput "Freed $([math]::Round($totalClearedSize / 1MB, 2))MB" $Green
    }
}

function Clear-AllLogs {
    param([switch]$DryRun)
    
    Write-ColorOutput "`n=== Clearing All Container Logs ===" $Blue
    
    $clearedCount = 0
    $totalClearedSize = 0
    
    $containers = if ($ContainerId) { @($ContainerId) } else { docker ps -a -q }
    
    foreach ($id in $containers) {
        $logInfo = Get-LogFileInfo $id
        if ($logInfo.Exists) {
            $containerInfo = Get-ContainerInfo $id
            if ($containerInfo) {
                $name = $containerInfo[0]
                Write-ColorOutput "`nProcessing: $name" $Cyan
                
                if (Clear-ContainerLog $id -DryRun:$DryRun) {
                    $clearedCount++
                    $totalClearedSize += $logInfo.Size
                }
            }
        }
    }
    
    Write-ColorOutput "`n=== Cleanup Summary ===" $Blue
    if ($DryRun) {
        Write-ColorOutput "Would clear $clearedCount log files" $Yellow
        Write-ColorOutput "Would free $([math]::Round($totalClearedSize / 1MB, 2))MB" $Yellow
    } else {
        Write-ColorOutput "Cleared $clearedCount log files" $Green
        Write-ColorOutput "Freed $([math]::Round($totalClearedSize / 1MB, 2))MB" $Green
    }
}

function Start-LogCleanup {
    Write-ColorOutput "=== Docker Log Cleanup Script ===" $Blue
    Write-ColorOutput "Started at: $(Get-Date)" $Green
    
    # Show current log statistics
    Show-LogStatistics
    
    if ($DryRun) {
        Write-ColorOutput "`n=== DRY RUN MODE ===" $Yellow
        Write-ColorOutput "No changes will be made" $Yellow
    }
    
    # Perform cleanup based on parameters
    if ($ContainerId) {
        Write-ColorOutput "`n=== Cleaning Specific Container ===" $Blue
        Clear-ContainerLog $ContainerId -DryRun:$DryRun
    } elseif ($AllContainers) {
        Clear-AllLogs -DryRun:$DryRun
    } else {
        Clear-LogsBySize -ThresholdMB $SizeThresholdMB -DryRun:$DryRun
    }
    
    # Show final statistics
    Write-ColorOutput "`n=== Final Log Statistics ===" $Blue
    Show-LogStatistics
    
    Write-ColorOutput "`nLog cleanup completed at: $(Get-Date)" $Green
}

# Main execution
if ($Force -or $ContainerId -or $AllContainers -or $RunningOnly) {
    Start-LogCleanup
} else {
    Write-ColorOutput "Docker Log Cleanup Script" $Blue
    Write-ColorOutput "Usage:" $Yellow
    Write-ColorOutput "  .\log-cleanup.ps1 -ContainerId <id>     # Clean specific container" $Reset
    Write-ColorOutput "  .\log-cleanup.ps1 -AllContainers        # Clean all containers" $Reset
    Write-ColorOutput "  .\log-cleanup.ps1 -RunningOnly          # Clean running containers only" $Reset
    Write-ColorOutput "  .\log-cleanup.ps1 -SizeThresholdMB 50   # Clean logs > 50MB" $Reset
    Write-ColorOutput "  .\log-cleanup.ps1 -DryRun               # Show what would be cleaned" $Reset
    Write-ColorOutput "  .\log-cleanup.ps1 -Force                # Run default cleanup" $Reset
    Write-ColorOutput ""
    Write-ColorOutput "Examples:" $Yellow
    Write-ColorOutput "  .\log-cleanup.ps1 -ContainerId abc123   # Clean specific container" $Reset
    Write-ColorOutput "  .\log-cleanup.ps1 -AllContainers -DryRun # See what would be cleaned" $Reset
    Write-ColorOutput "  .\log-cleanup.ps1 -SizeThresholdMB 100  # Clean logs > 100MB" $Reset
}
