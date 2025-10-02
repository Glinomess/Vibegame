# Inode and Dentry Cache Monitoring Script for Windows
# Monitors inode usage and overlay2 performance

param(
    [switch]$Check,
    [switch]$Report,
    [switch]$Alert,
    [string]$LogFile = "inode-monitor.log",
    [int]$InodeThresholdPercent = 80,
    [int]$DentryThresholdMB = 100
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

function Get-InodeUsage {
    try {
        # Get WSL inode usage if available
        $wslOutput = wsl df -i 2>$null
        if ($wslOutput) {
            $results = @()
            foreach ($line in $wslOutput) {
                if ($line -match "^\s*(\S+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+%?)\s+(.+)$") {
                    $results += @{
                        Filesystem = $matches[1]
                        Inodes = [int]$matches[2]
                        Used = [int]$matches[3]
                        Available = [int]$matches[4]
                        UsePercent = $matches[5]
                        MountedOn = $matches[6]
                    }
                }
            }
            return $results
        }
        
        # Fallback to Windows file system analysis
        $drives = Get-WmiObject -Class Win32_LogicalDisk | Where-Object { $_.DriveType -eq 3 }
        $results = @()
        
        foreach ($drive in $drives) {
            $results += @{
                Filesystem = $drive.DeviceID
                Inodes = "N/A"
                Used = "N/A"
                Available = "N/A"
                UsePercent = [math]::Round((($drive.Size - $drive.FreeSpace) / $drive.Size) * 100, 2)
                MountedOn = $drive.DeviceID
            }
        }
        
        return $results
    } catch {
        Write-Log "Failed to get inode usage: $($_.Exception.Message)" "ERROR"
        return @()
    }
}

function Get-DockerOverlay2Info {
    try {
        $dockerInfo = docker system info --format "{{.DockerRootDir}}" 2>$null
        if ($dockerInfo) {
            $overlay2Path = Join-Path $dockerInfo "overlay2"
            if (Test-Path $overlay2Path) {
                $overlay2Size = (Get-ChildItem $overlay2Path -Recurse -Force | Measure-Object -Property Length -Sum).Sum
                $overlay2Count = (Get-ChildItem $overlay2Path -Recurse -Force).Count
                
                return @{
                    Path = $overlay2Path
                    SizeBytes = $overlay2Size
                    SizeMB = [math]::Round($overlay2Size / 1MB, 2)
                    FileCount = $overlay2Count
                    Exists = $true
                }
            }
        }
        
        return @{ Exists = $false }
    } catch {
        Write-Log "Failed to get Docker overlay2 info: $($_.Exception.Message)" "ERROR"
        return @{ Exists = $false }
    }
}

function Get-DockerLayerInfo {
    try {
        $images = docker images --format "{{.Repository}}:{{.Tag}}|{{.Size}}|{{.CreatedAt}}" 2>$null
        $results = @()
        
        foreach ($image in $images) {
            if ($image -match "^(.+)\|(.+)\|(.+)$") {
                $results += @{
                    Image = $matches[1]
                    Size = $matches[2]
                    Created = $matches[3]
                }
            }
        }
        
        return $results
    } catch {
        Write-Log "Failed to get Docker layer info: $($_.Exception.Message)" "ERROR"
        return @()
    }
}

function Get-DockerContainerLayerUsage {
    try {
        $containers = docker ps -a --format "{{.ID}}|{{.Names}}|{{.Image}}|{{.Status}}" 2>$null
        $results = @()
        
        foreach ($container in $containers) {
            if ($container -match "^(.+)\|(.+)\|(.+)\|(.+)$") {
                $id = $matches[1]
                $name = $matches[2]
                $image = $matches[3]
                $status = $matches[4]
                
                # Get container layer size
                $layerSize = docker exec $id du -sh / 2>$null | Select-String "^\d+" | ForEach-Object { $_.Matches[0].Value }
                
                $results += @{
                    Id = $id
                    Name = $name
                    Image = $image
                    Status = $status
                    LayerSize = if ($layerSize) { $layerSize } else { "N/A" }
                }
            }
        }
        
        return $results
    } catch {
        Write-Log "Failed to get container layer usage: $($_.Exception.Message)" "ERROR"
        return @()
    }
}

function Test-InodeThreshold {
    param([array]$InodeUsage, [int]$ThresholdPercent)
    
    $alerts = @()
    
    foreach ($usage in $InodeUsage) {
        if ($usage.UsePercent -is [string] -and $usage.UsePercent -ne "N/A") {
            $percent = [int]($usage.UsePercent -replace '%', '')
            if ($percent -gt $ThresholdPercent) {
                $alerts += "Filesystem $($usage.Filesystem) inode usage: $($usage.UsePercent) (threshold: $ThresholdPercent%)"
            }
        }
    }
    
    return $alerts
}

function Test-Overlay2Size {
    param([hashtable]$Overlay2Info, [int]$ThresholdMB)
    
    $alerts = @()
    
    if ($Overlay2Info.Exists -and $Overlay2Info.SizeMB -gt $ThresholdMB) {
        $alerts += "Docker overlay2 size: $($Overlay2Info.SizeMB)MB (threshold: $ThresholdMB MB)"
    }
    
    return $alerts
}

function Get-DentryCacheInfo {
    try {
        # Try to get dentry cache info from WSL
        $dentryInfo = wsl cat /proc/sys/fs/dentry-state 2>$null
        if ($dentryInfo) {
            $values = $dentryInfo -split '\s+'
            if ($values.Count -ge 4) {
                return @{
                    NrDentry = [int]$values[0]
                    UnusedDentry = [int]$values[1]
                    AgeLimit = [int]$values[2]
                    WantPages = [int]$values[3]
                    Exists = $true
                }
            }
        }
        
        return @{ Exists = $false }
    } catch {
        Write-Log "Failed to get dentry cache info: $($_.Exception.Message)" "ERROR"
        return @{ Exists = $false }
    }
}

function Optimize-Overlay2 {
    Write-ColorOutput "=== Overlay2 Optimization ===" $Blue
    Write-Log "Starting overlay2 optimization" "INFO"
    
    try {
        # Clean up unused layers
        Write-ColorOutput "Cleaning up unused layers..." $Yellow
        docker image prune -f 2>$null
        Write-Log "Cleaned up unused layers" "INFO"
        
        # Clean up build cache
        Write-ColorOutput "Cleaning up build cache..." $Yellow
        docker builder prune -f 2>$null
        Write-Log "Cleaned up build cache" "INFO"
        
        # Clean up unused volumes
        Write-ColorOutput "Cleaning up unused volumes..." $Yellow
        docker volume prune -f 2>$null
        Write-Log "Cleaned up unused volumes" "INFO"
        
        Write-Log "Overlay2 optimization completed" "INFO"
    } catch {
        Write-Log "Failed to optimize overlay2: $($_.Exception.Message)" "ERROR"
    }
}

function Show-InodeReport {
    Write-ColorOutput "=== Inode and Overlay2 Report ===" $Blue
    Write-ColorOutput "Generated at: $(Get-Date)" $Green
    
    # Inode usage
    Write-ColorOutput "`n=== Inode Usage ===" $Cyan
    $inodeUsage = Get-InodeUsage
    foreach ($usage in $inodeUsage) {
        $color = if ($usage.UsePercent -is [string] -and $usage.UsePercent -ne "N/A") {
            $percent = [int]($usage.UsePercent -replace '%', '')
            if ($percent -gt $InodeThresholdPercent) { $Red } else { $Green }
        } else { $Yellow }
        
        Write-ColorOutput "$($usage.Filesystem) : $($usage.UsePercent) used ($($usage.Used)/$($usage.Inodes) inodes)" $color
    }
    
    # Docker overlay2 info
    Write-ColorOutput "`n=== Docker Overlay2 Info ===" $Cyan
    $overlay2Info = Get-DockerOverlay2Info
    if ($overlay2Info.Exists) {
        Write-ColorOutput "Path: $($overlay2Info.Path)" $Reset
        Write-ColorOutput "Size: $($overlay2Info.SizeMB)MB" $Reset
        Write-ColorOutput "File Count: $($overlay2Info.FileCount)" $Reset
    } else {
        Write-ColorOutput "Docker overlay2 not found or not accessible" $Yellow
    }
    
    # Docker layer info
    Write-ColorOutput "`n=== Docker Layer Info ===" $Cyan
    $layerInfo = Get-DockerLayerInfo
    if ($layerInfo.Count -gt 0) {
        $layerInfo | Select-Object -First 10 | ForEach-Object {
            Write-ColorOutput "$($_.Image) : $($_.Size) (created: $($_.Created))" $Reset
        }
        if ($layerInfo.Count -gt 10) {
            Write-ColorOutput "... and $($layerInfo.Count - 10) more images" $Yellow
        }
    } else {
        Write-ColorOutput "No Docker images found" $Yellow
    }
    
    # Container layer usage
    Write-ColorOutput "`n=== Container Layer Usage ===" $Cyan
    $containerUsage = Get-DockerContainerLayerUsage
    if ($containerUsage.Count -gt 0) {
        $containerUsage | ForEach-Object {
            Write-ColorOutput "$($_.Name) ($($_.Status)) : $($_.LayerSize)" $Reset
        }
    } else {
        Write-ColorOutput "No containers found" $Yellow
    }
    
    # Dentry cache info
    Write-ColorOutput "`n=== Dentry Cache Info ===" $Cyan
    $dentryInfo = Get-DentryCacheInfo
    if ($dentryInfo.Exists) {
        Write-ColorOutput "Dentry entries: $($dentryInfo.NrDentry)" $Reset
        Write-ColorOutput "Unused dentries: $($dentryInfo.UnusedDentry)" $Reset
        Write-ColorOutput "Age limit: $($dentryInfo.AgeLimit)" $Reset
        Write-ColorOutput "Want pages: $($dentryInfo.WantPages)" $Reset
    } else {
        Write-ColorOutput "Dentry cache info not available" $Yellow
    }
}

function Start-InodeCheck {
    Write-ColorOutput "=== Inode and Overlay2 Check ===" $Blue
    Write-Log "Starting inode and overlay2 check" "INFO"
    
    $alerts = @()
    
    # Check inode usage
    $inodeUsage = Get-InodeUsage
    $inodeAlerts = Test-InodeThreshold -InodeUsage $inodeUsage -ThresholdPercent $InodeThresholdPercent
    $alerts += $inodeAlerts
    
    # Check overlay2 size
    $overlay2Info = Get-DockerOverlay2Info
    $overlay2Alerts = Test-Overlay2Size -Overlay2Info $overlay2Info -ThresholdMB $DentryThresholdMB
    $alerts += $overlay2Alerts
    
    # Send alerts
    if ($alerts.Count -gt 0) {
        foreach ($alert in $alerts) {
            Write-Log "ALERT: $alert" "WARN"
            Write-ColorOutput "🚨 ALERT: $alert" $Yellow
        }
    } else {
        Write-Log "No inode or overlay2 alerts triggered" "INFO"
    }
    
    Write-Log "Inode and overlay2 check completed" "INFO"
    return $alerts
}

# Main execution
if ($Check) {
    Start-InodeCheck
} elseif ($Report) {
    Show-InodeReport
} elseif ($Alert) {
    $alerts = Start-InodeCheck
    if ($alerts.Count -gt 0) {
        exit 1
    } else {
        exit 0
    }
} else {
    Write-ColorOutput "Inode and Overlay2 Monitor" $Blue
    Write-ColorOutput "Usage:" $Yellow
    Write-ColorOutput "  .\inode-monitor.ps1 -Check                    # Run monitoring check" $Reset
    Write-ColorOutput "  .\inode-monitor.ps1 -Report                   # Show detailed report" $Reset
    Write-ColorOutput "  .\inode-monitor.ps1 -Alert                    # Check and exit with error code if alerts" $Reset
    Write-ColorOutput "  .\inode-monitor.ps1 -InodeThresholdPercent 90 # Set inode threshold (default: 80%)" $Reset
    Write-ColorOutput "  .\inode-monitor.ps1 -DentryThresholdMB 200    # Set dentry threshold (default: 100MB)" $Reset
    Write-ColorOutput ""
    Write-ColorOutput "Examples:" $Yellow
    Write-ColorOutput "  .\inode-monitor.ps1 -Check                    # Run check and log results" $Reset
    Write-ColorOutput "  .\inode-monitor.ps1 -Report                   # Show comprehensive report" $Reset
    Write-ColorOutput "  .\inode-monitor.ps1 -Alert -InodeThresholdPercent 90  # Alert if inode > 90% used" $Reset
}
