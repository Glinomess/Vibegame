# Скрипт для мониторинга памяти
Write-Host "=== Мониторинг памяти ===" -ForegroundColor Green

# Проверка Node.js процессов
$nodeProcesses = Get-Process -Name "node" -ErrorAction SilentlyContinue
if ($nodeProcesses) {
    Write-Host "`nNode.js процессы:" -ForegroundColor Yellow
    $nodeProcesses | ForEach-Object {
        $memoryMB = [math]::Round($_.WorkingSet / 1MB, 2)
        Write-Host "  PID: $($_.Id) | Память: $memoryMB MB | Время: $($_.StartTime)"
    }
    $totalNodeMemory = ($nodeProcesses | Measure-Object -Property WorkingSet -Sum).Sum / 1MB
    Write-Host "  Общая память Node.js: $([math]::Round($totalNodeMemory, 2)) MB" -ForegroundColor Red
} else {
    Write-Host "`nNode.js процессы: НЕТ" -ForegroundColor Green
}

# Проверка Chrome процессов
$chromeProcesses = Get-Process -Name "chrome" -ErrorAction SilentlyContinue
if ($chromeProcesses) {
    Write-Host "`nChrome процессы:" -ForegroundColor Yellow
    $chromeProcesses | Sort-Object WorkingSet -Descending | Select-Object -First 5 | ForEach-Object {
        $memoryMB = [math]::Round($_.WorkingSet / 1MB, 2)
        Write-Host "  PID: $($_.Id) | Память: $memoryMB MB"
    }
    $totalChromeMemory = ($chromeProcesses | Measure-Object -Property WorkingSet -Sum).Sum / 1MB
    Write-Host "  Общая память Chrome: $([math]::Round($totalChromeMemory, 2)) MB" -ForegroundColor Red
} else {
    Write-Host "`nChrome процессы: НЕТ" -ForegroundColor Green
}

# Общая статистика
$totalMemory = ($nodeProcesses + $chromeProcesses | Measure-Object -Property WorkingSet -Sum).Sum / 1MB
Write-Host "`nОбщая память (Node.js + Chrome): $([math]::Round($totalMemory, 2)) MB" -ForegroundColor Cyan

# Рекомендации
Write-Host "`n=== Рекомендации ===" -ForegroundColor Green
if ($totalMemory -gt 2000) {
    Write-Host "⚠️  Высокое потребление памяти! Рекомендуется:" -ForegroundColor Red
    Write-Host "  1. Закрыть неиспользуемые Chrome вкладки"
    Write-Host "  2. Остановить лишние dev серверы"
    Write-Host "  3. Использовать оптимизированную конфигурацию Vite"
} elseif ($totalMemory -gt 1000) {
    Write-Host "⚠️  Умеренное потребление памяти" -ForegroundColor Yellow
    Write-Host "  Рассмотрите оптимизацию конфигурации"
} else {
    Write-Host "✅ Потребление памяти в норме" -ForegroundColor Green
}


