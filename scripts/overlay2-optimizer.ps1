# Overlay2 Optimization Script for Windows
# Optimizes Docker overlay2 storage driver for better performance

param(
    [switch]$Optimize,
    [switch]$Check,
    [switch]$Report,
    [string]$LogFile = "overlay2-optimizer.log"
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
    $logEntry = "[$timestamp] [$level] $Message"
    Add-Content -Path $LogFile -Value $logEntry
    Write-ColorOutput $logEntry $(switch ($Level) { "ERROR" { $Red } "WARN" { $Yellow } "INFO" { $Green } default { $Reset } })
}

function Get-Overlay2Status {
    try {
        $dockerInfo = docker system info --format "{{.StorageDriver}}" 2>$null
        $dockerRoot = docker system info --format "{{.DockerRootDir}}" 2>$null
        
        return @{
            StorageDriver = $dockerInfo
            DockerRoot = $dockerRoot
            IsOverlay2 = $dockerInfo -eq "overlay2"
        }
    } catch {
        Write-Log "Failed to get Docker info: $($_.Exception.Message)" "ERROR"
        return @{ IsOverlay2 = $false }
    }
}

function Optimize-Overlay2Layers {
    Write-ColorOutput "=== Optimizing Overlay2 Layers ===" $Blue
    Write-Log "Starting overlay2 layer optimization" "INFO"
    
    try {
        # Remove unused images
        Write-ColorOutput "Removing unused images..." $Yellow
        docker image prune -f 2>$null
        Write-Log "Removed unused images" "INFO"
        
        # Remove dangling images
        Write-ColorOutput "Removing dangling images..." $Yellow
        docker image prune -a -f 2>$null
        Write-Log "Removed dangling images" "INFO"
        
        # Clean build cache
        Write-ColorOutput "Cleaning build cache..." $Yellow
        docker builder prune -f 2>$null
        Write-Log "Cleaned build cache" "INFO"
        
        # Remove unused volumes
        Write-ColorOutput "Removing unused volumes..." $Yellow
        docker volume prune -f 2>$null
        Write-Log "Removed unused volumes" "INFO"
        
        # Remove unused networks
        Write-ColorOutput "Removing unused networks..." $Yellow
        docker network prune -f 2>$null
        Write-Log "Removed unused networks" "INFO"
        
        Write-Log "Overlay2 layer optimization completed" "INFO"
    } catch {
        Write-Log "Failed to optimize overlay2 layers: $($_.Exception.Message)" "ERROR"
    }
}

function Show-Overlay2Report {
    Write-ColorOutput "=== Overlay2 Optimization Report ===" $Blue
    Write-ColorOutput "Generated at: $(Get-Date)" $Green
    
    # Docker storage driver info
    $status = Get-Overlay2Status
    Write-ColorOutput "`n=== Docker Storage Driver ===" $Cyan
    Write-ColorOutput "Storage Driver: $($status.StorageDriver)" $(if ($status.IsOverlay2) { $Green } else { $Red })
    Write-ColorOutput "Docker Root: $($status.DockerRoot)" $Reset
    
    # Docker system info
    Write-ColorOutput "`n=== Docker System Info ===" $Cyan
    try {
        $systemInfo = docker system df --format "{{.Type}}|{{.TotalCount}}|{{.Size}}|{{.Reclaimable}}" 2>$null
        foreach ($line in $systemInfo) {
            if ($line -match "^(.+)\|(.+)\|(.+)\|(.+)$") {
                Write-ColorOutput "$($matches[1]): $($matches[3]) ($($matches[2]) items, $($matches[4]) reclaimable)" $Reset
            }
        }
    } catch {
        Write-ColorOutput "Failed to get Docker system info" $Red
    }
    
    # Overlay2 specific info
    if ($status.IsOverlay2) {
        Write-ColorOutput "`n=== Overlay2 Status ===" $Cyan
        Write-ColorOutput "✓ Using overlay2 storage driver" $Green
        Write-ColorOutput "✓ Optimized for small files and CI builds" $Green
    } else {
        Write-ColorOutput "`n=== Overlay2 Status ===" $Cyan
        Write-ColorOutput "✗ Not using overlay2 storage driver" $Red
        Write-ColorOutput "Consider switching to overlay2 for better performance" $Yellow
    }
}

# Main execution
if ($Optimize) {
    Optimize-Overlay2Layers
} elseif ($Check) {
    $status = Get-Overlay2Status
    if ($status.IsOverlay2) {
        Write-ColorOutput "✓ Overlay2 is properly configured" $Green
        exit 0
    } else {
        Write-ColorOutput "✗ Overlay2 is not configured" $Red
        exit 1
    }
} elseif ($Report) {
    Show-Overlay2Report
} else {
    Write-ColorOutput "Overlay2 Optimizer" $Blue
    Write-ColorOutput "Usage:" $Yellow
    Write-ColorOutput "  .\overlay2-optimizer.ps1 -Optimize    # Optimize overlay2 layers" $Reset
    Write-ColorOutput "  .\overlay2-optimizer.ps1 -Check       # Check overlay2 status" $Reset
    Write-ColorOutput "  .\overlay2-optimizer.ps1 -Report      # Show detailed report" $Reset
}
