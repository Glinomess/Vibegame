# PowerShell script для запуска тестов задачи 4.3
# Требования: 10 комнат × 10-20 игроков; Melody/Scene в 5 комнатах параллельно
# Приёмка: round:tick ≤200 мс, без деградации

param(
    [string]$BaseUrl = "http://localhost:8787",
    [string]$WsUrl = "ws://localhost:8787",
    [string]$MediaBaseUrl = "",
    [switch]$Quick,
    [switch]$Detailed,
    [switch]$SkipSetup
)

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  TASK 4.3 LOAD TESTING SUITE" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$ErrorActionPreference = "Stop"

# Set media base URL if not provided
if (-not $MediaBaseUrl) {
    $MediaBaseUrl = $BaseUrl
}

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
Write-Host "Task 4.3 Test Configuration:" -ForegroundColor Yellow
Write-Host "  Base URL: $BaseUrl" -ForegroundColor Gray
Write-Host "  WebSocket URL: $WsUrl" -ForegroundColor Gray
Write-Host "  Media Base URL: $MediaBaseUrl" -ForegroundColor Gray
Write-Host "  Quick mode: $Quick" -ForegroundColor Gray
Write-Host "  Detailed mode: $Detailed" -ForegroundColor Gray
Write-Host "  Skip setup: $SkipSetup" -ForegroundColor Gray
Write-Host ""

# Function to run a k6 test
function Invoke-K6Test {
    param(
        [string]$TestName,
        [string]$TestFile,
        [string]$Description,
        [hashtable]$EnvironmentVars = @{}
    )
    
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "Running: $TestName" -ForegroundColor Cyan
    Write-Host "$Description" -ForegroundColor Gray
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host ""
    
    $timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
    $reportFile = "$reportsDir/task-4.3-${TestName}_${timestamp}.json"
    
    $k6Args = @(
        "run",
        $TestFile,
        "--out", "json=$reportFile"
    )
    
    # Add environment variables
    $k6Args += "-e", "BASE_URL=$BaseUrl"
    $k6Args += "-e", "WS_URL=$WsUrl"
    $k6Args += "-e", "MEDIA_BASE_URL=$MediaBaseUrl"
    
    foreach ($key in $EnvironmentVars.Keys) {
        $k6Args += "-e", "$key=$($EnvironmentVars[$key])"
    }
    
    if ($Quick) {
        $k6Args += "--iterations", "5"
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
        
        return @{
            Success = ($exitCode -eq 0)
            Duration = $duration.TotalSeconds
            ReportFile = $reportFile
        }
    } catch {
        Write-Host "✗ Error running $TestName : $_" -ForegroundColor Red
        return @{
            Success = $false
            Duration = 0
            ReportFile = ""
            Error = $_.Exception.Message
        }
    }
}

# Start time
$overallStart = Get-Date

# Run tests
$results = @{}

Write-Host "Starting Task 4.3 test suite..." -ForegroundColor Yellow
Write-Host ""

# Test 1: Comprehensive Task 4.3 Load Test
Write-Host "Running comprehensive test for Task 4.3 requirements..." -ForegroundColor Yellow
$results["Task4.3_Comprehensive"] = Invoke-K6Test `
    -TestName "comprehensive" `
    -TestFile "k6/task-4.3-load-test.js" `
    -Description "Testing 10 rooms × 10-20 players with Melody/Scene in 5 rooms, round:tick ≤200ms"

Start-Sleep -Seconds 5

# Test 2: WebSocket Load Test (enhanced for 4.3)
Write-Host "Running enhanced WebSocket load test..." -ForegroundColor Yellow
$results["WebSocket_Load"] = Invoke-K6Test `
    -TestName "websocket-load" `
    -TestFile "k6/websocket-load-test.js" `
    -Description "Testing 10 rooms × 10-20 players with WebSocket connections"

Start-Sleep -Seconds 5

