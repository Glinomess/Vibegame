# Docker Daemon Optimizer for Windows
# Optimizes Docker daemon configuration for overlay2 and inode performance

param(
    [switch]$Optimize,
    [switch]$Check,
    [switch]$Report,
    [string]$LogFile = "docker-daemon-optimizer.log"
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
    Write-ColorOutput $logEntry $(switch ($Level) { "ERROR" { $Red } "WARN" { $Yellow } "INFO" { $Green } default { $Reset } )
}

function Get-DockerDaemonConfig {
    try {
        $dockerInfo = docker system info 2>$null
        return $dockerInfo
    } catch {
        Write-Log "Failed to get Docker daemon info: $($_.Exception.Message)" "ERROR"
        return $null
    }
}

function Test-DockerDaemonOptimization {
    $config = Get-DockerDaemonConfig
    if (-not $config) {
        return @{ Optimized = $false; Issues = @("Docker not available") }
    }
    
    $issues = @()
    $optimized = $true
    
    # Check storage driver
    if ($config -notmatch "Storage Driver: overlay2") {
        $issues += "Not using overlay2 storage driver"
        $optimized = $false
    }
    
    # Check log driver
    if ($config -notmatch "Logging Driver: json-file") {
        $issues += "Not using json-file logging driver"
        $optimized = $false
    }
    
    # Check for log rotation
    if ($config -notmatch "max-size") {
        $issues += "Log rotation not configured"
        $optimized = $false
    }
    
    return @{
        Optimized = $optimized
        Issues = $issues
        Config = $config
    }
}

function New-OptimizedDockerDaemonConfig {
    $config = @{
        "storage-driver" = "overlay2"
        "storage-opts" = @(
            "overlay2.override_kernel_check=true",
            "overlay2.size=20G"
        )
        "log-driver" = "json-file"
        "log-opts" = @{
            "max-size" = "5m"
            "max-file" = "2"
            "compress" = "true"
        }
        "default-ulimits" = @{
            "memlock" = @{
                "Hard" = -1
                "Name" = "memlock"
                "Soft" = -1
            }
            "nofile" = @{
                "Hard" = 65536
                "Name" = "nofile"
                "Soft" = 65536
            }
        }
        "default-shm-size" = "1g"
        "shutdown-timeout" = 15
        "live-restore" = $true
        "userland-proxy" = $false
        "ip-forward" = $true
        "ip-masq" = $true
        "iptables" = $true
        "ipv6" = $false
        "experimental" = $false
        "metrics-addr" = "127.0.0.1:9323"
        "insecure-registries" = @()
        "registry-mirrors" = @()
        "max-concurrent-downloads" = 3
        "max-concurrent-uploads" = 5
        "default-address-pools" = @(
            @{
                "base" = "172.17.0.0/12"
                "size" = 24
            }
        )
    }
    
    $configJson = $config | ConvertTo-Json -Depth 10
    $configFile = "docker-daemon-optimized.json"
    $configJson | Out-File -FilePath $configFile -Encoding UTF8
    Write-Log "Created optimized Docker daemon config: $configFile" "INFO"
    return $configFile
}

function Show-DockerDaemonReport {
    Write-ColorOutput "=== Docker Daemon Optimization Report ===" $Blue
    Write-ColorOutput "Generated at: $(Get-Date)" $Green
    
    $status = Test-DockerDaemonOptimization
    
    Write-ColorOutput "`n=== Current Configuration ===" $Cyan
    if ($status.Config) {
        $status.Config | ForEach-Object { Write-ColorOutput $_ $Reset }
    } else {
        Write-ColorOutput "Docker daemon not available" $Red
    }
    
    Write-ColorOutput "`n=== Optimization Status ===" $Cyan
    if ($status.Optimized) {
        Write-ColorOutput "✓ Docker daemon is optimized" $Green
    } else {
        Write-ColorOutput "✗ Docker daemon needs optimization" $Red
        Write-ColorOutput "Issues found:" $Yellow
        foreach ($issue in $status.Issues) {
            Write-ColorOutput "  - $issue" $Yellow
        }
    }
    
    Write-ColorOutput "`n=== Recommendations ===" $Cyan
    Write-ColorOutput "1. Use overlay2 storage driver for better performance" $Reset
    Write-ColorOutput "2. Configure log rotation to prevent disk space issues" $Reset
    Write-ColorOutput "3. Set appropriate ulimits for file descriptors" $Reset
    Write-ColorOutput "4. Enable live-restore for better container management" $Reset
    Write-ColorOutput "5. Configure shared memory size for applications" $Reset
}

function Start-DockerDaemonOptimization {
    Write-ColorOutput "=== Docker Daemon Optimization ===" $Blue
    Write-Log "Starting Docker daemon optimization" "INFO"
    
    # Create optimized configuration
    $configFile = New-OptimizedDockerDaemonConfig
    
    Write-ColorOutput "`n=== Optimization Complete ===" $Green
    Write-ColorOutput "Created optimized configuration: $configFile" $Cyan
    
    Write-ColorOutput "`n=== Next Steps ===" $Yellow
    Write-ColorOutput "1. Stop Docker Desktop" $Reset
    Write-ColorOutput "2. Copy the configuration to Docker daemon config location" $Reset
    Write-ColorOutput "3. Restart Docker Desktop" $Reset
    Write-ColorOutput "4. Verify the configuration with: docker system info" $Reset
    
    Write-ColorOutput "`n=== Configuration Location ===" $Cyan
    Write-ColorOutput "Windows: %USERPROFILE%\.docker\daemon.json" $Reset
    Write-ColorOutput "Or Docker Desktop Settings > Docker Engine" $Reset
    
    Write-Log "Docker daemon optimization completed" "INFO"
}

# Main execution
if ($Optimize) {
    Start-DockerDaemonOptimization
} elseif ($Check) {
    $status = Test-DockerDaemonOptimization
    if ($status.Optimized) {
        Write-ColorOutput "✓ Docker daemon is optimized" $Green
        exit 0
    } else {
        Write-ColorOutput "✗ Docker daemon needs optimization" $Red
        exit 1
    }
} elseif ($Report) {
    Show-DockerDaemonReport
} else {
    Write-ColorOutput "Docker Daemon Optimizer" $Blue
    Write-ColorOutput "Usage:" $Yellow
    Write-ColorOutput "  .\docker-daemon-optimizer.ps1 -Optimize    # Create optimized config" $Reset
    Write-ColorOutput "  .\docker-daemon-optimizer.ps1 -Check       # Check current config" $Reset
    Write-ColorOutput "  .\docker-daemon-optimizer.ps1 -Report      # Show detailed report" $Reset
}
