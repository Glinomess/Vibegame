# Post-Release Enhanced Monitoring Script
# 48-hour enhanced monitoring with alerts and hotfix window

param(
    [int]$Duration = 48,  # Hours
    [string]$Environment = "production",
    [switch]$Verbose = $false
)

Write-Host "🔍 Starting Post-Release Enhanced Monitoring..." -ForegroundColor Green
Write-Host "⏰ Duration: $Duration hours" -ForegroundColor Cyan
Write-Host "🌐 Environment: $Environment" -ForegroundColor Cyan

# Check if we're in the right directory
if (-not (Test-Path "package.json")) {
    Write-Error "❌ Please run this script from the project root directory"
    exit 1
}

# Create monitoring log
$logFile = "monitoring-logs/post-release_$(Get-Date -Format 'yyyyMMdd_HHmmss').log"
New-Item -ItemType Directory -Path "monitoring-logs" -Force | Out-Null
$logStream = [System.IO.StreamWriter]::new($logFile)

function Write-Log {
    param([string]$Message, [string]$Color = "White")
    $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    $logMessage = "[$timestamp] $Message"
    Write-Host $logMessage -ForegroundColor $Color
    $logStream.WriteLine($logMessage)
    $logStream.Flush()
}

function Test-HealthEndpoint {
    param([string]$Url)
    try {
        $response = Invoke-RestMethod -Uri $Url -Method GET -TimeoutSec 5
        return $response.status -eq "ok"
    } catch {
        return $false
    }
}

function Test-ResponseTime {
    param([string]$Url)
    try {
        $stopwatch = [System.Diagnostics.Stopwatch]::StartNew()
        $response = Invoke-WebRequest -Uri $Url -Method GET -TimeoutSec 10
        $stopwatch.Stop()
        return $stopwatch.ElapsedMilliseconds
    } catch {
        return -1
    }
}

function Test-WebSocketConnection {
    param([string]$Url)
    try {
        # Simple WebSocket test - check if the endpoint is accessible
        $wsUrl = $Url -replace "http", "ws"
        $wsUrl = "$wsUrl/socket.io/"
        $response = Invoke-WebRequest -Uri $wsUrl -Method GET -TimeoutSec 5
        return $response.StatusCode -eq 200
    } catch {
        return $false
    }
}

function Send-Alert {
    param(
        [string]$Message,
        [string]$Severity = "WARNING"
    )
    
    $alertMessage = "[$Severity] $Message"
    Write-Log $alertMessage "Red"
    
    # Add your alerting logic here (Slack, email, PagerDuty, etc.)
    # Example:
    # Send-SlackMessage -Channel "#alerts" -Text $alertMessage
    # Send-Email -To "devops@erudit-battle.com" -Subject "Production Alert" -Body $alertMessage
}

function Test-CriticalEndpoints {
    $baseUrl = if ($Environment -eq "production") { "http://localhost:3000" } else { "http://localhost:3001" }
    $endpoints = @(
        "/api/health",
        "/api/status",
        "/",
        "/api/game/status"
    )
    
    $results = @{}
    
    foreach ($endpoint in $endpoints) {
        $url = "$baseUrl$endpoint"
        $isHealthy = Test-HealthEndpoint -Url $url
        $responseTime = Test-ResponseTime -Url $url
        
        $results[$endpoint] = @{
            Healthy = $isHealthy
            ResponseTime = $responseTime
            Timestamp = Get-Date
        }
        
        if (-not $isHealthy) {
            Send-Alert "Endpoint $endpoint is not responding" "CRITICAL"
        } elseif ($responseTime -gt 5000) {
            Send-Alert "Endpoint $endpoint response time is slow: $responseTime ms" "WARNING"
        }
    }
    
    return $results
}

function Test-DatabaseHealth {
    try {
        $dbContainer = if ($Environment -eq "production") { "erudit-postgres" } else { "erudit-postgres-staging" }
        $result = docker exec $dbContainer pg_isready -U erudit -d erudit 2>$null
        return $LASTEXITCODE -eq 0
    } catch {
        return $false
    }
}

function Test-RedisHealth {
    try {
        $redisContainer = if ($Environment -eq "production") { "erudit-redis" } else { "erudit-redis-staging" }
        $result = docker exec $redisContainer redis-cli ping 2>$null
        return $result -eq "PONG"
    } catch {
        return $false
    }
}

