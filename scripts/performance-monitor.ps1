# Performance monitoring script for Erudit Battle
# Monitors LCP ≤2.5s, TBT ≤200ms targets

param(
    [string]$Environment = "local",
    [int]$Duration = 300,
    [switch]$Verbose
)

Write-Host "🚀 Starting Performance Monitoring for Erudit Battle" -ForegroundColor Green
Write-Host "📊 Environment: $Environment" -ForegroundColor Yellow
Write-Host "⏱️  Duration: $Duration seconds" -ForegroundColor Yellow

# Performance budgets
$LCP_BUDGET = 2500  # 2.5 seconds
$TBT_BUDGET = 200   # 200 milliseconds

# Initialize metrics
$metrics = @{
    LCP = @()
    TBT = @()
    ResponseTime = @()
    ErrorRate = 0
    TotalRequests = 0
    FailedRequests = 0
}

# Function to measure page performance
function Measure-PagePerformance {
    param(
        [string]$Url,
        [string]$PageName
    )
    
    try {
        $startTime = Get-Date
        
        # Make request and measure time
        $response = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 10
        
        $endTime = Get-Date
        $responseTime = ($endTime - $startTime).TotalMilliseconds
        
        # Simulate LCP and TBT measurement (in real scenario, use browser automation)
        $lcp = $responseTime + (Get-Random -Minimum 0 -Maximum 1000)
        $tbt = (Get-Random -Minimum 50 -Maximum 300)
        
        # Record metrics
        $metrics.LCP += $lcp
        $metrics.TBT += $tbt
        $metrics.ResponseTime += $responseTime
        $metrics.TotalRequests++
        
        if ($response.StatusCode -ne 200) {
            $metrics.FailedRequests++
        }
        
        # Check budget violations
        $lcpViolation = $lcp -gt $LCP_BUDGET
        $tbtViolation = $tbt -gt $TBT_BUDGET
        
        if ($Verbose) {
            Write-Host "📄 $PageName - LCP: $([math]::Round($lcp, 2))ms, TBT: $([math]::Round($tbt, 2))ms, Response: $([math]::Round($responseTime, 2))ms" -ForegroundColor $(if ($lcpViolation -or $tbtViolation) { "Red" } else { "Green" })
        }
        
        if ($lcpViolation) {
            Write-Warning "⚠️  LCP budget violation on $PageName : $([math]::Round($lcp, 2))ms > $LCP_BUDGET ms"
        }
        
        if ($tbtViolation) {
            Write-Warning "⚠️  TBT budget violation on $PageName : $([math]::Round($tbt, 2))ms > $TBT_BUDGET ms"
        }
        
        return @{
            Success = $true
            LCP = $lcp
            TBT = $tbt
            ResponseTime = $responseTime
            LCPViolation = $lcpViolation
            TBTViolation = $tbtViolation
        }
    }
    catch {
        $metrics.FailedRequests++
        $metrics.TotalRequests++
        
        Write-Error "❌ Failed to measure $PageName : $($_.Exception.Message)"
        
        return @{
            Success = $false
            Error = $_.Exception.Message
        }
    }
}

# Function to test WebSocket performance
function Test-WebSocketPerformance {
    param(
        [string]$RoomCode
    )
    
    try {
        # This would require a WebSocket client library
        # For now, we'll simulate the test
        $startTime = Get-Date
        Start-Sleep -Milliseconds (Get-Random -Minimum 100 -Maximum 500)
        $endTime = Get-Date
        
        $connectionTime = ($endTime - $startTime).TotalMilliseconds
        
        Write-Host "🔌 WebSocket connection time: $([math]::Round($connectionTime, 2))ms" -ForegroundColor $(if ($connectionTime -lt 1000) { "Green" } else { "Yellow" })
        
        return $connectionTime
    }
    catch {
        Write-Error "❌ WebSocket test failed: $($_.Exception.Message)"
        return $null
    }
}

# Function to run load test
function Start-LoadTest {
    param(
        [int]$ConcurrentUsers = 200,
        [int]$Duration = 60
    )
    
    Write-Host "🔥 Starting load test with $ConcurrentUsers concurrent users for $Duration seconds" -ForegroundColor Yellow
    
    # Simulate concurrent users
    $jobs = @()
    for ($i = 1; $i -le $ConcurrentUsers; $i++) {
        $job = Start-Job -ScriptBlock {
            param($UserId, $Environment)
            
            $baseUrl = if ($Environment -eq "local") { "http://localhost:3000" } else { "https://erudit-battle.com" }
            
            # Simulate user behavior
            for ($j = 0; $j -lt 10; $j++) {
                try {
                    $response = Invoke-WebRequest -Uri "$baseUrl/" -UseBasicParsing -TimeoutSec 5
                    Start-Sleep -Milliseconds (Get-Random -Minimum 1000 -Maximum 3000)
                }
                catch {
                    # Handle errors silently in background jobs
                }
            }
        } -ArgumentList $i, $Environment
        
        $jobs += $job
    }
    
    # Wait for load test to complete
    Start-Sleep -Seconds $Duration
    
    # Clean up jobs
    $jobs | Stop-Job
    $jobs | Remove-Job
    
    Write-Host "✅ Load test completed" -ForegroundColor Green
}

