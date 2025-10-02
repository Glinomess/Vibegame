# Monitoring with Alerts Script
param(
    [string]$Environment = "staging",
    [string]$BaseUrl = "",
    [int]$Interval = 30,
    [int]$Duration = 0,
    [int]$HealthCheckTimeout = 10,
    [int]$MaxConsecutiveFailures = 3,
    [string]$WebhookUrl = "",
    [switch]$Verbose = $false
)

Write-Host "📊 Starting monitoring with alerts for $Environment environment..." -ForegroundColor Yellow

# Check if we're in the right directory
if (-not (Test-Path "package.json")) {
    Write-Error "❌ Please run this script from the project root directory"
    exit 1
}

# Determine base URL based on environment
if ($BaseUrl -eq "") {
    $BaseUrl = if ($Environment -eq "production") { "http://localhost:3000" } else { "http://localhost:3001" }
}

Write-Host "🌐 Monitoring: $BaseUrl" -ForegroundColor Cyan
Write-Host "⏰ Interval: $Interval seconds" -ForegroundColor Cyan
Write-Host "⏱️  Health check timeout: $HealthCheckTimeout seconds" -ForegroundColor Cyan
Write-Host "🚨 Max consecutive failures: $MaxConsecutiveFailures" -ForegroundColor Cyan
if ($Duration -gt 0) {
    Write-Host "⏱️  Duration: $Duration seconds" -ForegroundColor Cyan
} else {
    Write-Host "⏱️  Duration: Infinite (Ctrl+C to stop)" -ForegroundColor Cyan
}

# Determine compose file based on environment
$composeFile = if ($Environment -eq "production") { "docker-compose.yml" } else { "docker-compose.staging.yml" }

# Monitoring state
$consecutiveFailures = 0
$lastHealthStatus = "unknown"
$alertsSent = @{}

# Monitoring loop
$startTime = Get-Date
$iteration = 0

