# Monitoring Script
param(
    [string]$Environment = "staging",
    [string]$BaseUrl = "",
    [int]$Interval = 30,
    [int]$Duration = 0
)

Write-Host "📊 Starting monitoring for $Environment environment..." -ForegroundColor Yellow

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
if ($Duration -gt 0) {
    Write-Host "⏱️  Duration: $Duration seconds" -ForegroundColor Cyan
} else {
    Write-Host "⏱️  Duration: Infinite (Ctrl+C to stop)" -ForegroundColor Cyan
}

# Determine compose file based on environment
$composeFile = if ($Environment -eq "production") { "docker-compose.yml" } else { "docker-compose.staging.yml" }

# Monitoring loop
$startTime = Get-Date
$iteration = 0

do {
    $iteration++
    $currentTime = Get-Date
    $elapsed = ($currentTime - $startTime).TotalSeconds
    
    Write-Host "`n📊 Monitoring iteration $iteration (Elapsed: $([math]::Round($elapsed, 1))s)" -ForegroundColor Cyan
    
    # Health check
    try {
        $response = Invoke-RestMethod -Uri "$BaseUrl/api/health" -Method GET -TimeoutSec 10
        
        if ($response.status -eq "ok") {
            Write-Host "✅ Health: OK" -ForegroundColor Green
            
            # Display additional metrics
            if ($response.PSObject.Properties.Name -contains "version") {
                Write-Host "🔢 Version: $($response.version)" -ForegroundColor Cyan
            }
            
            if ($response.PSObject.Properties.Name -contains "uptime") {
                Write-Host "⏰ Uptime: $($response.uptime)" -ForegroundColor Cyan
            }
            
            if ($response.PSObject.Properties.Name -contains "database") {
                Write-Host "🗄️  Database: $($response.database)" -ForegroundColor Cyan
            }
            
            if ($response.PSObject.Properties.Name -contains "redis") {
                Write-Host "🔴 Redis: $($response.redis)" -ForegroundColor Cyan
            }
        } else {
            Write-Host "⚠️  Health: $($response.status)" -ForegroundColor Yellow
        }
    } catch {
        Write-Host "❌ Health: FAILED - $($_.Exception.Message)" -ForegroundColor Red
    }
    
    # Docker container status
    Write-Host "🐳 Container status:" -ForegroundColor Cyan
    $containers = docker-compose -f $composeFile ps
    Write-Host $containers
    
    # Memory usage
    Write-Host "💾 Memory usage:" -ForegroundColor Cyan
    $memory = docker stats --no-stream --format "table {{.Container}}\t{{.CPUPerc}}\t{{.MemUsage}}" | Select-String "erudit"
    if ($memory) {
        Write-Host $memory
    }
    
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
