# CI/CD Docker Cleanup Script for Windows
# Automated cleanup for CI/CD pipelines

param(
    [switch]$PreBuild,
    [switch]$PostBuild,
    [switch]$PreDeploy,
    [switch]$PostDeploy,
    [switch]$Emergency,
    [string]$LogFile = "ci-cleanup.log",
    [switch]$Verbose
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
    if ($Verbose) {
        Write-ColorOutput $logEntry $(switch ($Level) { "ERROR" { $Red } "WARN" { $Yellow } "INFO" { $Green } default { $Reset } })
    }
}

function Test-DockerAvailable {
    try {
        $null = docker --version
        return $true
    } catch {
        Write-Log "Docker is not available: $($_.Exception.Message)" "ERROR"
        return $false
    }
}

function Get-DockerDiskUsage {
    try {
        $dfOutput = docker system df --format "{{.Type}}|{{.TotalCount}}|{{.Size}}|{{.Reclaimable}}"
        return $dfOutput
    } catch {
        Write-Log "Failed to get Docker disk usage: $($_.Exception.Message)" "ERROR"
        return $null
    }
}

function Start-PreBuildCleanup {
    Write-ColorOutput "=== Pre-Build Cleanup ===" $Blue
    Write-Log "Starting pre-build cleanup" "INFO"
    
    if (-not (Test-DockerAvailable)) {
        Write-Log "Docker not available, skipping cleanup" "WARN"
        return
    }
    
    # Clean up dangling images and build cache
    Write-ColorOutput "Cleaning up dangling images and build cache..." $Yellow
    try {
        docker image prune -f
        Write-Log "Cleaned up dangling images" "INFO"
    } catch {
        Write-Log "Failed to clean dangling images: $($_.Exception.Message)" "ERROR"
    }
    
    # Clean up build cache
    try {
        docker builder prune -f
        Write-Log "Cleaned up build cache" "INFO"
    } catch {
        Write-Log "Failed to clean build cache: $($_.Exception.Message)" "ERROR"
    }
    
    # Show disk usage after cleanup
    $diskUsage = Get-DockerDiskUsage
    if ($diskUsage) {
        Write-ColorOutput "Docker disk usage after pre-build cleanup:" $Cyan
        $diskUsage | ForEach-Object { Write-ColorOutput "  $_" $Reset }
    }
    
    Write-Log "Pre-build cleanup completed" "INFO"
}

function Start-PostBuildCleanup {
    Write-ColorOutput "=== Post-Build Cleanup ===" $Blue
    Write-Log "Starting post-build cleanup" "INFO"
    
    if (-not (Test-DockerAvailable)) {
        Write-Log "Docker not available, skipping cleanup" "WARN"
        return
    }
    
    # Clean up intermediate build layers
    Write-ColorOutput "Cleaning up intermediate build layers..." $Yellow
    try {
        docker image prune -f
        Write-Log "Cleaned up intermediate images" "INFO"
    } catch {
        Write-Log "Failed to clean intermediate images: $($_.Exception.Message)" "ERROR"
    }
    
    # Clean up build cache
    try {
        docker builder prune -f
        Write-Log "Cleaned up build cache" "INFO"
    } catch {
        Write-Log "Failed to clean build cache: $($_.Exception.Message)" "ERROR"
    }
    
    # Clean up unused networks
    try {
        docker network prune -f
        Write-Log "Cleaned up unused networks" "INFO"
    } catch {
        Write-Log "Failed to clean unused networks: $($_.Exception.Message)" "ERROR"
    }
    
    Write-Log "Post-build cleanup completed" "INFO"
}