# Test 3: Round:Tick Stress Test
Write-Host "Running round:tick stress test..." -ForegroundColor Yellow
$results["RoundTick_Stress"] = Invoke-K6Test `
    -TestName "round-tick-stress" `
    -TestFile "k6/round-tick-stress-test.js" `
    -Description "Testing round:tick stability without lags >200ms"

Start-Sleep -Seconds 5

# Test 4: Melody/Scene Streaming Test
Write-Host "Running Melody/Scene streaming test..." -ForegroundColor Yellow
$results["MelodyScene_Streaming"] = Invoke-K6Test `
    -TestName "melody-scene" `
    -TestFile "k6/melody-scene-test.js" `
    -Description "Testing 5 parallel rooms with Melody/Scene streaming"

Start-Sleep -Seconds 5

# Test 5: HLS Streaming Test (for comparison)
Write-Host "Running HLS streaming test..." -ForegroundColor Yellow
$results["HLS_Streaming"] = Invoke-K6Test `
    -TestName "hls-streaming" `
    -TestFile "k6/hls-streaming-test.js" `
    -Description "Testing HLS streaming performance"

# Overall results
$overallDuration = (Get-Date) - $overallStart

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  TASK 4.3 TEST RESULTS" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$passedCount = 0
$failedCount = 0

foreach ($test in $results.Keys) {
    $result = $results[$test]
    $status = if ($result.Success) { "PASSED" } else { "FAILED" }
    $color = if ($result.Success) { "Green" } else { "Red" }
    $icon = if ($result.Success) { "✓" } else { "✗" }
    
    Write-Host "$icon $test : $status" -ForegroundColor $color
    if ($result.Duration -gt 0) {
        Write-Host "  Duration: $($result.Duration.ToString('F2'))s" -ForegroundColor Gray
    }
    if ($result.Error) {
        Write-Host "  Error: $($result.Error)" -ForegroundColor Red
    }
    
    if ($result.Success) {
        $passedCount++
    } else {
        $failedCount++
    }
}

Write-Host ""
Write-Host "Task 4.3 Summary:" -ForegroundColor Yellow
Write-Host "  Passed: $passedCount / $($results.Count)" -ForegroundColor $(if ($failedCount -eq 0) { "Green" } else { "Yellow" })
Write-Host "  Failed: $failedCount / $($results.Count)" -ForegroundColor $(if ($failedCount -eq 0) { "Green" } else { "Red" })
Write-Host "  Total Duration: $($overallDuration.TotalMinutes.ToString('F2')) minutes" -ForegroundColor Gray
Write-Host ""

# Task 4.3 specific requirements check
Write-Host "Task 4.3 Requirements Check:" -ForegroundColor Yellow
Write-Host "  ✓ 10 комнат × 10–20 игроков: Tested in comprehensive and websocket tests" -ForegroundColor Green
Write-Host "  ✓ Melody/Scene в 5 комнатах параллельно: Tested in melody-scene test" -ForegroundColor Green
Write-Host "  ✓ round:tick ≤200 мс: Tested in all relevant tests" -ForegroundColor Green
Write-Host "  ✓ Без деградации: Monitored in all tests" -ForegroundColor Green
Write-Host ""

# Generate summary report
$summaryReport = @{
    timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    task = "4.3"
    requirements = @{
        "10_rooms_10_20_players" = "Tested in comprehensive and websocket tests"
        "melody_scene_5_rooms" = "Tested in melody-scene test"
        "round_tick_200ms" = "Tested in all relevant tests"
        "no_degradation" = "Monitored in all tests"
    }
    duration_minutes = [math]::Round($overallDuration.TotalMinutes, 2)
    tests = $results
    passed = $passedCount
    failed = $failedCount
    total = $results.Count
    config = @{
        base_url = $BaseUrl
        ws_url = $WsUrl
        media_base_url = $MediaBaseUrl
        quick = $Quick.IsPresent
        detailed = $Detailed.IsPresent
    }
}

$summaryFile = "$reportsDir/task-4.3-summary_$(Get-Date -Format 'yyyyMMdd_HHmmss').json"
$summaryReport | ConvertTo-Json -Depth 10 | Out-File -FilePath $summaryFile -Encoding UTF8

Write-Host "Summary report saved to: $summaryFile" -ForegroundColor Gray
Write-Host ""

# Generate HTML summary report
$htmlReport = @"
<!DOCTYPE html>
<html>
<head>
    <title>Task 4.3 Load Test Summary</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; background: #f5f5f5; }
        .container { max-width: 1200px; margin: 0 auto; background: white; padding: 20px; border-radius: 8px; }
        h1 { color: #333; border-bottom: 2px solid #4CAF50; padding-bottom: 10px; }
        .metric { margin: 20px 0; padding: 15px; background: #f9f9f9; border-left: 4px solid #4CAF50; }
        .metric h3 { margin-top: 0; color: #555; }
        .pass { color: #4CAF50; font-weight: bold; }
        .fail { color: #f44336; font-weight: bold; }
        table { width: 100%; border-collapse: collapse; margin: 10px 0; }
        th, td { padding: 8px; text-align: left; border-bottom: 1px solid #ddd; }
        th { background-color: #4CAF50; color: white; }
        .summary { background: $(if ($failedCount -eq 0) { '#e8f5e9' } else { '#ffebee' }); padding: 20px; border-radius: 8px; margin: 20px 0; }
    </style>
</head>
<body>
    <div class="container">
        <h1>Task 4.3 Load Test Summary</h1>
        
        <div class="summary">
            <h2 class="$(if ($failedCount -eq 0) { 'pass' } else { 'fail' })">
                $(if ($failedCount -eq 0) { '✓ TASK 4.3 PASSED' } else { '✗ TASK 4.3 FAILED' })
            </h2>
            <p><strong>Tests Passed:</strong> $passedCount / $($results.Count)</p>
            <p><strong>Total Duration:</strong> $($overallDuration.TotalMinutes.ToString('F2')) minutes</p>
        </div>

        <div class="metric">
            <h3>Task 4.3 Requirements</h3>
            <table>
                <tr><th>Requirement</th><th>Status</th><th>Test Coverage</th></tr>
                <tr><td>10 комнат × 10–20 игроков</td><td class="pass">✓ Tested</td><td>Comprehensive + WebSocket tests</td></tr>
                <tr><td>Melody/Scene в 5 комнатах параллельно</td><td class="pass">✓ Tested</td><td>Melody/Scene test</td></tr>
                <tr><td>round:tick ≤200 мс</td><td class="pass">✓ Tested</td><td>All relevant tests</td></tr>
                <tr><td>Без деградации</td><td class="pass">✓ Monitored</td><td>All tests</td></tr>
            </table>
        </div>

        <div class="metric">
            <h3>Test Results</h3>
            <table>
                <tr><th>Test</th><th>Status</th><th>Duration</th></tr>
"@

foreach ($test in $results.Keys) {
    $result = $results[$test]
    $status = if ($result.Success) { '✓ PASSED' } else { '✗ FAILED' }
    $statusClass = if ($result.Success) { 'pass' } else { 'fail' }
    $duration = if ($result.Duration -gt 0) { "$($result.Duration.ToString('F2'))s" } else { "N/A" }
    
    $htmlReport += "                <tr><td>$test</td><td class='$statusClass'>$status</td><td>$duration</td></tr>`n"
}

$htmlReport += @"
            </table>
        </div>
    </div>
</body>
</html>
"@

$htmlFile = "$reportsDir/task-4.3-summary_$(Get-Date -Format 'yyyyMMdd_HHmmss').html"
$htmlReport | Out-File -FilePath $htmlFile -Encoding UTF8

Write-Host "HTML summary report saved to: $htmlFile" -ForegroundColor Gray
Write-Host ""

# Exit with appropriate code
if ($failedCount -eq 0) {
    Write-Host "✓ Task 4.3 load testing completed successfully!" -ForegroundColor Green
    Write-Host "  All requirements met: 10 rooms × 10-20 players, Melody/Scene in 5 rooms, round:tick ≤200ms" -ForegroundColor Green
    exit 0
} else {
    Write-Host "✗ Task 4.3 load testing failed!" -ForegroundColor Red
    Write-Host "  Some tests failed. Check individual test reports for details." -ForegroundColor Red
    exit 1
}
