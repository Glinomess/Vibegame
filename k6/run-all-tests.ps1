# PowerShell script для запуска всех k6 нагрузочных тестов
# Использование: .\k6\run-all-tests.ps1

param(
    [string]$BaseUrl = "http://localhost:8787",
    [string]$WsUrl = "ws://localhost:8787",
    [switch]$Quick,
    [switch]$Detailed
)

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  K6 LOAD TESTING SUITE" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$ErrorActionPreference = "Stop"

# Check if k6 is installed
try {
    $k6Version = k6 version 2>&1
    Write-Host "✓ k6 is installed: $k6Version" -ForegroundColor Green
} catch {
    Write-Host "✗ k6 is not installed!" -ForegroundColor Red
    Write-Host ""
    Write-Host "Please install k6:" -ForegroundColor Yellow
    Write-Host "  Windows: choco install k6" -ForegroundColor Yellow
    Write-Host "  Or download from: https://k6.io/docs/get-started/installation/" -ForegroundColor Yellow
    exit 1
}

Write-Host ""

# Create reports directory
$reportsDir = "k6/reports"
if (-not (Test-Path $reportsDir)) {
    New-Item -ItemType Directory -Path $reportsDir | Out-Null
    Write-Host "✓ Created reports directory: $reportsDir" -ForegroundColor Green
}

Write-Host ""
Write-Host "Test Configuration:" -ForegroundColor Yellow
Write-Host "  Base URL: $BaseUrl" -ForegroundColor Gray
Write-Host "  WebSocket URL: $WsUrl" -ForegroundColor Gray
Write-Host "  Quick mode: $Quick" -ForegroundColor Gray
Write-Host "  Detailed mode: $Detailed" -ForegroundColor Gray
Write-Host ""

# Function to run a k6 test
function Run-K6Test {
    param(
        [string]$TestName,
        [string]$TestFile,
        [string]$Description
    )
    
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "Running: $TestName" -ForegroundColor Cyan
    Write-Host "$Description" -ForegroundColor Gray
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host ""
    
    $timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
    $reportFile = "$reportsDir/${TestName}_${timestamp}.json"
    
    $k6Args = @(
        "run",
        $TestFile,
        "--out", "json=$reportFile",
        "-e", "BASE_URL=$BaseUrl",
        "-e", "WS_URL=$WsUrl"
    )
    
    if ($Quick) {
        $k6Args += "--iterations", "10"
        $k6Args += "--vus", "10"
    }
    
    if ($Detailed) {
        $k6Args += "--http-debug"
    }
    
    Write-Host "Command: k6 $($k6Args -join ' ')" -ForegroundColor Gray
    Write-Host ""
    
    $startTime = Get-Date
    
    try {
        & k6 @k6Args
        $exitCode = $LASTEXITCODE
        
        $duration = (Get-Date) - $startTime
        
        Write-Host ""
        if ($exitCode -eq 0) {
            Write-Host "✓ $TestName PASSED (Duration: $($duration.TotalSeconds.ToString('F2'))s)" -ForegroundColor Green
        } else {
            Write-Host "✗ $TestName FAILED (Duration: $($duration.TotalSeconds.ToString('F2'))s)" -ForegroundColor Red
        }
        Write-Host "  Report saved to: $reportFile" -ForegroundColor Gray
        Write-Host ""
        
        return $exitCode -eq 0
    } catch {
        Write-Host "✗ Error running $TestName : $_" -ForegroundColor Red
        return $false
    }
}

# Start time
$overallStart = Get-Date

# Run tests
$results = @{}

Write-Host "Starting test suite..." -ForegroundColor Yellow
Write-Host ""

# Test 1: WebSocket Load Test
$results["WebSocket"] = Run-K6Test `
    -TestName "websocket-load" `
    -TestFile "k6/websocket-load-test.js" `
    -Description "Testing 10 rooms × 10-20 players with WebSocket connections"

Start-Sleep -Seconds 5

# Test 2: Round:Tick Stress Test
$results["RoundTick"] = Run-K6Test `
    -TestName "round-tick-stress" `
    -TestFile "k6/round-tick-stress-test.js" `
    -Description "Testing round:tick stability without lags >200ms"

Start-Sleep -Seconds 5

# Test 3: HLS Streaming Test
$results["HLS"] = Run-K6Test `
    -TestName "hls-streaming" `
    -TestFile "k6/hls-streaming-test.js" `
    -Description "Testing 5 concurrent rooms with HLS streaming"

# Overall results
$overallDuration = (Get-Date) - $overallStart

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  OVERALL TEST RESULTS" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$passedCount = 0
$failedCount = 0

foreach ($test in $results.Keys) {
    $status = if ($results[$test]) { "PASSED" } else { "FAILED" }
    $color = if ($results[$test]) { "Green" } else { "Red" }
    $icon = if ($results[$test]) { "✓" } else { "✗" }
    
    Write-Host "$icon $test : $status" -ForegroundColor $color
    
    if ($results[$test]) {
        $passedCount++
    } else {
        $failedCount++
    }
}

Write-Host ""
Write-Host "Summary:" -ForegroundColor Yellow
Write-Host "  Passed: $passedCount / $($results.Count)" -ForegroundColor $(if ($failedCount -eq 0) { "Green" } else { "Yellow" })
Write-Host "  Failed: $failedCount / $($results.Count)" -ForegroundColor $(if ($failedCount -eq 0) { "Green" } else { "Red" })
Write-Host "  Total Duration: $($overallDuration.TotalMinutes.ToString('F2')) minutes" -ForegroundColor Gray
Write-Host ""

# Generate summary report
$summaryReport = @{
    timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    duration_minutes = [math]::Round($overallDuration.TotalMinutes, 2)
    tests = $results
    passed = $passedCount
    failed = $failedCount
    total = $results.Count
    config = @{
        base_url = $BaseUrl
        ws_url = $WsUrl
        quick = $Quick.IsPresent
        detailed = $Detailed.IsPresent
    }
}

$summaryFile = "$reportsDir/summary_$(Get-Date -Format 'yyyyMMdd_HHmmss').json"
$summaryReport | ConvertTo-Json -Depth 10 | Out-File -FilePath $summaryFile -Encoding UTF8

Write-Host "Summary report saved to: $summaryFile" -ForegroundColor Gray
Write-Host ""

# Exit with appropriate code
if ($failedCount -eq 0) {
    Write-Host "✓ All tests passed!" -ForegroundColor Green
    exit 0
} else {
    Write-Host "✗ Some tests failed!" -ForegroundColor Red
    exit 1
}