function Start-PreDeployCleanup {
    Write-ColorOutput "=== Pre-Deploy Cleanup ===" $Blue
    Write-Log "Starting pre-deploy cleanup" "INFO"
    
    if (-not (Test-DockerAvailable)) {
        Write-Log "Docker not available, skipping cleanup" "WARN"
        return
    }
    
    # Stop and remove old containers
    Write-ColorOutput "Stopping and removing old containers..." $Yellow
    try {
        $oldContainers = docker ps -a --filter "status=exited" -q
        if ($oldContainers) {
            docker rm $oldContainers
            Write-Log "Removed $($oldContainers.Count) old containers" "INFO"
        }
    } catch {
        Write-Log "Failed to remove old containers: $($_.Exception.Message)" "ERROR"
    }
    
    # Clean up old images (keep last 3 versions)
    Write-ColorOutput "Cleaning up old images..." $Yellow
    try {
        $images = docker images --format "{{.Repository}}:{{.Tag}}|{{.CreatedAt}}" | Sort-Object
        $groupedImages = $images | Group-Object { ($_ -split '\|')[0] -replace ':\d+$', '' }
        
        foreach ($group in $groupedImages) {
            $imageVersions = $group.Group | Sort-Object { ($_ -split '\|')[1] } -Descending
            if ($imageVersions.Count -gt 3) {
                $toRemove = $imageVersions | Select-Object -Skip 3
                foreach ($image in $toRemove) {
                    $imageName = ($image -split '\|')[0]
                    docker rmi $imageName -f
                    Write-Log "Removed old image: $imageName" "INFO"
                }
            }
        }
    } catch {
        Write-Log "Failed to clean old images: $($_.Exception.Message)" "ERROR"
    }
    
    # Clean up unused volumes
    try {
        docker volume prune -f
        Write-Log "Cleaned up unused volumes" "INFO"
    } catch {
        Write-Log "Failed to clean unused volumes: $($_.Exception.Message)" "ERROR"
    }
    
    Write-Log "Pre-deploy cleanup completed" "INFO"
}

function Start-PostDeployCleanup {
    Write-ColorOutput "=== Post-Deploy Cleanup ===" $Blue
    Write-Log "Starting post-deploy cleanup" "INFO"
    
    if (-not (Test-DockerAvailable)) {
        Write-Log "Docker not available, skipping cleanup" "WARN"
        return
    }
    
    # Clean up dangling images
    Write-ColorOutput "Cleaning up dangling images..." $Yellow
    try {
        docker image prune -f
        Write-Log "Cleaned up dangling images" "INFO"
    } catch {
        Write-Log "Failed to clean dangling images: $($_.Exception.Message)" "ERROR"
    }
    
    # Clean up build cache
    try {
        docker builder prune -f
        Write-Log "Cleaned up build cache" "INFO"
    } catch {
        Write-Log "Failed to clean build cache: $($_.Exception.Message)" "ERROR"
    }
    
    # Clean up unused networks
    try {
        docker network prune -f
        Write-Log "Cleaned up unused networks" "INFO"
    } catch {
        Write-Log "Failed to clean unused networks: $($_.Exception.Message)" "ERROR"
    }
    
    # Show final disk usage
    $diskUsage = Get-DockerDiskUsage
    if ($diskUsage) {
        Write-ColorOutput "Docker disk usage after post-deploy cleanup:" $Cyan
        $diskUsage | ForEach-Object { Write-ColorOutput "  $_" $Reset }
    }
    
    Write-Log "Post-deploy cleanup completed" "INFO"
}

