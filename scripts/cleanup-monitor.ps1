# Docker Cleanup Monitoring Script for Windows
# Monitors cleanup effectiveness and sends alerts

param(
    [switch]$Check,
    [switch]$Alert,
    [switch]$Report,
    [string]$LogFile = "cleanup-monitor.log",
    [int]$DiskThresholdPercent = 80,
    [int]$LogSizeThresholdMB = 100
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

function Write-Log {
    param([string]$Message, [string]$Level = "INFO")
    $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    $logEntry = "[$timestamp] [$Level] $Message"
    Add-Content -Path $LogFile -Value $logEntry
    Write-ColorOutput $logEntry $(switch ($Level) { "ERROR" { $Red } "WARN" { $Yellow } "INFO" { $Green } default { $Reset } })
}

function Get-DockerDiskUsage {
    try {
        $dfOutput = docker system df --format "table {{.Type}}\t{{.TotalCount}}\t{{.Size}}\t{{.Reclaimable}}"
        return $dfOutput
    } catch {
        Write-Log "Failed to get Docker disk usage: $($_.Exception.Message)" "ERROR"
        return $null
    }
}

function Get-DockerDiskUsageParsed {
    try {
        $dfOutput = docker system df --format "{{.Type}}|{{.TotalCount}}|{{.Size}}|{{.Reclaimable}}"
        $results = @{}
        
        foreach ($line in $dfOutput) {
            if ($line -match "^(.+)\|(.+)\|(.+)\|(.+)$") {
                $type = $matches[1].Trim()
                $count = $matches[2].Trim()
                $size = $matches[3].Trim()
                $reclaimable = $matches[4].Trim()
                
                $results[$type] = @{
                    Count = $count
                    Size = $size
                    Reclaimable = $reclaimable
                }
            }
        }
        
        return $results
    } catch {
        Write-Log "Failed to parse Docker disk usage: $($_.Exception.Message)" "ERROR"
        return @{}
    }
}

function Get-SystemDiskUsage {
    try {
        $drives = Get-WmiObject -Class Win32_LogicalDisk | Where-Object { $_.DriveType -eq 3 }
        $results = @{}
        
        foreach ($drive in $drives) {
            $freeSpaceGB = [math]::Round($drive.FreeSpace / 1GB, 2)
            $totalSpaceGB = [math]::Round($drive.Size / 1GB, 2)
            $usedSpaceGB = $totalSpaceGB - $freeSpaceGB
            $percentUsed = [math]::Round(($usedSpaceGB / $totalSpaceGB) * 100, 2)
            
            $results[$drive.DeviceID] = @{
                FreeSpaceGB = $freeSpaceGB
                TotalSpaceGB = $totalSpaceGB
                UsedSpaceGB = $usedSpaceGB
                PercentUsed = $percentUsed
            }
        }
        
        return $results
    } catch {
        Write-Log "Failed to get system disk usage: $($_.Exception.Message)" "ERROR"
        return @{}
    }
}

function Get-ContainerLogSizes {
    try {
        $containers = docker ps -a --format "{{.ID}}|{{.Names}}|{{.Status}}"
        $results = @()
        
        foreach ($container in $containers) {
            if ($container -match "^(.+)\|(.+)\|(.+)$") {
                $id = $matches[1]
                $name = $matches[2]
                $status = $matches[3]
                
                $logPath = "C:\ProgramData\docker\containers\$id\$id-json.log"
                if (Test-Path $logPath) {
                    $fileInfo = Get-Item $logPath
                    $sizeMB = [math]::Round($fileInfo.Length / 1MB, 2)
                    
                    $results += @{
                        Id = $id
                        Name = $name
                        Status = $status
                        LogSizeMB = $sizeMB
                        LogPath = $logPath
                        LastWrite = $fileInfo.LastWriteTime
                    }
                }
            }
        }
        
        return $results
    } catch {
        Write-Log "Failed to get container log sizes: $($_.Exception.Message)" "ERROR"
        return @()
    }
}

function Test-DiskSpaceAlert {
    param([hashtable]$DiskUsage, [int]$ThresholdPercent)
    
    $alerts = @()
    
    foreach ($drive in $DiskUsage.Keys) {
        $usage = $DiskUsage[$drive]
        if ($usage.PercentUsed -gt $ThresholdPercent) {
            $alerts += "Drive $drive is $($usage.PercentUsed)% full ($($usage.UsedSpaceGB)GB used of $($usage.TotalSpaceGB)GB)"
        }
    }
    
    return $alerts
}

function Test-LogSizeAlert {
    param([array]$LogSizes, [int]$ThresholdMB)
    
    $alerts = @()
    
    foreach ($log in $LogSizes) {
        if ($log.LogSizeMB -gt $ThresholdMB) {
            $alerts += "Container $($log.Name) has large log file: $($log.LogSizeMB)MB"
        }
    }
    
    return $alerts
}

function Test-DockerReclaimableSpace {
    param([hashtable]$DockerUsage)
    
    $alerts = @()
    
    foreach ($type in $DockerUsage.Keys) {
        $usage = $DockerUsage[$type]
        if ($usage.Reclaimable -and $usage.Reclaimable -ne "0B") {
            $alerts += "$type has reclaimable space: $($usage.Reclaimable)"
        }
    }
    
    return $alerts
}

function Send-Alert {
    param([string]$Message, [string]$Level = "WARN")
    
    Write-Log "ALERT: $Message" $Level
    
    # Here you can add email, Slack, or other notification methods
    # For now, we'll just log and display
    
    $alertColor = switch ($Level) {
        "ERROR" { $Red }
        "WARN" { $Yellow }
        "INFO" { $Green }
        default { $Reset }
    }
    
    Write-ColorOutput "🚨 ALERT: $Message" $alertColor
}

function Get-CleanupEffectiveness {
    param([string]$LogFile)
    
    try {
        if (-not (Test-Path $LogFile)) {
            return @{ Message = "No cleanup log found" }
        }
        
        $logContent = Get-Content $LogFile -Tail 100
        $cleanupEntries = $logContent | Where-Object { $_ -match "cleanup|Cleanup|CLEANUP" }
        
        $lastCleanup = $cleanupEntries | Select-Object -Last 1
        $cleanupCount = $cleanupEntries.Count
        
        return @{
            LastCleanup = $lastCleanup
            CleanupCount = $cleanupCount
            RecentCleanups = $cleanupEntries | Select-Object -Last 5
        }
    } catch {
        Write-Log "Failed to analyze cleanup effectiveness: $($_.Exception.Message)" "ERROR"
        return @{ Message = "Error analyzing cleanup logs" }
    }
}

function Show-MonitoringReport {
    Write-ColorOutput "=== Docker Cleanup Monitoring Report ===" $Blue
    Write-ColorOutput "Generated at: $(Get-Date)" $Green
    
    # System disk usage
    Write-ColorOutput "`n=== System Disk Usage ===" $Cyan
    $systemDisk = Get-SystemDiskUsage
    foreach ($drive in $systemDisk.Keys) {
        $usage = $systemDisk[$drive]
        $color = if ($usage.PercentUsed -gt $DiskThresholdPercent) { $Red } else { $Green }
        Write-ColorOutput "Drive $drive : $($usage.PercentUsed)% used ($($usage.UsedSpaceGB)GB / $($usage.TotalSpaceGB)GB)" $color
    }
    
    # Docker disk usage
    Write-ColorOutput "`n=== Docker Disk Usage ===" $Cyan
    $dockerUsage = Get-DockerDiskUsageParsed
    foreach ($type in $dockerUsage.Keys) {
        $usage = $dockerUsage[$type]
        Write-ColorOutput "$type : $($usage.Size) ($($usage.Count) items, $($usage.Reclaimable) reclaimable)" $Reset
    }
    
    # Container log sizes
    Write-ColorOutput "`n=== Container Log Sizes ===" $Cyan
    $logSizes = Get-ContainerLogSizes
    $largeLogs = $logSizes | Where-Object { $_.LogSizeMB -gt $LogSizeThresholdMB }
    
    if ($largeLogs.Count -gt 0) {
        Write-ColorOutput "Large log files (>$LogSizeThresholdMB MB):" $Red
        foreach ($log in $largeLogs) {
            Write-ColorOutput "  $($log.Name) : $($log.LogSizeMB)MB" $Red
        }
    } else {
        Write-ColorOutput "No large log files found" $Green
    }
    
    # Cleanup effectiveness
    Write-ColorOutput "`n=== Cleanup Effectiveness ===" $Cyan
    $effectiveness = Get-CleanupEffectiveness -LogFile $LogFile
    if ($effectiveness.Message) {
        Write-ColorOutput $effectiveness.Message $Yellow
    } else {
        Write-ColorOutput "Recent cleanups: $($effectiveness.CleanupCount)" $Green
        if ($effectiveness.LastCleanup) {
            Write-ColorOutput "Last cleanup: $($effectiveness.LastCleanup)" $Green
        }
    }
}

function Start-MonitoringCheck {
    Write-ColorOutput "=== Docker Cleanup Monitoring Check ===" $Blue
    Write-Log "Starting monitoring check" "INFO"
    
    $alerts = @()
    
    # Check system disk space
    $systemDisk = Get-SystemDiskUsage
    $diskAlerts = Test-DiskSpaceAlert -DiskUsage $systemDisk -ThresholdPercent $DiskThresholdPercent
    $alerts += $diskAlerts
    
    # Check Docker disk usage
    $dockerUsage = Get-DockerDiskUsageParsed
    $dockerAlerts = Test-DockerReclaimableSpace -DockerUsage $dockerUsage
    $alerts += $dockerAlerts
    
    # Check container log sizes
    $logSizes = Get-ContainerLogSizes
    $logAlerts = Test-LogSizeAlert -LogSizes $logSizes -ThresholdMB $LogSizeThresholdMB
    $alerts += $logAlerts
    
    # Send alerts
    if ($alerts.Count -gt 0) {
        foreach ($alert in $alerts) {
            Send-Alert -Message $alert -Level "WARN"
        }
    } else {
        Write-Log "No alerts triggered - system is healthy" "INFO"
    }
    
    Write-Log "Monitoring check completed" "INFO"
    return $alerts
}

# Main execution
if ($Check) {
    Start-MonitoringCheck
} elseif ($Report) {
    Show-MonitoringReport
} elseif ($Alert) {
    $alerts = Start-MonitoringCheck
    if ($alerts.Count -gt 0) {
        exit 1
    } else {
        exit 0
    }
} else {
    Write-ColorOutput "Docker Cleanup Monitor" $Blue
    Write-ColorOutput "Usage:" $Yellow
    Write-ColorOutput "  .\cleanup-monitor.ps1 -Check                    # Run monitoring check" $Reset
    Write-ColorOutput "  .\cleanup-monitor.ps1 -Report                   # Show detailed report" $Reset
    Write-ColorOutput "  .\cleanup-monitor.ps1 -Alert                    # Check and exit with error code if alerts" $Reset
    Write-ColorOutput "  .\cleanup-monitor.ps1 -DiskThresholdPercent 90  # Set disk threshold (default: 80%)" $Reset
    Write-ColorOutput "  .\cleanup-monitor.ps1 -LogSizeThresholdMB 200   # Set log size threshold (default: 100MB)" $Reset
    Write-ColorOutput ""
    Write-ColorOutput "Examples:" $Yellow
    Write-ColorOutput "  .\cleanup-monitor.ps1 -Check                    # Run check and log results" $Reset
    Write-ColorOutput "  .\cleanup-monitor.ps1 -Report                   # Show comprehensive report" $Reset
    Write-ColorOutput "  .\cleanup-monitor.ps1 -Alert -DiskThresholdPercent 90  # Alert if disk > 90% full" $Reset
}
