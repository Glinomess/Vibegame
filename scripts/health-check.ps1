# Health Check Script
param(
    [string]$Environment = "staging",
    [string]$BaseUrl = "",
    [int]$MaxRetries = 10,
    [int]$RetryInterval = 10
)

Write-Host "🏥 Running health check for $Environment environment..." -ForegroundColor Yellow

# Check if we're in the right directory
if (-not (Test-Path "package.json")) {
    Write-Error "❌ Please run this script from the project root directory"
    exit 1
}

# Determine base URL based on environment
if ($BaseUrl -eq "") {
    $BaseUrl = if ($Environment -eq "production") { "http://localhost:3000" } else { "http://localhost:3001" }
}

Write-Host "🌐 Checking health at: $BaseUrl" -ForegroundColor Cyan

# Health check with retries
$retryCount = 0
$maxRetries = $MaxRetries

do {
    try {
        Write-Host "⏳ Health check attempt $($retryCount + 1)/$maxRetries..." -ForegroundColor Yellow
        
        $response = Invoke-RestMethod -Uri "$BaseUrl/api/health" -Method GET -TimeoutSec 10
        
        if ($response.status -eq "ok") {
            Write-Host "✅ Health check passed!" -ForegroundColor Green
            Write-Host "🌐 Environment: $Environment" -ForegroundColor Cyan
            Write-Host "📊 Base URL: $BaseUrl" -ForegroundColor Cyan
            Write-Host "📈 Status: $($response.status)" -ForegroundColor Cyan
            
            # Additional health checks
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
            
            exit 0
        } else {
            Write-Host "⚠️  Health check returned unexpected status: $($response.status)" -ForegroundColor Yellow
        }
    } catch {
        $retryCount++
        if ($retryCount -ge $maxRetries) {
            Write-Error "❌ Health check failed after $maxRetries attempts"
            Write-Host "🔍 Last error: $($_.Exception.Message)" -ForegroundColor Red
            exit 1
        }
        
        Write-Host "⏳ Health check attempt $retryCount/$maxRetries failed, retrying in $RetryInterval seconds..." -ForegroundColor Yellow
        Write-Host "🔍 Error: $($_.Exception.Message)" -ForegroundColor Red
        Start-Sleep -Seconds $RetryInterval
    }
} while ($retryCount -lt $maxRetries)

Write-Error "❌ Health check failed after $maxRetries attempts"
exit 1