function Start-EmergencyCleanup {
    Write-ColorOutput "=== Emergency Cleanup ===" $Red
    Write-Log "Starting emergency cleanup" "WARN"
    
    if (-not (Test-DockerAvailable)) {
        Write-Log "Docker not available, skipping cleanup" "WARN"
        return
    }
    
    # Stop all containers
    Write-ColorOutput "Stopping all containers..." $Yellow
    try {
        docker stop $(docker ps -q) 2>$null
        Write-Log "Stopped all containers" "INFO"
    } catch {
        Write-Log "Failed to stop containers: $($_.Exception.Message)" "ERROR"
    }
    
    # Remove all containers
    Write-ColorOutput "Removing all containers..." $Yellow
    try {
        docker rm $(docker ps -a -q) 2>$null
        Write-Log "Removed all containers" "INFO"
    } catch {
        Write-Log "Failed to remove containers: $($_.Exception.Message)" "ERROR"
    }
    
    # Remove all images
    Write-ColorOutput "Removing all images..." $Yellow
    try {
        docker rmi $(docker images -q) -f 2>$null
        Write-Log "Removed all images" "INFO"
    } catch {
        Write-Log "Failed to remove images: $($_.Exception.Message)" "ERROR"
    }
    
    # Remove all volumes
    Write-ColorOutput "Removing all volumes..." $Yellow
    try {
        docker volume rm $(docker volume ls -q) 2>$null
        Write-Log "Removed all volumes" "INFO"
    } catch {
        Write-Log "Failed to remove volumes: $($_.Exception.Message)" "ERROR"
    }
    
    # Remove all networks
    Write-ColorOutput "Removing all networks..." $Yellow
    try {
        docker network rm $(docker network ls -q) 2>$null
        Write-Log "Removed all networks" "INFO"
    } catch {
        Write-Log "Failed to remove networks: $($_.Exception.Message)" "ERROR"
    }
    
    # System prune
    Write-ColorOutput "Running system prune..." $Yellow
    try {
        docker system prune -af --volumes
        Write-Log "Completed system prune" "INFO"
    } catch {
        Write-Log "Failed to run system prune: $($_.Exception.Message)" "ERROR"
    }
    
    Write-Log "Emergency cleanup completed" "WARN"
}

function Show-CleanupSummary {
    Write-ColorOutput "`n=== Cleanup Summary ===" $Blue
    Write-ColorOutput "Log file: $LogFile" $Cyan
    
    if (Test-Path $LogFile) {
        $logContent = Get-Content $LogFile -Tail 20
        Write-ColorOutput "Recent log entries:" $Yellow
        $logContent | ForEach-Object { Write-ColorOutput "  $_" $Reset }
    }
    
    # Show current Docker disk usage
    if (Test-DockerAvailable) {
        $diskUsage = Get-DockerDiskUsage
        if ($diskUsage) {
            Write-ColorOutput "`nCurrent Docker disk usage:" $Cyan
            $diskUsage | ForEach-Object { Write-ColorOutput "  $_" $Reset }
        }
    }
}

# Main execution
if ($PreBuild) {
    Start-PreBuildCleanup
} elseif ($PostBuild) {
    Start-PostBuildCleanup
} elseif ($PreDeploy) {
    Start-PreDeployCleanup
} elseif ($PostDeploy) {
    Start-PostDeployCleanup
} elseif ($Emergency) {
    Start-EmergencyCleanup
} else {
    Write-ColorOutput "CI/CD Docker Cleanup Script" $Blue
    Write-ColorOutput "Usage:" $Yellow
    Write-ColorOutput "  .\ci-cleanup.ps1 -PreBuild     # Cleanup before build" $Reset
    Write-ColorOutput "  .\ci-cleanup.ps1 -PostBuild    # Cleanup after build" $Reset
    Write-ColorOutput "  .\ci-cleanup.ps1 -PreDeploy    # Cleanup before deployment" $Reset
    Write-ColorOutput "  .\ci-cleanup.ps1 -PostDeploy   # Cleanup after deployment" $Reset
    Write-ColorOutput "  .\ci-cleanup.ps1 -Emergency    # Emergency cleanup (removes everything)" $Reset
    Write-ColorOutput "  .\ci-cleanup.ps1 -Verbose      # Show detailed output" $Reset
    Write-ColorOutput ""
    Write-ColorOutput "Examples:" $Yellow
    Write-ColorOutput "  .\ci-cleanup.ps1 -PreBuild -Verbose    # Pre-build cleanup with details" $Reset
    Write-ColorOutput "  .\ci-cleanup.ps1 -PostDeploy           # Post-deployment cleanup" $Reset
    Write-ColorOutput "  .\ci-cleanup.ps1 -Emergency            # Emergency cleanup" $Reset
    exit 0
}

Show-CleanupSummary