function Test-ContainerHealth {
    $composeFile = if ($Environment -eq "production") { "docker-compose.yml" } else { "docker-compose.staging.yml" }
    $containers = docker-compose -f $composeFile ps --format "table {{.Name}}\t{{.State}}\t{{.Status}}"
    
    $unhealthyContainers = @()
    foreach ($line in $containers -split "`n") {
        if ($line -match "unhealthy|exited|dead") {
            $unhealthyContainers += $line
        }
    }
    
    if ($unhealthyContainers.Count -gt 0) {
        Send-Alert "Unhealthy containers detected: $($unhealthyContainers -join ', ')" "CRITICAL"
        return $false
    }
    
    return $true
}

function Test-MemoryUsage {
    $composeFile = if ($Environment -eq "production") { "docker-compose.yml" } else { "docker-compose.staging.yml" }
    $stats = docker stats --no-stream --format "table {{.Container}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.MemPerc}}"
    
    $highMemoryContainers = @()
    foreach ($line in $stats -split "`n") {
        if ($line -match "(\d+\.\d+)%" -and [double]$matches[1] -gt 80) {
            $highMemoryContainers += $line
        }
    }
    
    if ($highMemoryContainers.Count -gt 0) {
        Send-Alert "High memory usage detected: $($highMemoryContainers -join ', ')" "WARNING"
    }
}

function Test-DiskSpace {
    $diskUsage = Get-WmiObject -Class Win32_LogicalDisk | Where-Object { $_.DriveType -eq 3 } | Select-Object DeviceID, @{Name="Size(GB)";Expression={[math]::Round($_.Size/1GB,2)}}, @{Name="FreeSpace(GB)";Expression={[math]::Round($_.FreeSpace/1GB,2)}}, @{Name="PercentFree";Expression={[math]::Round(($_.FreeSpace/$_.Size)*100,2)}}
    
    foreach ($disk in $diskUsage) {
        if ($disk.PercentFree -lt 10) {
            Send-Alert "Low disk space on $($disk.DeviceID): $($disk.PercentFree)% free" "CRITICAL"
        } elseif ($disk.PercentFree -lt 20) {
            Send-Alert "Low disk space on $($disk.DeviceID): $($disk.PercentFree)% free" "WARNING"
        }
    }
}

function Run-SmokeTests {
    $baseUrl = if ($Environment -eq "production") { "http://localhost:3000" } else { "http://localhost:3001" }
    $env:CYPRESS_BASE_URL = $baseUrl
    
    Write-Log "🧪 Running automated smoke tests..." "Yellow"
    
    try {
        npx cypress run --spec "cypress/e2e/smoke.cy.js" --headless
        if ($LASTEXITCODE -eq 0) {
            Write-Log "✅ Smoke tests passed" "Green"
            return $true
        } else {
            Send-Alert "Smoke tests failed" "CRITICAL"
            return $false
        }
    } catch {
        Send-Alert "Smoke tests failed with error: $($_.Exception.Message)" "CRITICAL"
        return $false
    }
}

function Generate-MonitoringReport {
    param([hashtable]$Metrics)
    
    $report = @"
Post-Release Monitoring Report
=============================
Environment: $Environment
Report Time: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')
Duration: $Duration hours

Health Status:
- API Health: $(if ($Metrics.APIHealth) { 'HEALTHY' } else { 'UNHEALTHY' })
- Database: $(if ($Metrics.DatabaseHealth) { 'HEALTHY' } else { 'UNHEALTHY' })
- Redis: $(if ($Metrics.RedisHealth) { 'HEALTHY' } else { 'UNHEALTHY' })
- Containers: $(if ($Metrics.ContainerHealth) { 'HEALTHY' } else { 'UNHEALTHY' })

Performance Metrics:
- Average Response Time: $($Metrics.AverageResponseTime) ms
- Max Response Time: $($Metrics.MaxResponseTime) ms
- Memory Usage: $($Metrics.MemoryUsage)
- Disk Usage: $($Metrics.DiskUsage)

Alerts:
$($Metrics.Alerts -join "`n")

Recommendations:
$($Metrics.Recommendations -join "`n")
"@
    
    $reportFile = "monitoring-logs/report_$(Get-Date -Format 'yyyyMMdd_HHmmss').txt"
    $report | Out-File -FilePath $reportFile -Encoding UTF8
    Write-Log "📊 Monitoring report saved to: $reportFile" "Cyan"
}

