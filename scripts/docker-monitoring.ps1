# Docker Monitoring and Quick Diagnostics Script
# Provides comprehensive monitoring for Docker containers including stats, logs, OOM detection, and cgroup inspection

param(
    [string]$ContainerName = "",
    [switch]$Stats,
    [switch]$Logs,
    [switch]$OOM,
    [switch]$Memory,
    [switch]$CGroup,
    [switch]$CTop,
    [switch]$All
)

function Write-ColorOutput($ForegroundColor) {
    $fc = $host.UI.RawUI.ForegroundColor
    $host.UI.RawUI.ForegroundColor = $ForegroundColor
    if ($args) {
        Write-Output $args
    } else {
        $input | Write-Output
    }
    $host.UI.RawUI.ForegroundColor = $fc
}

function Show-Header($Title) {
    Write-ColorOutput Yellow "`n" + "="*60
    Write-ColorOutput Yellow " $Title"
    Write-ColorOutput Yellow "="*60
}

function Get-ContainerStats {
    Show-Header "DOCKER CONTAINER STATS"
    Write-ColorOutput Green "Getting real-time container statistics..."
    
    try {
        docker stats --no-stream --format "table {{.Container}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.MemPerc}}\t{{.NetIO}}\t{{.BlockIO}}\t{{.PIDs}}"
    } catch {
        Write-ColorOutput Red "Error getting container stats: $_"
    }
}

function Get-LogAnalysis {
    Show-Header "LOG SIZE ANALYSIS"
    Write-ColorOutput Green "Analyzing container log sizes (sorted by size)..."
    
    try {
        # Get container log directories and their sizes
        $logDirs = Get-ChildItem -Path "/var/lib/docker/containers" -Directory -ErrorAction SilentlyContinue
        if ($logDirs) {
            $logSizes = @()
            foreach ($dir in $logDirs) {
                $logFile = Join-Path $dir.FullName "*-json.log"
                if (Test-Path $logFile) {
                    $size = (Get-Item $logFile).Length
                    $logSizes += [PSCustomObject]@{
                        Container = $dir.Name
                        LogFile = $logFile
                        SizeMB = [math]::Round($size / 1MB, 2)
                    }
                }
            }
            $logSizes | Sort-Object SizeMB -Descending | Format-Table -AutoSize
        } else {
            Write-ColorOutput Yellow "Could not access Docker log directory. This may require elevated permissions."
        }
    } catch {
        Write-ColorOutput Red "Error analyzing logs: $_"
    }
}

function Get-OOMDetection {
    Show-Header "OUT OF MEMORY (OOM) DETECTION"
    Write-ColorOutput Green "Checking for OOM kills in kernel messages..."
    
    try {
        # Check for OOM kills in dmesg
        $oomMessages = dmesg | Select-String -Pattern "killed process|out of memory" -CaseSensitive:$false | Select-Object -Last 50
        if ($oomMessages) {
            Write-ColorOutput Red "Found OOM-related messages:"
            $oomMessages | ForEach-Object { Write-ColorOutput Red $_.Line }
        } else {
            Write-ColorOutput Green "No recent OOM kills detected."
        }
    } catch {
        Write-ColorOutput Red "Error checking OOM messages: $_"
        Write-ColorOutput Yellow "Note: This command may require elevated permissions on some systems."
    }
}

function Get-MemoryInfo {
    Show-Header "MEMORY AND SLAB INFORMATION"
    Write-ColorOutput Green "Checking system memory and kernel slabs..."
    
    try {
        # Show memory usage
        Write-ColorOutput Cyan "`nSystem Memory:"
        free -h
        
        # Show slab information if available
        Write-ColorOutput Cyan "`nKernel Slab Information (top consumers):"
        slabtop -o | Select-Object -First 20
    } catch {
        Write-ColorOutput Red "Error getting memory information: $_"
        Write-ColorOutput Yellow "Note: Some commands may require elevated permissions."
    }
}

