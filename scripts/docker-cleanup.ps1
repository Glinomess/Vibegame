# Docker System Cleanup Script for Windows
# Cleans up dangling images, unused networks, volumes, and containers

param(
    [switch]$Force,
    [switch]$DryRun,
    [switch]$LogsOnly,
    [switch]$ImagesOnly,
    [switch]$VolumesOnly,
    [switch]$All
)

# Colors for output
$Red = "`e[31m"
$Green = "`e[32m"
$Yellow = "`e[33m"
$Blue = "`e[34m"
$Reset = "`e[0m"

function Write-ColorOutput {
    param([string]$Message, [string]$Color = $Reset)
    Write-Host "$Color$Message$Reset"
}

function Get-DockerDiskUsage {
    Write-ColorOutput "`n=== Docker Disk Usage ===" $Blue
    docker system df
}

function Get-ContainerLogSizes {
    Write-ColorOutput "`n=== Container Log Sizes ===" $Blue
    $containers = docker ps -a --format "table {{.ID}}\t{{.Names}}\t{{.Status}}"
    Write-Host $containers
    
    Write-ColorOutput "`n=== Large Log Files ===" $Yellow
    $logFiles = Get-ChildItem -Path "C:\ProgramData\docker\containers" -Recurse -Filter "*-json.log" | 
        Where-Object { $_.Length -gt 10MB } | 
        Sort-Object Length -Descending | 
        Select-Object Name, @{Name="Size(MB)";Expression={[math]::Round($_.Length/1MB,2)}}, FullName
    
    if ($logFiles) {
        $logFiles | Format-Table -AutoSize
    } else {
        Write-ColorOutput "No large log files found" $Green
    }
}

function Clear-ContainerLogs {
    param([switch]$AllContainers)
    
    Write-ColorOutput "`n=== Clearing Container Logs ===" $Yellow
    
    if ($AllContainers) {
        # Clear logs for all containers
        $containers = docker ps -a -q
        foreach ($container in $containers) {
            $containerName = docker inspect --format='{{.Name}}' $container
            Write-ColorOutput "Clearing logs for container: $containerName" $Yellow
            
            # Truncate log file
            $logPath = "C:\ProgramData\docker\containers\$container\$container-json.log"
            if (Test-Path $logPath) {
                Clear-Content $logPath
                Write-ColorOutput "✓ Cleared logs for $containerName" $Green
            }
        }
    } else {
        # Clear logs for running containers only
        $runningContainers = docker ps -q
        foreach ($container in $runningContainers) {
            $containerName = docker inspect --format='{{.Name}}' $container
            Write-ColorOutput "Clearing logs for running container: $containerName" $Yellow
            
            # Truncate log file
            $logPath = "C:\ProgramData\docker\containers\$container\$container-json.log"
            if (Test-Path $logPath) {
                Clear-Content $logPath
                Write-ColorOutput "✓ Cleared logs for $containerName" $Green
            }
        }
    }
}

function Remove-DockerSystem {
    param([switch]$DryRun)
    
    Write-ColorOutput "`n=== Docker System Cleanup ===" $Blue
    
    if ($DryRun) {
        Write-ColorOutput "DRY RUN - Would remove:" $Yellow
        docker system df
        return
    }
    
    # Remove unused containers, networks, images, and build cache
    Write-ColorOutput "Removing unused containers, networks, images, and build cache..." $Yellow
    docker system prune -af
    
    # Remove unused volumes
    Write-ColorOutput "Removing unused volumes..." $Yellow
    docker volume prune -f
    
    # Remove unused networks
    Write-ColorOutput "Removing unused networks..." $Yellow
    docker network prune -f
}

function Remove-DockerImages {
    param([switch]$DryRun)
    
    Write-ColorOutput "`n=== Docker Images Cleanup ===" $Blue
    
    if ($DryRun) {
        Write-ColorOutput "DRY RUN - Would remove:" $Yellow
        docker images --filter "dangling=true"
        return
    }
    
    # Remove dangling images
    Write-ColorOutput "Removing dangling images..." $Yellow
    docker image prune -f
    
    # Remove unused images (not just dangling)
    Write-ColorOutput "Removing unused images..." $Yellow
    docker image prune -a -f
}

function Remove-DockerVolumes {
    param([switch]$DryRun)
    
    Write-ColorOutput "`n=== Docker Volumes Cleanup ===" $Blue
    
    if ($DryRun) {
        Write-ColorOutput "DRY RUN - Would remove:" $Yellow
        docker volume ls -f dangling=true
        return
    }
    
    # Remove unused volumes
    Write-ColorOutput "Removing unused volumes..." $Yellow
    docker volume prune -f
}

function Start-Cleanup {
    Write-ColorOutput "=== Docker Cleanup Script ===" $Blue
    Write-ColorOutput "Started at: $(Get-Date)" $Green
    
    # Show current disk usage
    Get-DockerDiskUsage
    
    # Show log sizes
    Get-ContainerLogSizes
    
    if ($DryRun) {
        Write-ColorOutput "`n=== DRY RUN MODE ===" $Yellow
        Write-ColorOutput "No changes will be made" $Yellow
    }
    
    # Perform cleanup based on parameters
    if ($LogsOnly) {
        Clear-ContainerLogs -AllContainers
    } elseif ($ImagesOnly) {
        Remove-DockerImages -DryRun:$DryRun
    } elseif ($VolumesOnly) {
        Remove-DockerVolumes -DryRun:$DryRun
    } elseif ($All) {
        Clear-ContainerLogs -AllContainers
        Remove-DockerSystem -DryRun:$DryRun
        Remove-DockerImages -DryRun:$DryRun
        Remove-DockerVolumes -DryRun:$DryRun
    } else {
        # Default cleanup
        Clear-ContainerLogs
        Remove-DockerSystem -DryRun:$DryRun
    }
    
    # Show final disk usage
    Write-ColorOutput "`n=== Final Disk Usage ===" $Blue
    Get-DockerDiskUsage
    
    Write-ColorOutput "`nCleanup completed at: $(Get-Date)" $Green
}

# Main execution
if ($Force -or $All) {
    Start-Cleanup
} else {
    Write-ColorOutput "Docker Cleanup Script" $Blue
    Write-ColorOutput "Usage:" $Yellow
    Write-ColorOutput "  .\docker-cleanup.ps1 -All          # Full cleanup (logs + system + images + volumes)" $Reset
    Write-ColorOutput "  .\docker-cleanup.ps1 -LogsOnly     # Clear container logs only" $Reset
    Write-ColorOutput "  .\docker-cleanup.ps1 -ImagesOnly   # Remove unused images only" $Reset
    Write-ColorOutput "  .\docker-cleanup.ps1 -VolumesOnly  # Remove unused volumes only" $Reset
    Write-ColorOutput "  .\docker-cleanup.ps1 -DryRun       # Show what would be removed" $Reset
    Write-ColorOutput "  .\docker-cleanup.ps1 -Force        # Run default cleanup" $Reset
    Write-ColorOutput ""
    Write-ColorOutput "Add -DryRun to any command to see what would be removed without making changes" $Yellow
}
