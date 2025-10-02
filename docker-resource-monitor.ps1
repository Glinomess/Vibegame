# Docker Resource Monitor with Limits
# Мониторинг использования ресурсов Docker контейнерами с проверкой лимитов

param(
    [switch]$Detailed = $false,
    [switch]$Watch = $false,
    [int]$Interval = 5
)

function Get-ContainerLimits {
    param([string]$ContainerName)
    
    $inspect = docker inspect $ContainerName --format '{{json .}}' | ConvertFrom-Json
    
    $limits = @{
        Memory = $inspect.HostConfig.Memory
        MemorySwap = $inspect.HostConfig.MemorySwap
        MemoryReservation = $inspect.HostConfig.MemoryReservation
        CpuQuota = $inspect.HostConfig.CpuQuota
        CpuPeriod = $inspect.HostConfig.CpuPeriod
        PidsLimit = $inspect.HostConfig.PidsLimit
        OomKillDisable = $inspect.HostConfig.OomKillDisable
    }
    
    return $limits
}

function Format-Bytes {
    param([long]$Bytes)
    
    if ($Bytes -eq 0) { return "0 B" }
    if ($Bytes -lt 1KB) { return "$Bytes B" }
    if ($Bytes -lt 1MB) { return [math]::Round($Bytes / 1KB, 2).ToString() + " KB" }
    if ($Bytes -lt 1GB) { return [math]::Round($Bytes / 1MB, 2).ToString() + " MB" }
    if ($Bytes -lt 1TB) { return [math]::Round($Bytes / 1GB, 2).ToString() + " GB" }
    return [math]::Round($Bytes / 1TB, 2).ToString() + " TB"
}

function Show-ResourceMonitor {
    Clear-Host
    Write-Host "=== Docker Resource Usage Monitor with Limits ===" -ForegroundColor Green
    Write-Host "Timestamp: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')" -ForegroundColor Gray
    Write-Host ""

    # Получаем информацию о контейнерах
    $containers = docker ps --format "{{.Names}}"
    
    if ($containers) {
        Write-Host "Running Containers:" -ForegroundColor Yellow
        docker ps --format "table {{.Names}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}"
        Write-Host ""

        # Получаем статистику использования ресурсов
        Write-Host "Resource Usage Statistics:" -ForegroundColor Yellow
        $stats = docker stats --no-stream --format "{{.Container}}|{{.CPUPerc}}|{{.MemUsage}}|{{.MemPerc}}|{{.NetIO}}|{{.BlockIO}}|{{.PIDs}}"
        
        Write-Host ("{0,-20} {1,-8} {2,-15} {3,-8} {4,-12} {5,-12} {6,-8}" -f "CONTAINER", "CPU%", "MEM USAGE", "MEM%", "NET I/O", "BLOCK I/O", "PIDs")
        Write-Host ("-" * 80)
        
        foreach ($stat in $stats) {
            $parts = $stat -split '\|'
            if ($parts.Length -ge 7) {
                $container = $parts[0]
                $cpu = $parts[1]
                $memUsage = $parts[2]
                $memPerc = $parts[3]
                $netIO = $parts[4]
                $blockIO = $parts[5]
                $pids = $parts[6]
                
                # Определяем цвет на основе использования ресурсов
                $cpuColor = if ([double]($cpu -replace '%', '') -gt 80) { "Red" } elseif ([double]($cpu -replace '%', '') -gt 50) { "Yellow" } else { "White" }
                $memColor = if ([double]($memPerc -replace '%', '') -gt 80) { "Red" } elseif ([double]($memPerc -replace '%', '') -gt 50) { "Yellow" } else { "White" }
                
                Write-Host ("{0,-20} {1,-8} {2,-15} {3,-8} {4,-12} {5,-12} {6,-8}" -f $container, $cpu, $memUsage, $memPerc, $netIO, $blockIO, $pids) -ForegroundColor $memColor
            }
        }
        Write-Host ""

        # Детальная информация о лимитах
        if ($Detailed) {
            Write-Host "Container Resource Limits:" -ForegroundColor Yellow
            Write-Host ("-" * 60)
            
            foreach ($container in $containers) {
                Write-Host "`nContainer: $container" -ForegroundColor Cyan
                $limits = Get-ContainerLimits -ContainerName $container
                
                Write-Host "  Memory Limit: $(if ($limits.Memory) { Format-Bytes $limits.Memory } else { 'Unlimited' })"
                Write-Host "  Memory Swap: $(if ($limits.MemorySwap) { Format-Bytes $limits.MemorySwap } else { 'Unlimited' })"
                Write-Host "  Memory Reservation: $(if ($limits.MemoryReservation) { Format-Bytes $limits.MemoryReservation } else { 'None' })"
                
                if ($limits.CpuQuota -and $limits.CpuPeriod) {
                    $cpuLimit = [math]::Round($limits.CpuQuota / $limits.CpuPeriod, 2)
                    Write-Host "  CPU Limit: $cpuLimit cores"
                } else {
                    Write-Host "  CPU Limit: Unlimited"
                }
                
                Write-Host "  PIDs Limit: $(if ($limits.PidsLimit) { $limits.PidsLimit } else { 'Unlimited' })"
                Write-Host "  OOM Kill Disabled: $($limits.OomKillDisable)"
            }
            Write-Host ""
        }
    } else {
        Write-Host "No running containers found." -ForegroundColor Yellow
        Write-Host ""
    }

    # Docker System Information
    Write-Host "Docker System Information:" -ForegroundColor Yellow
    docker system df
    Write-Host ""

    # Docker Log Configuration
    Write-Host "Docker Log Configuration:" -ForegroundColor Yellow
    docker info --format "Logging Driver: {{.LoggingDriver}}"
    Write-Host ""

    # Проверяем настройки логов
    Write-Host "Log File Locations:" -ForegroundColor Yellow
    $logPath = docker info --format "{{.DockerRootDir}}/containers"
    if (Test-Path $logPath) {
        $logFiles = Get-ChildItem $logPath -Recurse -Filter "*.log" | Select-Object Name, Length, LastWriteTime
        if ($logFiles) {
            $logFiles | Format-Table -AutoSize
        } else {
            Write-Host "No log files found"
        }
    } else {
        Write-Host "Log directory not accessible from Windows"
    }

    Write-Host ""
    Write-Host "=== End of Report ===" -ForegroundColor Green
    
    if ($Watch) {
        Write-Host "Press Ctrl+C to stop monitoring..." -ForegroundColor Gray
    }
}

# Основной цикл
if ($Watch) {
    try {
        while ($true) {
            Show-ResourceMonitor
            Start-Sleep -Seconds $Interval
        }
    }
    catch [System.Management.Automation.CommandInterruptException] {
        Write-Host "`nMonitoring stopped." -ForegroundColor Yellow
    }
} else {
    Show-ResourceMonitor
}

Write-Host "`nUsage Examples:" -ForegroundColor Green
Write-Host "  .\docker-resource-monitor.ps1                    # Basic monitoring"
Write-Host "  .\docker-resource-monitor.ps1 -Detailed          # Show resource limits"
Write-Host "  .\docker-resource-monitor.ps1 -Watch             # Continuous monitoring"
Write-Host "  .\docker-resource-monitor.ps1 -Watch -Interval 2 # Monitor every 2 seconds"