function Get-CGroupInfo {
    Show-Header "CGROUP INSPECTION"
    
    if ([string]::IsNullOrEmpty($ContainerName)) {
        Write-ColorOutput Yellow "No container name specified. Available containers:"
        docker ps --format "table {{.Names}}\t{{.ID}}\t{{.Status}}"
        Write-ColorOutput Yellow "`nPlease specify a container name with -ContainerName parameter"
        return
    }
    
    try {
        Write-ColorOutput Green "Inspecting cgroup information for container: $ContainerName"
        
        # Get container ID
        $containerId = docker inspect --format '{{.Id}}' $ContainerName 2>$null
        if (-not $containerId) {
            Write-ColorOutput Red "Container '$ContainerName' not found or not running."
            return
        }
        
        Write-ColorOutput Cyan "Container ID: $containerId"
        
        # Find cgroup path
        $cgroupPath = "/sys/fs/cgroup"
        $memoryPath = Join-Path $cgroupPath "memory"
        
        # Try to find the container's cgroup
        $containerCgroup = Get-ChildItem -Path $memoryPath -Recurse -Directory | Where-Object { $_.Name -like "*$containerId*" } | Select-Object -First 1
        
        if ($containerCgroup) {
            Write-ColorOutput Cyan "`nCgroup path: $($containerCgroup.FullName)"
            
            # Check memory limits
            $memoryMax = Join-Path $containerCgroup.FullName "memory.max"
            $memoryCurrent = Join-Path $containerCgroup.FullName "memory.current"
            
            if (Test-Path $memoryMax) {
                $maxMem = Get-Content $memoryMax
                Write-ColorOutput Green "Memory limit: $maxMem bytes ($([math]::Round($maxMem / 1MB, 2)) MB)"
            }
            
            if (Test-Path $memoryCurrent) {
                $currentMem = Get-Content $memoryCurrent
                Write-ColorOutput Green "Current memory usage: $currentMem bytes ($([math]::Round($currentMem / 1MB, 2)) MB)"
            }
            
            # Show other relevant cgroup files
            Write-ColorOutput Cyan "`nOther cgroup information:"
            Get-ChildItem -Path $containerCgroup.FullName -File | Where-Object { $_.Name -like "memory.*" } | ForEach-Object {
                $content = Get-Content $_.FullName -ErrorAction SilentlyContinue
                if ($content) {
                    Write-ColorOutput White "$($_.Name): $content"
                }
            }
        } else {
            Write-ColorOutput Yellow "Could not find cgroup information for container. This may require elevated permissions."
        }
    } catch {
        Write-ColorOutput Red "Error inspecting cgroup: $_"
    }
}

function Start-CTop {
    Show-Header "CTOP CONTAINER MONITOR"
    Write-ColorOutput Green "Starting ctop for real-time container monitoring..."
    Write-ColorOutput Yellow "Press 'q' to quit ctop when done monitoring."
    
    try {
        docker run --rm -ti --name ctop --net host `
            -v /var/run/docker.sock:/var/run/docker.sock `
            quay.io/vektorlab/ctop:latest
    } catch {
        Write-ColorOutput Red "Error starting ctop: $_"
        Write-ColorOutput Yellow "Make sure Docker is running and you have permission to access the Docker socket."
    }
}

function Show-Usage {
    Write-ColorOutput Cyan "Docker Monitoring and Quick Diagnostics Script"
    Write-ColorOutput Cyan "Usage: .\docker-monitoring.ps1 [options]"
    Write-ColorOutput White "`nOptions:"
    Write-ColorOutput White "  -Stats              Show container statistics"
    Write-ColorOutput White "  -Logs               Analyze container log sizes"
    Write-ColorOutput White "  -OOM                Check for OOM kills"
    Write-ColorOutput White "  -Memory             Show memory and slab information"
    Write-ColorOutput White "  -CGroup             Inspect cgroup information (requires -ContainerName)"
    Write-ColorOutput White "  -CTop               Start ctop container monitor"
    Write-ColorOutput White "  -All                Run all monitoring checks"
    Write-ColorOutput White "  -ContainerName <name>  Specify container name for cgroup inspection"
    Write-ColorOutput White "`nExamples:"
    Write-ColorOutput White "  .\docker-monitoring.ps1 -All"
    Write-ColorOutput White "  .\docker-monitoring.ps1 -Stats -Memory"
    Write-ColorOutput White "  .\docker-monitoring.ps1 -CGroup -ContainerName app"
    Write-ColorOutput White "  .\docker-monitoring.ps1 -CTop"
}

# Main execution logic
if ($All -or (-not $Stats -and -not $Logs -and -not $OOM -and -not $Memory -and -not $CGroup -and -not $CTop)) {
    # Run all checks if -All is specified or no specific options are provided
    Get-ContainerStats
    Get-LogAnalysis
    Get-OOMDetection
    Get-MemoryInfo
    if (-not [string]::IsNullOrEmpty($ContainerName)) {
        Get-CGroupInfo
    }
    Write-ColorOutput Yellow "`nNote: Use -CTop to start real-time monitoring with ctop"
    Write-ColorOutput Yellow "Use -ContainerName <name> with -CGroup to inspect specific container cgroups"
} else {
    # Run only specified checks
    if ($Stats) { Get-ContainerStats }
    if ($Logs) { Get-LogAnalysis }
    if ($OOM) { Get-OOMDetection }
    if ($Memory) { Get-MemoryInfo }
    if ($CGroup) { Get-CGroupInfo }
    if ($CTop) { Start-CTop }
}

Write-ColorOutput Green "`nMonitoring complete!"