# Main monitoring loop
$startTime = Get-Date
$endTime = $startTime.AddHours($Duration)
$checkInterval = 300  # 5 minutes
$smokeTestInterval = 1800  # 30 minutes
$lastSmokeTest = $startTime

$metrics = @{
    APIHealth = $true
    DatabaseHealth = $true
    RedisHealth = $true
    ContainerHealth = $true
    AverageResponseTime = 0
    MaxResponseTime = 0
    MemoryUsage = ""
    DiskUsage = ""
    Alerts = @()
    Recommendations = @()
}

Write-Log "🔍 Starting 48-hour enhanced monitoring..." "Green"
Write-Log "⏰ Monitoring until: $($endTime.ToString('yyyy-MM-dd HH:mm:ss'))" "Cyan"
Write-Log "🔄 Check interval: $checkInterval seconds" "Cyan"
Write-Log "🧪 Smoke test interval: $smokeTestInterval seconds" "Cyan"

while ((Get-Date) -lt $endTime) {
    $currentTime = Get-Date
    Write-Log "🔍 Running monitoring check..." "Yellow"
    
    # Test critical endpoints
    $endpointResults = Test-CriticalEndpoints
    $metrics.APIHealth = ($endpointResults.Values | Where-Object { $_.Healthy -eq $false }).Count -eq 0
    
    # Test database health
    $metrics.DatabaseHealth = Test-DatabaseHealth
    
    # Test Redis health
    $metrics.RedisHealth = Test-RedisHealth
    
    # Test container health
    $metrics.ContainerHealth = Test-ContainerHealth
    
    # Test memory usage
    Test-MemoryUsage
    
    # Test disk space
    Test-DiskSpace
    
    # Run smoke tests periodically
    if (($currentTime - $lastSmokeTest).TotalSeconds -ge $smokeTestInterval) {
        $smokeTestPassed = Run-SmokeTests
        $lastSmokeTest = $currentTime
        
        if (-not $smokeTestPassed) {
            $metrics.Alerts += "Smoke tests failed at $($currentTime.ToString('yyyy-MM-dd HH:mm:ss'))"
        }
    }
    
    # Calculate response time metrics
    $responseTimes = $endpointResults.Values | Where-Object { $_.ResponseTime -gt 0 } | ForEach-Object { $_.ResponseTime }
    if ($responseTimes.Count -gt 0) {
        $metrics.AverageResponseTime = [math]::Round(($responseTimes | Measure-Object -Average).Average, 2)
        $metrics.MaxResponseTime = ($responseTimes | Measure-Object -Maximum).Maximum
    }
    
    # Generate recommendations
    $recommendations = @()
    if ($metrics.AverageResponseTime -gt 2000) {
        $recommendations += "Consider optimizing response times - current average: $($metrics.AverageResponseTime) ms"
    }
    if (-not $metrics.DatabaseHealth) {
        $recommendations += "Database health check failed - investigate immediately"
    }
    if (-not $metrics.RedisHealth) {
        $recommendations += "Redis health check failed - investigate immediately"
    }
    
    $metrics.Recommendations = $recommendations
    
    # Log current status
    $status = if ($metrics.APIHealth -and $metrics.DatabaseHealth -and $metrics.RedisHealth -and $metrics.ContainerHealth) { "HEALTHY" } else { "UNHEALTHY" }
    Write-Log "📊 Status: $status | Avg Response: $($metrics.AverageResponseTime) ms | Alerts: $($metrics.Alerts.Count)" "Cyan"
    
    # Wait for next check
    Start-Sleep -Seconds $checkInterval
}

# Generate final report
Write-Log "📊 Generating final monitoring report..." "Yellow"
Generate-MonitoringReport -Metrics $metrics

Write-Log "✅ 48-hour enhanced monitoring completed!" "Green"
Write-Log "📊 Final report generated" "Cyan"
Write-Log "🔍 Monitoring log: $logFile" "Cyan"

$logStream.Close()