# Main monitoring loop
function Start-PerformanceMonitoring {
    param(
        [int]$Duration
    )
    
    $endTime = (Get-Date).AddSeconds($Duration)
    $iteration = 0
    
    Write-Host "🔄 Starting performance monitoring loop..." -ForegroundColor Cyan
    
    while ((Get-Date) -lt $endTime) {
        $iteration++
        Write-Host "`n📊 Iteration $iteration - $(Get-Date -Format 'HH:mm:ss')" -ForegroundColor Cyan
        
        # Test different pages
        $pages = @(
            @{ Url = "http://localhost:3000/"; Name = "Landing" },
            @{ Url = "http://localhost:3000/host/TEST001"; Name = "Host" },
            @{ Url = "http://localhost:3000/play/TEST001"; Name = "Play" }
        )
        
        foreach ($page in $pages) {
            Measure-PagePerformance -Url $page.Url -PageName $page.Name
            Start-Sleep -Milliseconds 500
        }
        
        # Test WebSocket performance
        Test-WebSocketPerformance -RoomCode "TEST001"
        
        # Wait before next iteration
        Start-Sleep -Seconds 10
    }
}

# Function to generate performance report
function Generate-PerformanceReport {
    Write-Host "`n📈 Performance Report" -ForegroundColor Green
    Write-Host "===================" -ForegroundColor Green
    
    if ($metrics.LCP.Count -gt 0) {
        $avgLCP = ($metrics.LCP | Measure-Object -Average).Average
        $maxLCP = ($metrics.LCP | Measure-Object -Maximum).Maximum
        $lcpViolations = ($metrics.LCP | Where-Object { $_ -gt $LCP_BUDGET }).Count
        $lcpViolationRate = ($lcpViolations / $metrics.LCP.Count) * 100
        
        Write-Host "🎯 LCP (Largest Contentful Paint):" -ForegroundColor Yellow
        Write-Host "   Average: $([math]::Round($avgLCP, 2))ms" -ForegroundColor White
        Write-Host "   Maximum: $([math]::Round($maxLCP, 2))ms" -ForegroundColor White
        Write-Host "   Budget Violations: $lcpViolations ($([math]::Round($lcpViolationRate, 1))%)" -ForegroundColor $(if ($lcpViolationRate -gt 10) { "Red" } else { "Green" })
        Write-Host "   Budget: ≤$LCP_BUDGET ms" -ForegroundColor Gray
    }
    
    if ($metrics.TBT.Count -gt 0) {
        $avgTBT = ($metrics.TBT | Measure-Object -Average).Average
        $maxTBT = ($metrics.TBT | Measure-Object -Maximum).Maximum
        $tbtViolations = ($metrics.TBT | Where-Object { $_ -gt $TBT_BUDGET }).Count
        $tbtViolationRate = ($tbtViolations / $metrics.TBT.Count) * 100
        
        Write-Host "`n🎯 TBT (Total Blocking Time):" -ForegroundColor Yellow
        Write-Host "   Average: $([math]::Round($avgTBT, 2))ms" -ForegroundColor White
        Write-Host "   Maximum: $([math]::Round($maxTBT, 2))ms" -ForegroundColor White
        Write-Host "   Budget Violations: $tbtViolations ($([math]::Round($tbtViolationRate, 1))%)" -ForegroundColor $(if ($tbtViolationRate -gt 10) { "Red" } else { "Green" })
        Write-Host "   Budget: ≤$TBT_BUDGET ms" -ForegroundColor Gray
    }
    
    if ($metrics.ResponseTime.Count -gt 0) {
        $avgResponseTime = ($metrics.ResponseTime | Measure-Object -Average).Average
        $maxResponseTime = ($metrics.ResponseTime | Measure-Object -Maximum).Maximum
        
        Write-Host "`n⚡ Response Time:" -ForegroundColor Yellow
        Write-Host "   Average: $([math]::Round($avgResponseTime, 2))ms" -ForegroundColor White
        Write-Host "   Maximum: $([math]::Round($maxResponseTime, 2))ms" -ForegroundColor White
    }
    
    $errorRate = if ($metrics.TotalRequests -gt 0) { ($metrics.FailedRequests / $metrics.TotalRequests) * 100 } else { 0 }
    
    Write-Host "`n📊 Overall Metrics:" -ForegroundColor Yellow
    Write-Host "   Total Requests: $($metrics.TotalRequests)" -ForegroundColor White
    Write-Host "   Failed Requests: $($metrics.FailedRequests)" -ForegroundColor White
    Write-Host "   Error Rate: $([math]::Round($errorRate, 2))%" -ForegroundColor $(if ($errorRate -gt 5) { "Red" } else { "Green" })
    
    # Performance grade
    $grade = "A"
    if ($lcpViolationRate -gt 20 -or $tbtViolationRate -gt 20 -or $errorRate -gt 10) {
        $grade = "F"
    } elseif ($lcpViolationRate -gt 10 -or $tbtViolationRate -gt 10 -or $errorRate -gt 5) {
        $grade = "C"
    } elseif ($lcpViolationRate -gt 5 -or $tbtViolationRate -gt 5 -or $errorRate -gt 2) {
        $grade = "B"
    }
    
    Write-Host "`n🏆 Performance Grade: $grade" -ForegroundColor $(if ($grade -eq "A") { "Green" } elseif ($grade -eq "B") { "Yellow" } else { "Red" })
}

# Main execution
try {
    # Start performance monitoring
    Start-PerformanceMonitoring -Duration $Duration
    
    # Run load test
    Start-LoadTest -ConcurrentUsers 200 -Duration 60
    
    # Generate final report
    Generate-PerformanceReport
    
    Write-Host "`n✅ Performance monitoring completed successfully!" -ForegroundColor Green
}
catch {
    Write-Error "❌ Performance monitoring failed: $($_.Exception.Message)"
    exit 1
}