do {
    $iteration++
    $currentTime = Get-Date
    $elapsed = ($currentTime - $startTime).TotalSeconds
    
    Write-Host "`n📊 Monitoring iteration $iteration (Elapsed: $([math]::Round($elapsed, 1))s)" -ForegroundColor Cyan
    
    # Health check
    $healthStatus = "unknown"
    $healthDetails = @{}
    
    try {
        $response = Invoke-RestMethod -Uri "$BaseUrl/api/health" -Method GET -TimeoutSec $HealthCheckTimeout
        
        if ($response.status -eq "ok") {
            $healthStatus = "healthy"
            $consecutiveFailures = 0
            
            Write-Host "✅ Health: OK" -ForegroundColor Green
            
            # Display additional metrics
            if ($response.PSObject.Properties.Name -contains "version") {
                $healthDetails.version = $response.version
                Write-Host "🔢 Version: $($response.version)" -ForegroundColor Cyan
            }
            
            if ($response.PSObject.Properties.Name -contains "uptime") {
                $healthDetails.uptime = $response.uptime
                Write-Host "⏰ Uptime: $($response.uptime)" -ForegroundColor Cyan
            }
            
            if ($response.PSObject.Properties.Name -contains "database") {
                $healthDetails.database = $response.database
                Write-Host "🗄️  Database: $($response.database)" -ForegroundColor Cyan
            }
            
            if ($response.PSObject.Properties.Name -contains "redis") {
                $healthDetails.redis = $response.redis
                Write-Host "🔴 Redis: $($response.redis)" -ForegroundColor Cyan
            }
            
            # Check if we recovered from a failure
            if ($lastHealthStatus -eq "unhealthy") {
                Write-Host "🎉 Service recovered!" -ForegroundColor Green
                if ($WebhookUrl) {
                    & ".\scripts\notify.ps1" -Type "health" -Environment $Environment -Status "success" -Message "Service recovered from previous failure" -WebhookUrl $WebhookUrl
                }
            }
            
        } else {
            $healthStatus = "unhealthy"
            $consecutiveFailures++
            
            Write-Host "⚠️  Health: $($response.status)" -ForegroundColor Yellow
        }
    } catch {
        $healthStatus = "unhealthy"
        $consecutiveFailures++
        
        Write-Host "❌ Health: FAILED - $($_.Exception.Message)" -ForegroundColor Red
    }
    
    # Check for consecutive failures
    if ($consecutiveFailures -ge $MaxConsecutiveFailures) {
        $alertKey = "health_failure_$($consecutiveFailures)"
        
        if (-not $alertsSent.ContainsKey($alertKey)) {
            Write-Host "🚨 ALERT: $consecutiveFailures consecutive health check failures!" -ForegroundColor Red
            
            if ($WebhookUrl) {
                $message = "Service has failed $consecutiveFailures consecutive health checks. Last error: $($_.Exception.Message)"
                & ".\scripts\notify.ps1" -Type "health" -Environment $Environment -Status "failure" -Message $message -WebhookUrl $WebhookUrl
            }
            
            $alertsSent[$alertKey] = $true
        }
    }
    
    # Docker container status
    Write-Host "🐳 Container status:" -ForegroundColor Cyan
    try {
        $containers = docker-compose -f $composeFile ps
        Write-Host $containers
        
        # Check for stopped containers
        $stoppedContainers = $containers | Select-String "Exit"
        if ($stoppedContainers) {
            Write-Host "⚠️  Some containers are stopped!" -ForegroundColor Yellow
            
            $alertKey = "containers_stopped"
            if (-not $alertsSent.ContainsKey($alertKey)) {
                if ($WebhookUrl) {
                    $message = "Some containers are stopped: $($stoppedContainers -join ', ')"
                    & ".\scripts\notify.ps1" -Type "health" -Environment $Environment -Status "warning" -Message $message -WebhookUrl $WebhookUrl
                }
                $alertsSent[$alertKey] = $true
            }
        }
    } catch {
        Write-Host "⚠️  Could not check container status" -ForegroundColor Yellow
    }
    
    # Memory usage
    Write-Host "💾 Memory usage:" -ForegroundColor Cyan
    try {
        $memory = docker stats --no-stream --format "table {{.Container}}\t{{.CPUPerc}}\t{{.MemUsage}}" | Select-String "erudit"
        if ($memory) {
            Write-Host $memory
            
            # Check for high memory usage
            $highMemoryContainers = $memory | Where-Object { $_ -match "(\d+\.\d+)%" } | ForEach-Object {
                if ([double]($matches[1]) -gt 80) { $_ }
            }
            
            if ($highMemoryContainers) {
                Write-Host "⚠️  High memory usage detected!" -ForegroundColor Yellow
                
                $alertKey = "high_memory_usage"
                if (-not $alertsSent.ContainsKey($alertKey)) {
                    if ($WebhookUrl) {
                        $message = "High memory usage detected: $($highMemoryContainers -join ', ')"
                        & ".\scripts\notify.ps1" -Type "health" -Environment $Environment -Status "warning" -Message $message -WebhookUrl $WebhookUrl
                    }
                    $alertsSent[$alertKey] = $true
                }
            }
        }
    } catch {
        Write-Host "⚠️  Could not check memory usage" -ForegroundColor Yellow
    }
    
    # Update last health status
    $lastHealthStatus = $healthStatus
    
    # Check if duration is specified
    if ($Duration -gt 0 -and $elapsed -ge $Duration) {
        Write-Host "`n⏱️  Monitoring duration completed" -ForegroundColor Green
        break
    }
    
    # Wait for next iteration
    if ($Duration -eq 0 -or $elapsed -lt $Duration) {
        Write-Host "⏳ Waiting $Interval seconds for next check..." -ForegroundColor Yellow
        Start-Sleep -Seconds $Interval
    }
    
} while ($true)

Write-Host "`n📊 Monitoring completed" -ForegroundColor Green
Write-Host "⏰ Total duration: $([math]::Round($elapsed, 1)) seconds" -ForegroundColor Cyan
Write-Host "🔄 Total iterations: $iteration" -ForegroundColor Cyan
Write-Host "❌ Total failures: $consecutiveFailures" -ForegroundColor Cyan
Write-Host "🚨 Alerts sent: $($alertsSent.Count)" -ForegroundColor Cyan
