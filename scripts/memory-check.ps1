# Simple memory monitor
Write-Host "=== Memory Monitor ===" -ForegroundColor Green

# Check Node.js processes
$nodeProcesses = Get-Process -Name "node" -ErrorAction SilentlyContinue
if ($nodeProcesses) {
    Write-Host "`nNode.js processes:" -ForegroundColor Yellow
    $nodeProcesses | ForEach-Object {
        $memoryMB = [math]::Round($_.WorkingSet / 1MB, 2)
        Write-Host "  PID: $($_.Id) | Memory: $memoryMB MB"
    }
    $totalNodeMemory = ($nodeProcesses | Measure-Object -Property WorkingSet -Sum).Sum / 1MB
    Write-Host "  Total Node.js memory: $([math]::Round($totalNodeMemory, 2)) MB" -ForegroundColor Red
} else {
    Write-Host "`nNode.js processes: NONE" -ForegroundColor Green
}

# Check Chrome processes
$chromeProcesses = Get-Process -Name "chrome" -ErrorAction SilentlyContinue
if ($chromeProcesses) {
    Write-Host "`nChrome processes:" -ForegroundColor Yellow
    $chromeProcesses | Sort-Object WorkingSet -Descending | Select-Object -First 5 | ForEach-Object {
        $memoryMB = [math]::Round($_.WorkingSet / 1MB, 2)
        Write-Host "  PID: $($_.Id) | Memory: $memoryMB MB"
    }
    $totalChromeMemory = ($chromeProcesses | Measure-Object -Property WorkingSet -Sum).Sum / 1MB
    Write-Host "  Total Chrome memory: $([math]::Round($totalChromeMemory, 2)) MB" -ForegroundColor Red
} else {
    Write-Host "`nChrome processes: NONE" -ForegroundColor Green
}

# Total memory
$totalMemory = ($nodeProcesses + $chromeProcesses | Measure-Object -Property WorkingSet -Sum).Sum / 1MB
Write-Host "`nTotal memory (Node.js + Chrome): $([math]::Round($totalMemory, 2)) MB" -ForegroundColor Cyan

# Recommendations
Write-Host "`n=== Recommendations ===" -ForegroundColor Green
if ($totalMemory -gt 2000) {
    Write-Host "WARNING: High memory usage! Consider:" -ForegroundColor Red
    Write-Host "  1. Close unused Chrome tabs"
    Write-Host "  2. Stop unnecessary dev servers"
    Write-Host "  3. Use optimized Vite config"
} elseif ($totalMemory -gt 1000) {
    Write-Host "WARNING: Moderate memory usage" -ForegroundColor Yellow
    Write-Host "  Consider optimizing configuration"
} else {
    Write-Host "OK: Memory usage is normal" -ForegroundColor Green
}


